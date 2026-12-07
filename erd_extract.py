"""Read-only ERD extraction from Laravel migrations and declared model relations.

The result describes source declarations, not the live database schema. Explicit
foreign keys and ORM relations remain separate evidence classes.
"""
from __future__ import annotations

import re
from pathlib import Path

FIELD = re.compile(r"\$table->([A-Za-z_][A-Za-z_0-9]*)\(\s*['\"]([^'\"]+)['\"]")
CREATE = re.compile(r"Schema::create\(\s*['\"]([^'\"]+)['\"]")
ALTER = re.compile(r"Schema::table\(\s*['\"]([^'\"]+)['\"]")
EXPLICIT_FK = re.compile(
    r"->foreign\(\s*(?:\[\s*)?['\"]([^'\"]+)['\"](?:\s*\])?(?:\s*,[^)]*)?\)"
    r"\s*->references\(\s*(?:\[\s*)?['\"]([^'\"]+)['\"](?:\s*\])?\)"
    r"\s*->on\(\s*['\"]([^'\"]+)['\"]\s*\)"
)
CONSTRAINED = re.compile(
    r"->foreign(?:Id|Uuid|Ulid)\(\s*['\"]([^'\"]+)['\"]\s*\).*?->constrained\(\s*(?:['\"]([^'\"]+)['\"])?"
)
SKIP = {'index', 'unique', 'foreign', 'dropForeign', 'dropIndex', 'dropUnique',
        'primary', 'renameColumn', 'dropColumn', 'comment', 'engine', 'charset'}

# These group labels organize the ERD. They do not change application domains.
TABLE_AREAS = {
    'transportation': {'transportation_jobs','transportation_bids','transportation_companies',
                       'proof_of_deliveries','vehicle_types','company_vehicle_types'},
    'clearance': {'clearance_requests','clearance_quotations','clearance_bookings',
                  'clearance_agents','clearance_services'},
    'warehousing': {'warehouses','warehouse_bookings','warehouse_booking_extensions',
                    'warehouse_booking_inventories','warehouse_services','warehouse_skus',
                    'company_warehouse_profiles','inventories','inbounds','outbounds'},
    'identity': {'users','clients','companies','password_reset_tokens',
                 'email_verification_tokens','personal_access_tokens','roles','permissions',
                 'model_has_roles','model_has_permissions','role_has_permissions'},
    'payments': {'payments'},
    'communication': {'contact_inquiries','contact_inquiry_replies','conversations',
                      'conversation_participants','messages','notifications'},
    'catalog': {'banks','cargo_types','ports','service_areas','pages','subscribers','testimonials',
                'company_cargo_types','company_ports','company_service_areas'},
    'governance': {'disputes','reviews','reports'},
    'shared': {'cache','cache_locks','jobs','sessions'},
}
TABLE_AREA = {name:area for area,names in TABLE_AREAS.items() for name in names}


def snake(name: str) -> str:
    return re.sub(r'(?<!^)(?=[A-Z])', '_', name).lower()


def model_table(model: str, backend: Path, available: set[str]) -> str | None:
    path = backend / 'app' / 'Models' / (model + '.php')
    if not path.is_file():
        return None
    text = path.read_text(encoding='utf-8-sig', errors='replace')
    explicit = re.search(r"\$table\s*=\s*['\"]([^'\"]+)['\"]", text)
    if explicit:
        return explicit.group(1) if explicit.group(1) in available else None
    name = snake(model)
    candidates = [name + 's', name[:-1] + 'ies' if name.endswith('y') else '',
                  name + 'es' if name.endswith('s') else '',
                  name[:-1] + 'ies' if name.endswith('ory') else '']
    return next((candidate for candidate in candidates if candidate in available), None)


