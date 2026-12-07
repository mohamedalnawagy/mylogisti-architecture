// Complete ERD view, sourced from migration and model declarations.
const ERD=DATA.erd;
const erdTables=new Map(ERD.tables.map(t=>[t.name,t]));
const erdAreas=[['transportation','Shipping & Transportation'],['clearance','Customs Clearance'],['warehousing','Warehousing & Storage'],['identity','Accounts & access'],['payments','Payments'],['communication','Messages & updates'],['catalog','Catalog & content'],['governance','Reviews & reporting'],['shared','Framework & shared records']];
const erdAreaOf=t=>['warehousing','inventory'].includes(t.domain)?'warehousing':t.domain;
const erdAreaName=id=>erdAreas.find(a=>a[0]===id)?.[1]||id;
const erdPurpose={
  users:'Accounts used to sign in and act as clients, company users, or administrators.',
  companies:'Company profiles linked to user accounts and service work.',
  transportation_jobs:'Transport requests and their current delivery state.',
  transportation_bids:'Offers that transportation companies submit for jobs.',
  transportation_companies:'Transportation service profiles belonging to companies.',
  proof_of_deliveries:'Evidence submitted for delivery review.',
  clearance_requests:'Client requests for customs clearance.',
  clearance_quotations:'Offers submitted by clearance agents for requests.',
  clearance_bookings:'Accepted clearance work, its parties, and processing stage.',
  clearance_agents:'Company profiles for clearance work.',
  warehouses:'Storage facilities listed by companies.',
  warehouse_bookings:'Requests to reserve warehouse space, including duration, quantity, price, and state.',
  warehouse_booking_inventories:'Inventory items associated with a warehouse booking or movement.',
  inventories:'Stock items recorded for clients.',
  inbounds:'Movements that record stock arriving at a warehouse.',
  outbounds:'Requests and handovers for stock leaving a warehouse.',
  payments:'Amounts and payment state for related business work.',
  conversations:'Message threads associated with business work.',
  messages:'Messages sent within a conversation.',
  notifications:'Updates addressed to an application participant.'
};
const erdTableOrder={
  transportation:['transportation_jobs','transportation_bids','transportation_companies','proof_of_deliveries','vehicle_types','company_vehicle_types'],
  clearance:['clearance_requests','clearance_quotations','clearance_bookings','clearance_agents','clearance_services'],
  warehousing:['warehouses','warehouse_bookings','inbounds','outbounds','inventories','warehouse_booking_inventories','warehouse_booking_extensions','warehouse_services','warehouse_skus','company_warehouse_profiles'],
  identity:['users','clients','companies','roles','permissions','model_has_roles','model_has_permissions','role_has_permissions','personal_access_tokens','email_verification_tokens','password_reset_tokens'],
  communication:['conversations','messages','conversation_participants','notifications','contact_inquiries','contact_inquiry_replies']
};
const erdPairs=new Set(ERD.foreignKeys.map(f=>[f.from,f.to].sort().join('|')));
const erdOrmOnly=ERD.ormRelations.filter(r=>r.from!==r.to&&!erdPairs.has([r.from,r.to].sort().join('|')));
state.erdScope='all';
state.erdShowOrm=true;
function erdNode(t){
  const fk=ERD.foreignKeys.filter(f=>f.from===t.name),pk=t.columns.filter(c=>c.primary).map(c=>c.name),keys=[...new Set([...pk,...fk.map(f=>f.field)])];
  return {id:'table:'+t.name,title:(window.innerWidth||1440)<700?t.name.replaceAll('_',' '):t.name,kind:'table',icon:'database',ref:t.ref,source:t,
    description:(pk.length?'PK '+pk.join(', '):'No declared PK')+' · '+fk.length+' declared FK'+(fk.length===1?'':'s'),
    erdKeys:keys.slice(0,2)};
}
function buildErdGraph(){
  const mobile=(window.innerWidth||1440)<700,nodes=[],groups=[],edges=[];
  if(state.erdScope==='all'){
    const width=mobile?376:1200,w=mobile?164:346,h=mobile?86:116,gapX=mobile?14:42,gapY=mobile?14:42;
    const order=['transportation','clearance','warehousing','payments','identity','communication','catalog','governance','shared'];
    const columns=mobile?2:3;
    const pairs=new Map();
    [...ERD.foreignKeys.map(x=>({...x,kind:'FK'})),...(state.erdShowOrm?erdOrmOnly.map(x=>({...x,kind:'ORM'})):[])].forEach(link=>{
      const from=erdAreaOf(erdTables.get(link.from)),to=erdAreaOf(erdTables.get(link.to));if(from===to)return;
      const key=[from,to].sort().join('|');if(!pairs.has(key))pairs.set(key,[]);pairs.get(key).push(link);
    });
    order.forEach((area,i)=>{
      const tables=ERD.tables.filter(t=>erdAreaOf(t)===area),links=[...pairs.values()].flat().filter(x=>erdAreaOf(erdTables.get(x.from))===area||erdAreaOf(erdTables.get(x.to))===area);
      nodes.push({id:'erd-area:'+area,title:erdAreaName(area),description:mobile?tables.length+' tables':tables.length+' tables · '+links.filter(x=>x.kind==='FK').length+' database links',
        kind:'erd-area',icon:area==='transportation'?'truck':area==='clearance'?'customs':area==='warehousing'?'warehouse':'database',
        x:(mobile?12:40)+(i%columns)*(w+gapX),y:34+Math.floor(i/columns)*(h+gapY),w,h,source:{area,tables,links}});
    });
    [...pairs].forEach(([key,links])=>{
      const [from,to]=key.split('|'),visible=(['transportation','clearance','warehousing'].includes(from)&&to==='identity')||(from==='identity'&&['transportation','clearance','warehousing'].includes(to));
      edges.push({id:'erd-area-link:'+key,from:'erd-area:'+from,to:'erd-area:'+to,label:links.length+' links',
        confidence:'Verified',relationType:'area relationships',ref:links[0].ref,
        source:{links},revealOnSelect:mobile||!visible});
    });
    return {nodes,edges,groups,width,height:mobile?34+Math.ceil(order.length/2)*(h+gapY)+10:34+3*(h+gapY)+18};
  }
  const preferred=erdTableOrder[state.erdScope]||[];
  const selected=ERD.tables.filter(t=>erdAreaOf(t)===state.erdScope).sort((a,b)=>{
    const ai=preferred.indexOf(a.name),bi=preferred.indexOf(b.name);
    return (ai<0?999:ai)-(bi<0?999:bi)||a.name.localeCompare(b.name);
  });
  const allLinks=[...ERD.foreignKeys.map(x=>({...x,kind:'FK'})),...(state.erdShowOrm?erdOrmOnly.map(x=>({...x,kind:'ORM'})):[])];
  const external=allLinks.filter(x=>erdAreaOf(erdTables.get(x.from))!==erdAreaOf(erdTables.get(x.to))&&(erdAreaOf(erdTables.get(x.from))===state.erdScope||erdAreaOf(erdTables.get(x.to))===state.erdScope));
  const columns=mobile?2:4,w=mobile?164:270,h=mobile?96:126,gapX=mobile?14:20,gapY=mobile?12:17;
  const items=[...selected];
  if(external.length)items.push(null);
  items.forEach((t,i)=>{
    const n=t?erdNode(t):{id:'erd-boundary:'+state.erdScope,title:'Related areas',
      description:new Set(external.map(x=>erdAreaOf(erdTables.get(erdAreaOf(erdTables.get(x.from))===state.erdScope?x.to:x.from)))).size+' areas · '+external.length+' links',
      kind:'erd-boundary',icon:'link',source:{external}};
    n.x=(mobile?12:26)+(i%columns)*(w+gapX);n.y=24+Math.floor(i/columns)*(h+gapY);n.w=w;n.h=h;nodes.push(n);
  });
  const present=new Set(selected.map(t=>t.name)),fks=new Map();
  ERD.foreignKeys.filter(f=>present.has(f.from)&&present.has(f.to)).forEach(f=>{
    const key=f.from+'|'+f.to;if(!fks.has(key))fks.set(key,[]);fks.get(key).push(f);
  });
  [...fks].forEach(([key,items])=>{const f=items[0];edges.push({id:'erd-fk:'+key,from:'table:'+f.from,to:'table:'+f.to,
    label:items.map(x=>x.field).join(', ')+' → '+f.to,confidence:'Verified',relationType:'database foreign key',
    ref:f.ref,source:{foreignKeys:items},revealOnSelect:mobile})});
  const inboundCount=new Map();
  edges.forEach(e=>inboundCount.set(e.to,(inboundCount.get(e.to)||0)+1));
  const preferredLink=new Map();
  edges.filter(e=>e.relationType==='database foreign key').forEach(e=>{
    const current=preferredLink.get(e.from);
    if(!current||inboundCount.get(e.to)>inboundCount.get(current.to))preferredLink.set(e.from,e);
  });
  edges.filter(e=>e.relationType==='database foreign key').forEach(e=>{if(preferredLink.get(e.from)!==e)e.revealOnSelect=true});
  if(state.erdShowOrm){
    const ormPairs=new Map();erdOrmOnly.filter(r=>present.has(r.from)&&present.has(r.to)).forEach(r=>{
      const key=[r.from,r.to].sort().join('|');if(!ormPairs.has(key))ormPairs.set(key,[]);ormPairs.get(key).push(r);
    });
    [...ormPairs].forEach(([key,items])=>{const r=items[0];edges.push({id:'erd-orm:'+key,from:'table:'+r.from,to:'table:'+r.to,
      label:items.some(x=>x.kind.startsWith('morph'))?'Polymorphic ORM':'ORM relation',confidence:'Verified',
      relationType:items.some(x=>x.kind.startsWith('morph'))?'polymorphic ORM':'ORM declaration only',
      ref:r.ref,source:{ormRelations:items},revealOnSelect:true})});
  }
  const byTable=new Map();
  external.forEach(link=>{const name=erdAreaOf(erdTables.get(link.from))===state.erdScope?link.from:link.to;
    if(!byTable.has(name))byTable.set(name,[]);byTable.get(name).push(link)});
  [...byTable].forEach(([name,links])=>edges.push({id:'erd-external:'+name,from:'table:'+name,to:'erd-boundary:'+state.erdScope,
    label:links.length+' cross-area links',confidence:'Verified',relationType:'cross-area relationships',
    ref:links[0].ref,source:{links},revealOnSelect:true}));
  const height=42+Math.ceil(items.length/columns)*(h+gapY);
  return {nodes,edges,groups,width:mobile?376:1200,height};
}
const oldErdBuildGraphLayout=buildGraphLayout;
buildGraphLayout=function(){return state.view==='data'?buildErdGraph():oldErdBuildGraphLayout()};
const oldErdEdgeGeometry=edgeGeometry;
edgeGeometry=function(a,b){
  if(state.view==='data'&&a.id===b.id){
    const x1=a.x+a.w*.69,x2=a.x+a.w*.91,y=a.y;
    return {path:`M ${x1} ${y} C ${x1} ${y-31}, ${x2} ${y-31}, ${x2} ${y}`,
      labelX:(x1+x2)/2,labelY:y-33};
  }
  return oldErdEdgeGeometry(a,b);
};
const oldErdViewKey=viewKey;
viewKey=function(){return state.view==='data'?'data:'+state.erdScope:oldErdViewKey()};
const oldErdFit=fit;
fit=function(){oldErdFit();if(state.view==='data'&&state.erdScope!=='all'&&state.graph.height*state.scale<$('graphViewport').clientHeight){state.ty=34;applyViewport()}};
const oldErdRenderHeader=renderHeader;
renderHeader=function(){
  oldErdRenderHeader();const active=state.view==='data';document.body.classList.toggle('erd-mode',active);
  $('erdScope').hidden=!active;$('erdSearch').hidden=!active;$('erdOrmWrap').hidden=!active;
  if(!active)return;
  $('pageTitle').textContent='Entity relationship diagram';
  $('pageDescription').textContent='All migration tables are indexed. Solid arrows are declared foreign keys; dashed lines are ORM methods without matching constraints.';
  $('journeySelect').hidden=true;$('actorsButton').hidden=true;$('capabilitiesButton').hidden=true;
  $('erdScope').value=state.erdScope;renderViewInfo();
};
const oldErdRenderMapKey=renderMapKey;
renderMapKey=function(){
  if(state.view!=='data')return oldErdRenderMapKey();
  const root=$('legendContent');clear(root);
  [['Area overview','Each area groups its tables. Select it to see every table in that area. An area line combines exact relationships listed on click.'],
   ['Solid arrow','A migration foreign key points from the child table to the referenced table.'],
   ['Dashed line','A model declares an ORM link without a matching database foreign key. Dotted lines mark polymorphic ORM links.'],
   ['Connected records','Open this boundary card to see every link to tables in another area. No links are silently removed.'],
   ['PK / FK','Primary and foreign key fields; click a table for all columns and source.']].forEach(([title,copy])=>{
    const row=node('div','key-row',null,root);node('strong','',title,row);node('span','',copy,row)
  });$('legendTitle').textContent='ERD key';
};
const oldErdRenderGraph=renderGraph;
renderGraph=function(options){
  oldErdRenderGraph(options);if(state.view!=='data')return;
  $('coverageBadge').textContent=state.erdScope==='all'
    ?(window.innerWidth||1440)<700?'9 areas · '+ERD.coverage.tables+' tables · Choose an area':'9 areas · '+ERD.coverage.tables+' tables · '+ERD.coverage.migrationForeignKeys+' migration FKs · '+ERD.coverage.ormMethods+' ORM methods'
    :(window.innerWidth||1440)<700
      ?(state.graph.nodes.length-(state.graph.nodes.some(n=>n.kind==='erd-boundary')?1:0))+' tables · Tap a table for links'
      :(state.graph.nodes.length-(state.graph.nodes.some(n=>n.kind==='erd-boundary')?1:0))+' of '+ERD.coverage.tables+' tables · '+(state.graph.nodes.some(n=>n.kind==='erd-boundary')?'Cross-area links available':'No cross-area links');
  state.graph.nodes.forEach(n=>{
    const button=document.querySelector('[data-node-id="'+CSS.escape(n.id)+'"]');if(!button)return;
    if(n.kind==='erd-area'){
      const eyebrow=button.querySelector('.node-eyebrow');if(eyebrow)eyebrow.textContent='Schema area';
      button.addEventListener('click',event=>{event.stopImmediatePropagation();event.preventDefault();state.erdScope=n.source.area;$('erdScope').value=state.erdScope;state.selected=null;renderGraph()},true);
      return;
    }
    if(n.kind==='erd-boundary'){const eyebrow=button.querySelector('.node-eyebrow');if(eyebrow)eyebrow.textContent='Related areas';return}
    if(n.kind!=='table')return;
    const body=node('span','erd-key-fields',null,button);
    n.erdKeys.forEach(name=>{const col=n.source.columns.find(c=>c.name===name),tag=node('span','erd-key-field',null,body);
      node('b','',col?.primary?'PK':'FK',tag);node('code','',name,tag)});
    if(n.source.columns.length>n.erdKeys.length)node('span','erd-more-fields','+'+(n.source.columns.length-n.erdKeys.length)+' columns',body);
  });
};
const oldErdRenderModal=renderModal;
renderModal=function(){
  oldErdRenderModal();
  if(state.view!=='data'||state.modal?.type!=='node')return;
  if(state.modal.item?.kind==='erd-boundary'){$('dialogKicker').textContent='Cross-area records';return}
  if(state.modal.item?.kind!=='table')return;
  $('dialogKicker').textContent='Database table';
  $('dialogSubtitle').textContent=state.modal.item.source.name+' · '+state.modal.item.description;
  const tabs=$('dialogTabs').querySelectorAll('button');
  if(tabs.length===4){tabs[1].textContent='Columns';tabs[2].textContent='Relationships';tabs[3].textContent='Source evidence'}
};
const oldErdRenderEdges=renderEdges;
renderEdges=function(){
  oldErdRenderEdges();if(state.view!=='data')return;
  const byId=new Map(state.graph.edges.map(e=>[e.id,e]));
  document.querySelectorAll('#edgeGroup .edge-path[data-edge]').forEach(path=>{
    const edge=byId.get(path.dataset.edge);
    if(edge?.relationType==='database foreign key')path.classList.add('erd-fk-edge');
    if(edge?.relationType==='ORM declaration only')path.classList.add('erd-orm-edge');
    if(edge?.relationType==='polymorphic ORM')path.classList.add('erd-morph-edge');
    if(edge?.relationType==='area relationships')path.classList.add('erd-area-edge');
    if(edge?.relationType==='cross-area relationships')path.classList.add('erd-cross-edge');
  });
};
function erdOpenTable(name){
  const table=erdTables.get(name);if(!table)return;
  const item=state.graph?.nodes.find(n=>n.id==='table:'+name)||erdNode(table);
  openDetail({type:'node',item},document.querySelector('[data-node-id="'+CSS.escape(item.id)+'"]')||$('erdSearch'),{push:!!$('detailDialog').open});
}
function erdSourceRow(root,label,ref){const row=node('div','erd-source-row',null,root);node('span','',label,row);sourceLink(row,ref)}
function erdLinkLabel(link){
  return link.kind==='FK'
    ?link.from+'.'+link.field+' → '+link.to+'.'+link.targetField+' (database FK)'
    :link.model+'.'+link.method+'() → '+link.to+' ('+link.kind+' ORM method)';
}
function erdLinksDetail(root,links,title){
  node('h3','',title+' · '+links.length,root);
  links.forEach(link=>erdSourceRow(root,erdLinkLabel(link),link.ref));
}
const oldErdRenderOverview=renderOverview;
renderOverview=function(root,type,item,component){
  if(state.view==='data'&&type==='node'&&item.kind==='erd-boundary'){
    textBlock(root,'What this means','Tables in this area also reference, or are referenced by, records in other areas. The exact links and evidence are listed below.');
    erdLinksDetail(root,item.source.external,'Cross-area relationships');return;
  }
  if(state.view==='data'&&type==='edge'&&['area relationships','cross-area relationships'].includes(item.relationType)){
    textBlock(root,'What connects these areas','This line groups separately declared relationships. It is not a request execution path.');
    erdLinksDetail(root,item.source.links,'Source-backed links');return;
  }
  if(state.view==='data'&&type==='node'&&item.kind==='table'){
    const t=item.source,out=ERD.foreignKeys.filter(f=>f.from===t.name),incoming=ERD.foreignKeys.filter(f=>f.to===t.name);
    textBlock(root,'What this record represents',erdPurpose[t.name]||'Stores '+t.name.replaceAll('_',' ')+' records used by '+erdAreaName(erdAreaOf(t))+'. The fields and links below come from source declarations.');
    const grid=node('div','detail-grid',null,root);
    [['Columns',t.columns.length],['Declared foreign keys',out.length],['Referenced by',incoming.length],['Mapped models',t.models.join(', ')||'None mapped']].forEach(([label,value])=>{
      const card=node('div','detail-card',null,grid);node('strong','',label,card);node('p','',String(value),card)});
    node('p','coverage-note','This is a static schema review. The live database and applied migration state were not checked.',root);return;
  }
  if(state.view==='data'&&type==='edge'&&item.relationType==='database foreign key'){
    item.source.foreignKeys.forEach(f=>{textBlock(root,'Declared database link',f.from+'.'+f.field+' → '+f.to+'.'+f.targetField);
      textBlock(root,'Cardinality and deletion',f.cardinality+' · '+(f.optional?'nullable':'required')+' child field · on delete '+(f.onDelete||'not specified'));sourceLink(root,f.ref)});
    return;
  }
  if(state.view==='data'&&type==='edge'&&['ORM declaration only','polymorphic ORM'].includes(item.relationType)){
    textBlock(root,'What this line means',item.relationType==='polymorphic ORM'
      ?'A model declares a polymorphic relation. The related record is selected by type and ID fields; this is not a database foreign key.'
      :'A model declares this relationship. No matching migration foreign key was found between these tables.');
    item.source.ormRelations.forEach(r=>erdSourceRow(root,r.model+'.'+r.method+'() · '+r.kind,r.ref));return;
  }
  oldErdRenderOverview(root,type,item,component);
};
const oldErdRenderHow=renderHow;
renderHow=function(root,type,item,component){
  if(state.view==='data'&&type==='edge'&&['area relationships','cross-area relationships'].includes(item.relationType)){
    erdLinksDetail(root,item.source.links,'Underlying relationships');return;
  }
  if(state.view==='data'&&type==='edge'&&item.relationType==='database foreign key'){
    item.source.foreignKeys.forEach(f=>{textBlock(root,'How the records connect',f.from+'.'+f.field+' stores the key from '+f.to+'.'+f.targetField+'.');
      textBlock(root,'Deletion rule',f.onDelete?f.onDelete+' is declared in the migration.':'No on-delete action was extracted from this declaration.');sourceLink(root,f.ref)});return;
  }
  if(state.view==='data'&&type==='edge'&&['ORM declaration only','polymorphic ORM'].includes(item.relationType)){
    textBlock(root,'What the model declares','The model method provides an application-level relation. It does not establish a database foreign-key constraint.');
    item.source.ormRelations.forEach(r=>erdSourceRow(root,r.model+'.'+r.method+'() · '+r.kind,r.ref));return;
  }
  if(state.view==='data'&&type==='node'&&item.kind==='table'){
    const t=item.source,fks=new Map(ERD.foreignKeys.filter(f=>f.from===t.name).map(f=>[f.field,f]));
    node('h3','','Columns declared in migrations',root);const list=node('div','erd-column-list',null,root);
    t.columns.forEach(c=>{const row=node('div','erd-column-row',null,list),left=node('div','',null,row);
      node('code','',c.name,left);node('small','',[c.primary?'PK':null,fks.has(c.name)?'FK':null,c.unique?'Unique':null,c.nullable?'Nullable':'Required'].filter(Boolean).join(' · '),left);
      node('span','',c.type,row);if(fks.has(c.name))node('small','',fks.get(c.name).to+'.'+fks.get(c.name).targetField,row)});
    if(t.polymorphic.length||t.polymorphicMethods.length){
      node('h3','','Polymorphic fields and methods',root);
      t.polymorphic.forEach(x=>erdSourceRow(root,x.name+' type / ID pair',x.ref));
      t.polymorphicMethods.forEach(x=>erdSourceRow(root,x.name+'(): '+x.typeField+' + '+x.idField,x.ref));
    }return;
  }
  oldErdRenderHow(root,type,item,component);
};
const oldErdRenderConnections=renderConnections;
renderConnections=function(root,type,item,component){
  if(state.view==='data'&&type==='node'&&item.kind==='erd-boundary'){
    const names=[...new Set(item.source.external.flatMap(x=>[x.from,x.to]))].filter(name=>erdAreaOf(erdTables.get(name))!==state.erdScope);
    node('h3','','Related tables · '+names.length,root);
    names.forEach(name=>relatedButton(root,name,erdAreaName(erdAreaOf(erdTables.get(name))),()=>erdOpenTable(name)));return;
  }
  if(state.view==='data'&&type==='edge'&&['area relationships','cross-area relationships'].includes(item.relationType)){
    const names=[...new Set(item.source.links.flatMap(x=>[x.from,x.to]))];
    node('h3','','Tables behind this connection',root);
    names.forEach(name=>relatedButton(root,name,erdAreaName(erdAreaOf(erdTables.get(name))),()=>erdOpenTable(name)));return;
  }
  if(state.view==='data'&&type==='edge'&&['database foreign key','ORM declaration only','polymorphic ORM'].includes(item.relationType)){
    const from=item.from.slice(6),to=item.to.slice(6);node('h3','','Connected tables',root);
    relatedButton(root,from,'Open the source table',()=>erdOpenTable(from));
    relatedButton(root,to,'Open the related table',()=>erdOpenTable(to));return;
  }
  if(state.view==='data'&&type==='node'&&item.kind==='table'){
    const name=item.source.name,out=ERD.foreignKeys.filter(f=>f.from===name),incoming=ERD.foreignKeys.filter(f=>f.to===name);
    node('h3','','References · '+out.length,root);out.forEach(f=>relatedButton(root,f.to,f.field+' → '+f.to+'.'+f.targetField+' · migration FK',()=>erdOpenTable(f.to)));
    node('h3','','Referenced by · '+incoming.length,root);incoming.forEach(f=>relatedButton(root,f.from,f.from+'.'+f.field+' → '+name+'.'+f.targetField+' · migration FK',()=>erdOpenTable(f.from)));
    const orm=erdOrmOnly.filter(r=>r.from===name||r.to===name);
    node('h3','','ORM links without matching FK · '+orm.length,root);
    orm.forEach(r=>{const target=r.from===name?r.to:r.from;relatedButton(root,target,r.model+'.'+r.method+'() · '+r.kind,()=>erdOpenTable(target))});
    if(!out.length&&!incoming.length&&!orm.length)node('p','','No relationship was established from the indexed migrations or model methods.',root);
    return;
  }
  oldErdRenderConnections(root,type,item,component);
};
const oldErdRenderTechnical=renderTechnical;
renderTechnical=function(root,type,item,component){
  if(state.view==='data'&&type==='node'&&item.kind==='erd-boundary'){erdLinksDetail(root,item.source.external,'Sources');return}
  if(state.view==='data'&&type==='edge'&&['area relationships','cross-area relationships'].includes(item.relationType)){erdLinksDetail(root,item.source.links,'Sources');return}
  if(state.view==='data'&&type==='edge'&&item.relationType==='database foreign key'){
    evidence(root,'Verified');item.source.foreignKeys.forEach(f=>erdSourceRow(root,'Migration FK: '+f.from+'.'+f.field+' → '+f.to+'.'+f.targetField,f.ref));return;
  }
  if(state.view==='data'&&type==='edge'&&['ORM declaration only','polymorphic ORM'].includes(item.relationType)){
    evidence(root,'Verified');node('p','coverage-note','Verified model method; no matching database foreign-key constraint was found in the indexed migrations.',root);
    item.source.ormRelations.forEach(r=>erdSourceRow(root,r.model+'.'+r.method+'() · '+r.kind,r.ref));return;
  }
  if(state.view==='data'&&type==='node'&&item.kind==='table'){
    const t=item.source;textBlock(root,'Table identifier',t.name);erdSourceRow(root,'Table creation',t.ref);
    node('h3','','Foreign-key declarations',root);ERD.foreignKeys.filter(f=>f.from===t.name).forEach(f=>erdSourceRow(root,f.field+' → '+f.to+'.'+f.targetField+'; on delete '+(f.onDelete||'not specified'),f.ref));
    node('h3','','Other migration constraints',root);t.constraints.forEach(c=>erdSourceRow(root,c.kind+': '+c.text,c.ref));
    node('h3','','Mapped ORM methods',root);ERD.ormRelations.filter(r=>r.from===t.name).forEach(r=>erdSourceRow(root,r.model+'.'+r.method+'() → '+r.to+' ('+r.kind+')',r.ref));
    t.polymorphicMethods.forEach(r=>erdSourceRow(root,r.name+'() → polymorphic target through '+r.typeField+' and '+r.idField,r.ref));return;
  }
  oldErdRenderTechnical(root,type,item,component);
};
const oldErdInstallEvents=installEvents;
installEvents=function(){
  oldErdInstallEvents();
  const select=$('erdScope');[['all','All areas · 56 tables'],...erdAreas].forEach(([id,label])=>{const option=node('option','',label,select);option.value=id});select.value=state.erdScope;
  ERD.tables.slice().sort((a,b)=>a.name.localeCompare(b.name)).forEach(t=>{const option=node('option','',null,$('erdTableNames'));option.value=t.name});
  select.onchange=()=>{state.erdScope=select.value;state.selected=null;renderGraph()};
  $('erdOrmToggle').checked=state.erdShowOrm;$('erdOrmToggle').onchange=()=>{state.erdShowOrm=$('erdOrmToggle').checked;renderGraph({fitView:false})};
  const search=$('erdSearch'),find=()=>{const name=search.value.trim(),t=erdTables.get(name);if(!t)return;
    state.erdScope=erdAreaOf(t);select.value=state.erdScope;state.selected='table:'+name;renderGraph();focusNode(state.selected);search.value=''};
  search.onchange=find;search.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();find()}};
};