def build_erd(data: dict, backend: Path) -> dict:
    table_by_name = {t['name']: t for t in data['tables']}
    tables = {name: {'name': name, 'domain': TABLE_AREA.get(name,t['domain']), 'ref': t['ref'],
                     'columns': [], 'constraints': [], 'models': [],
                     'polymorphic': [], 'polymorphicMethods': []} for name, t in table_by_name.items()}
    foreign_keys = []
    for path in sorted((backend / 'database' / 'migrations').glob('*.php')):
        src = path.read_text(encoding='utf-8-sig', errors='replace').splitlines()
        active = None
        depth = 0
        for number, line in enumerate(src, 1):
            if active is None:
                match = CREATE.search(line) or ALTER.search(line)
                if match and match.group(1) in tables:
                    active = match.group(1)
                    depth = line.count('{') - line.count('}')
                continue
            table = tables[active]
            reference = {'file': 'logisti-backend/' + path.relative_to(backend).as_posix(),
                         'line': number, 'symbol': active}
            column = FIELD.search(line)
            if column and column.group(1) not in SKIP:
                kind, name = column.groups()
                existing = next((f for f in table['columns'] if f['name'] == name), None)
                if not existing:
                    table['columns'].append({
                        'name': name, 'type': kind,
                        'nullable': '->nullable(' in line or '->nullable()' in line,
                        'primary': kind in {'bigIncrements', 'increments', 'id'} or '->primary(' in line,
                        'unique': '->unique(' in line,
                        'indexed': '->index(' in line,
                        'ref': reference,
                    })
            if re.search(r'\$table->(?:bigIncrements|increments|id)\(\s*\)', line) and not any(f['name']=='id' for f in table['columns']):
                table['columns'].append({'name':'id','type':'bigIncrements' if 'bigIncrements' in line else 'id',
                                         'nullable':False,'primary':True,'unique':True,'indexed':True,'ref':reference})
            implicit = []
            if re.search(r'->(?:timestamps|timestampsTz)\(', line):
                implicit = [('created_at','timestamp',True),('updated_at','timestamp',True)]
            elif re.search(r'->(?:softDeletes|softDeletesTz)\(', line):
                implicit = [('deleted_at','timestamp',True)]
            elif '->rememberToken(' in line:
                implicit = [('remember_token','string',True)]
            for name, kind, nullable in implicit:
                if not any(f['name']==name for f in table['columns']):
                    table['columns'].append({'name':name,'type':kind,'nullable':nullable,'primary':False,
                                             'unique':False,'indexed':False,'ref':reference})
            if '->unique(' in line or '->primary(' in line or '->index(' in line:
                constraint_type = 'unique' if '->unique(' in line else 'primary' if '->primary(' in line else 'index'
                table['constraints'].append({'kind':constraint_type,'text':line.strip()[:180],'ref':reference})
                singular = re.search(r"->(?:unique|primary|index)\(\s*['\"]([^'\"]+)['\"]\s*\)", line)
                if singular:
                    field = next((f for f in table['columns'] if f['name']==singular.group(1)),None)
                    if field:
                        field[constraint_type if constraint_type!='primary' else 'primary'] = True
            # A migration can chain foreign(), references(), and on() over
            # several lines. Keep the first line as the source reference.
            declaration = '\n'.join(src[number-1:number+3]).split(';', 1)[0]
            match = EXPLICIT_FK.search(declaration) if '->foreign(' in line else None
            if match:
                field, target_field, target = match.groups()
                if target in tables:
                    foreign_keys.append({'id':'dbfk:' + active + ':' + field + ':' + target,
                                         'from':active,'to':target,'field':field,'targetField':target_field,
                                         'onDelete':(re.search(r"->onDelete\(['\"]([^'\"]+)",declaration) or [None,None])[1]
                                                     or next((action for method,action in [('cascadeOnDelete','cascade'),('nullOnDelete','set null'),('restrictOnDelete','restrict'),('noActionOnDelete','no action')] if '->'+method+'(' in declaration),None),
                                         'source':'migration foreign key','confidence':'Verified','ref':reference})
            else:
                match = CONSTRAINED.search(line)
                if match:
                    field, target = match.groups()
                    target = target or field.removesuffix('_id') + 's'
                    if target in tables:
                        foreign_keys.append({'id':'dbfk:' + active + ':' + field + ':' + target,
                                             'from':active,'to':target,'field':field,'targetField':'id',
                                             'onDelete':None,'source':'migration constrained foreign key',
                                             'confidence':'Verified','ref':reference})
            if re.search(r'->(?:morphs|nullableMorphs|uuidMorphs|nullableUuidMorphs)\(',line):
                marker = re.search(r"->(?:morphs|nullableMorphs|uuidMorphs|nullableUuidMorphs)\(\s*['\"]([^'\"]+)",line)
                if marker:
                    table['polymorphic'].append({'name':marker.group(1),'ref':reference})
                    nullable='nullableMorphs' in line or 'nullableUuidMorphs' in line
                    for suffix, kind in (('_type','string'),('_id','unsignedBigInteger')):
                        name=marker.group(1)+suffix
                        if not any(f['name']==name for f in table['columns']):
                            table['columns'].append({'name':name,'type':kind,'nullable':nullable,
                                                     'primary':False,'unique':False,'indexed':True,'ref':reference})
            depth += line.count('{') - line.count('}')
            if depth <= 0:
                active = None
    # Avoid duplicate FK declarations where an alter migration repeats a field.
    foreign_keys = list({x['id']: x for x in foreign_keys}.values())
    for fk in foreign_keys:
        child = tables[fk['from']]
        field = next((f for f in child['columns'] if f['name']==fk['field']),None)
        fk['optional'] = field['nullable'] if field else None
        fk['cardinality'] = 'one-to-one' if field and (field['unique'] or field['primary']) else 'many-to-one'
        fk['fieldDeclared'] = bool(field)
    models = [c for c in data['components'] if c['kind']=='model']
    model_to_table = {c['name']:model_table(c['name'], backend, set(tables)) for c in models}
    model_to_table = {name:table for name,table in model_to_table.items() if table}
    for model, table in model_to_table.items():
        tables[table]['models'].append(model)
        path=backend/'app'/'Models'/(model+'.php')
        method=None
        for number,line in enumerate(path.read_text(encoding='utf-8-sig',errors='replace').splitlines(),1):
            found=re.search(r'function\s+([A-Za-z_][A-Za-z_0-9]*)\s*\(',line)
            if found:
                method=found.group(1)
            if '->morphTo(' in line and method:
                tables[table]['polymorphicMethods'].append({
                    'name':method,'typeField':method+'_type','idField':method+'_id',
                    'ref':{'file':'logisti-backend/'+path.relative_to(backend).as_posix(),
                           'line':number,'symbol':method}})
    orm_relations=[]
    for component in models:
        origin=model_to_table.get(component['name'])
        if not origin:
            continue
        for relation in component['relations']:
            target=model_to_table.get(relation['target'])
            if not target:
                continue
            ref={'file':component['ref']['file'],'line':relation['line'],'symbol':relation['name']}
            orm_relations.append({'id':'orm:'+component['name']+':'+relation['name'],
                                  'from':origin,'to':target,'model':component['name'],
                                  'method':relation['name'],'kind':relation['kind'],
                                  'source':'ORM method declaration','confidence':'Verified','ref':ref})
    for table in tables.values():
        table['columns'].sort(key=lambda c:(not c['primary'], c['ref']['line']))
    linked = {x['from'] for x in foreign_keys} | {x['to'] for x in foreign_keys}
    return {'tables':list(tables.values()),'foreignKeys':foreign_keys,'ormRelations':orm_relations,
            'coverage':{'tables':len(tables),'tablesWithForeignKeys':len(linked),
                        'migrationForeignKeys':len(foreign_keys),'ormMethods':len(orm_relations),
                        'modelsMapped':len(model_to_table),
                        'polymorphicTargets':sum(len(t['polymorphicMethods']) for t in tables.values()),
                        'unlinkedTables':sorted(set(tables)-linked)},
            'method':'Static migration and model declaration extraction. No database connection.'}
