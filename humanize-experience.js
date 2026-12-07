// Reading-first presentation. Source declarations and reviewed traces remain separate.
const humanizeBaseOverview=renderOverview;
const humanizeBaseHow=renderHow;
const humanizeBaseConnections=renderConnections;
const humanizeBaseSubtitle=modalSubtitle;
const humanizeBaseBuildGraphLayout=buildGraphLayout;

// The table purpose is a reading aid; fields and relationships still come from
// migration declarations in the ERD. Runtime database state is not implied.
Object.assign(erdPurpose,{
  banks:'Bank choices stored for forms and company information.',
  cache_locks:'Lock records used by the configured cache implementation.',
  cache:'Cached values when the database cache driver is selected.',
  cargo_types:'Cargo categories that other records can refer to.',
  clearance_services:'Clearance service choices stored in the catalog.',
  clients:'Client profile records associated with user accounts.',
  company_cargo_types:'Links company records to their listed cargo types.',
  company_ports:'Links companies to ports in their service information.',
  company_service_areas:'Links companies to the areas in which they list services.',
  company_vehicle_types:'Links transport companies to listed vehicle types.',
  company_warehouse_profiles:'Warehouse service profile information for companies.',
  contact_inquiries:'Messages sent through the contact form.',
  contact_inquiry_replies:'Replies associated with contact inquiries.',
  conversation_participants:'People recorded as participants in a conversation.',
  disputes:'Dispute records linked to contested service work.',
  email_verification_tokens:'Tokens used during email verification.',
  jobs:'Queued work records used when the database queue driver is selected.',
  model_has_permissions:'Direct permission assignments for role-managed models.',
  model_has_roles:'Role assignments for role-managed models.',
  pages:'Managed site content pages.',
  password_reset_tokens:'Tokens used during password reset.',
  permissions:'Named permissions available to the access-control system.',
  personal_access_tokens:'Tokens used to authenticate API requests.',
  ports:'Port options referenced by transport or clearance information.',
  reports:'Stored report records.',
  reviews:'Reviews associated with service work.',
  role_has_permissions:'Links roles to their granted permissions.',
  roles:'Named roles used for access checks.',
  service_areas:'Geographic service-area options.',
  sessions:'Session records when database-backed sessions are configured.',
  subscribers:'Addresses recorded through the subscription feature.',
  testimonials:'Testimonials managed as site content.',
  vehicle_types:'Vehicle categories listed for transport work.',
  warehouse_booking_extensions:'Extra time or space requested for an existing warehouse booking.',
  warehouse_services:'Service choices associated with warehouses.',
  warehouse_skus:'Warehouse stock-keeping identifiers.',
});
const tableDisplayNames={
  model_has_roles:'Assigned roles',model_has_permissions:'Direct permissions',role_has_permissions:'Role permissions',
  company_cargo_types:'Company cargo types',company_ports:'Company ports',company_service_areas:'Company service areas',
  company_vehicle_types:'Company vehicle types',warehouse_skus:'Warehouse SKUs',
  personal_access_tokens:'API access tokens',email_verification_tokens:'Email verification tokens',
  password_reset_tokens:'Password reset tokens',cache_locks:'Cache locks'
};
function readableTableName(name){return tableDisplayNames[name]||name.replaceAll('_',' ').replace(/\b[a-z]/g,x=>x.toUpperCase())}

const plainAreaPaths={
  identity:['Visitors can use public information.','People sign in before using protected actions.','Each action can check whether that person is allowed to continue.'],
  warehousing:['People find warehouse space.','A client requests space for a quantity and period.','The application checks capacity and price before it records the booking.'],
  clearance:['A client requests customs clearance.','A clearance company can respond with a quotation.','Accepted work moves into a booking with documents and payment stages.'],
  transportation:['A client posts a transport job.','Companies can submit bids; the client chooses an eligible bid.','The chosen job moves through delivery and proof review in later requests.'],
  inventory:['Stock is recorded for warehouse work.','Incoming and outgoing movements have separate records and actions.','The exact rules depend on the movement being opened.'],
  payments:['A business action records an amount due.','Online checkout can ask Moyasar for an invoice.','A later payment event can update the related work.'],
  communication:['Work can produce messages or notifications.','Notification preferences can prevent a notification from being created.','Delivery timing depends on the configured channel.'],
  catalog:['The platform stores choices such as services and cargo types.','Some lists are public; changing catalog content uses protected actions.','Other work can refer to these stored choices.'],
  governance:['People can review or dispute service work through separate actions.','Reports and dashboards present stored activity.','Each action has its own access and data rules.']
};

function humanizedSummary(c){return componentDescriptions[c.name]||c.summary}
function humanizedContext(c){
  const ctx=state.modal?.storyContext;
  if(ctx?.flow&&ctx.step)return {title:'In this request',copy:journeyCopy[ctx.flow.id]?.steps[ctx.flow.steps.indexOf(ctx.step)]?.[1]||ctx.step.what,step:ctx.step,flow:ctx.flow};
  const lifecycle=state.modal?.lifecycleContext;
  if(lifecycle?.phase)return {title:'In this business journey',copy:lifecycle.phase.detail,step:null,flow:null};
  return null;
}
function humanizedCoverage(root,c){
  const flows=storyFlowsForComponent(c);
  const note=flows.length
    ? `This part appears in ${flows.length} reviewed request ${flows.length===1?'journey':'journeys'}. Other methods may have different behavior.`
    : 'This part is indexed from source. Its full execution path has not been reviewed.';
  node('p','human-coverage',note,root);
}
function humanizedStoryLinks(root,c){
  const flows=storyFlowsForComponent(c);
  node('h3','','See it in a real request',root);
  if(!flows.length){node('p','human-muted','No detailed request journey follows this part yet. Open the implementation for its declared methods and source.',root);return}
  const list=node('div','human-link-list',null,root);
  flows.forEach(f=>relatedButton(list,f.title,f.plain,()=>{closeDetail();enterRequestGuide(f.id)}));
}
function humanizedMethodSummary(c,m){
  const reviewed=reviewedMethodSteps(c,m);
  return methodNarratives[c.name]?.[m.name]||reviewed.map(x=>journeyCopy[x.flow.id]?.steps[x.flow.steps.indexOf(x.step)]?.[1]||x.step.what).join(' ')||null;
}
function humanizedMainMethods(c){
  const methods=c.methods.filter(m=>!['__construct','rules','authorize','toArray','bodyParameters'].includes(m.name));
  const reviewed=methods.filter(m=>reviewedMethodSteps(c,m).length||methodNarratives[c.name]?.[m.name]);
  return (reviewed.length?reviewed:methods).slice(0,5);
}
function humanizedMethodList(root,c){
  const methods=humanizedMainMethods(c);
  node('h3','','What this part can do',root);
  if(!methods.length){node('p','human-muted','The source index does not list a public action for this part. Open Technical details for its declaration.',root);return}
  node('p','human-muted','These are declared methods, not steps that always run in this order.',root);
  const list=node('div','human-method-list',null,root);
  methods.forEach(m=>{
    const row=node('div','human-method-row',null,list),label=humanizedMethodSummary(c,m);
    node('strong','',label||`${m.name}() is declared in this component. Its behavior has not been reviewed step by step.`,row);
    node('code','',m.name+'()',row);
    if(label){const hits=reviewedMethodSteps(c,m);node('small','',hits.length?'Used in a reviewed request':'Method purpose indexed from source review',row)}
  });
  if(c.methods.length>methods.length)node('p','human-muted',`Showing ${methods.length} of ${c.methods.length} indexed methods. Technical details lists every method.`,root);
}

modalSubtitle=function(){
  const m=state.modal;
  if(m?.type==='component')return `In ${domainForComponent(m.item)?.name||'shared platform work'}`;
  if(m?.type==='node'&&m.item?.source?.kind&&componentById.has(m.item.id))return `In ${domainForComponent(m.item.source)?.name||'shared platform work'}`;
  if(m?.type==='node'&&m.item?.kind==='table')return `Stored record in ${erdAreaName(erdAreaOf(m.item.source))}`;
  return humanizeBaseSubtitle();
};

const humanizeBaseRenderModal=renderModal;
renderModal=function(){
  humanizeBaseRenderModal();
  if(state.view==='data'&&state.modal?.type==='node'&&state.modal.item?.kind==='table')
    $('dialogSubtitle').textContent=`Stored record in ${erdAreaName(erdAreaOf(state.modal.item.source))}`;
};

renderOverview=function(root,type,item,c){
  if(state.view==='architecture'&&type==='node'&&item.arch&&!c){
    const lead=node('div','human-lead',null,root);node('p','',item.description,lead);
    const more=node('details','human-more',null,root);node('summary','','How this works in the booking example',more);
    node('p','',item.arch.detail,more);sourceLink(more,item.ref);
    node('p','human-coverage','This is one reviewed booking path. Other requests can use different parts.',root);
    return;
  }
  if(type==='node'&&item.kind==='domain'&&areaExplanations[item.id]){
    const area=areaExplanations[item.id],lead=node('div','human-lead',null,root);
    node('p','',area.lead,lead);
    textBlock(root,'People involved',item.source.actors);
    node('h3','','How this work usually unfolds',root);
    const list=node('ol','human-area-path',null,root);
    (plainAreaPaths[item.id]||area.path).forEach(line=>node('li','',line,list));
    const flows=DATA.flows.filter(f=>f.domain===item.id);
    if(flows.length){node('h3','','Follow a real request',root);flows.forEach(f=>relatedButton(root,f.title,f.plain,()=>{closeDetail();enterRequestGuide(f.id)}))}
    node('p','human-coverage',area.depth,root);
    return;
  }
  if(state.view==='data'&&type==='node'&&item.kind==='table'){
    const t=item.source,out=ERD.foreignKeys.filter(f=>f.from===t.name),incoming=ERD.foreignKeys.filter(f=>f.to===t.name),lead=node('div','human-lead',null,root);
    node('p','',erdPurpose[t.name]||`Stores ${readableTableName(t.name).toLowerCase()} records.`,lead);
    textBlock(root,'How to read its links',`This record points to ${new Set(out.map(f=>f.to)).size} other ${out.length===1?'record type':'record types'}. ${new Set(incoming.map(f=>f.from)).size} ${incoming.length===1?'record type points':'record types point'} back to it. Open Connections to see their names and the declared links.`);
    node('p','human-coverage','This describes the migration and model declarations in the analyzed source, not a live database.',root);
    return;
  }
  if(type==='route'){
    const flow=item.flowId&&flowById.get(item.flowId),target=componentByName.get(item.controller);
    const lead=flow?flow.plain:target?`This address reaches ${componentLabel(target)}. Its exact business decisions have not been traced in this explorer.`:'This route is indexed from the route declaration. Its business decisions have not been traced here.';
    const box=node('div','human-lead',null,root);node('p','',lead,box);
    if(flow)relatedButton(root,'Follow the reviewed request',flow.title,()=>{closeDetail();enterRequestGuide(flow.id)});
    else node('p','human-coverage','Route declaration verified. The complete execution path is not reviewed.',root);
    return;
  }
  if(type==='node'&&item.source?.method){
    const {component,method}=item.source,copy=humanizedMethodSummary(component,method);
    const lead=node('div','human-lead',null,root);node('p','',copy||`The source declares ${method.name}() in ${componentLabel(component)}. Its decisions and results have not been reviewed as a complete journey.`,lead);
    node('p','human-muted',`Part of ${componentLabel(component)}.`,root);
    const hits=reviewedMethodSteps(component,method);
    if(hits.length){node('h3','','Where it appears',root);hits.forEach(x=>relatedButton(root,x.flow.title,x.step.title,()=>{closeDetail();enterRequestGuide(x.flow.id);setStep(x.flow.steps.indexOf(x.step),{center:true})}))}
    else node('p','human-coverage','Method declaration indexed; full execution not reviewed.',root);
    return;
  }
  if(c){
    const context=humanizedContext(c),lead=node('div','human-lead',null,root);
    node('p','',humanizedSummary(c),lead);
    if(context){
      const box=node('section','human-context',null,root);node('span','dialog-kicker',context.title,box);
      node('p','',context.copy,box);
      if(context.step)sourceLink(box,context.step.ref);
      const all=node('button','inline-link','See all responsibilities',box);all.type='button';all.onclick=()=>{state.modal.storyContext=null;state.modal.lifecycleContext=null;renderModal()};
    }
    const area=domainForComponent(c);
    const facts=node('div','human-facts',null,root);
    const purpose=node('div','human-fact',null,facts);node('span','','Business area',purpose);node('strong','',area?.name||'Shared platform work',purpose);
    const role=node('div','human-fact',null,facts);node('span','','Role',role);node('strong','',typeNames[c.kind]||c.kind,role);
    humanizedStoryLinks(root,c);humanizedCoverage(root,c);
    return;
  }
  humanizeBaseOverview(root,type,item,c);
};

renderHow=function(root,type,item,c){
  if(c&&!(type==='node'&&item.source?.method)){
    const context=humanizedContext(c);
    if(context?.step){
      const step=context.step;
      node('h3','','What happens in this request',root);
      const list=node('div','human-process',null,root);
      [['Information used',step.input],['What this part does',context.copy],['Result or change',step.output]].forEach(([title,copy],i)=>{
        const row=node('div','human-process-row',null,list);node('span','human-process-number',String(i+1),row);
        const body=node('div','',null,row);node('strong','',title,body);node('p','',copy,body);
      });
      if(step.failure&&step.failure!=='No branch is documented here.'){
        const stop=node('div','human-stop',null,root);node('strong','','If it cannot continue',stop);node('p','',step.failure,stop);
      }
      node('p','human-muted','This describes the selected request step. Other methods in this component may behave differently.',root);
      sourceLink(root,step.ref);
      return;
    }
    if(context?.copy){textBlock(root,'In this business journey',context.copy);sourceLink(root,state.modal.lifecycleContext?.phase?.ref)}
    humanizedMethodList(root,c);
    const flows=storyFlowsForComponent(c);
    if(flows.length){node('h3','','What has been followed end to end',root);node('p','human-muted',`${flows.length} reviewed request ${flows.length===1?'journey uses':'journeys use'} this component. Open a journey to see inputs, decisions, changes, and failure paths in order.`,root)}
    return;
  }
  humanizeBaseHow(root,type,item,c);
};

renderConnections=function(root,type,item,c){
  if(c&&state.view!=='architecture'&&!(type==='node'&&item.source?.method)){
    const grouped=(entries,title,empty)=>{
      node('h3','',title,root);
      if(!entries.length){node('p','human-muted',empty,root);return}
      const groups=new Map();entries.forEach(({target,dep})=>{if(!groups.has(target.id))groups.set(target.id,{target,deps:[]});groups.get(target.id).deps.push(dep)});
      const list=node('div','human-connection-list',null,root);
      const renderGroup=(parent,{target,deps})=>{
        const details=node('details','human-connection',null,parent),summary=node('summary','',null,details),copy=node('span','',null,summary);
        node('strong','',componentLabel(target),copy);node('small','',humanizedSummary(target),copy);
        node('span','human-count',`${deps.length} ${deps.length===1?'call':'calls'}`,summary);
        const body=node('div','human-connection-body',null,details);
        const open=node('button','inline-link','Open this part',body);open.type='button';open.onclick=()=>openDetail({type:'component',item:target},null,{push:true});
        deps.forEach(dep=>{const row=node('div','technical-row',null,body);node('code','',dep.method+'()',row);evidence(row,dep.confidence);sourceLink(row,dep.ref)});
      };
      const all=[...groups.values()];all.slice(0,8).forEach(group=>renderGroup(list,group));
      if(all.length>8){const more=node('details','human-more',null,list);node('summary','',`Show ${all.length-8} more connected parts`,more);all.slice(8).forEach(group=>renderGroup(more,group))}
    };
    grouped((c.dependencies||[]).filter(x=>componentByName.has(x.target)).map(dep=>({target:componentByName.get(dep.target),dep})),
      'Parts it calls','No direct call to another indexed component was extracted from this part.');
    const incoming=DATA.components.flatMap(other=>(other.dependencies||[]).filter(dep=>dep.target===c.name).map(dep=>({target:other,dep})));
    grouped(incoming,'Parts that call it','No direct caller was extracted from the indexed source.');
    humanizedStoryLinks(root,c);
    node('p','human-coverage','These links are static source relationships. They do not prove that every request follows every link.',root);
    return;
  }
  humanizeBaseConnections(root,type,item,c);
};

buildGraphLayout=function(){
  const graph=humanizeBaseBuildGraphLayout();
  if(state.view==='data')graph.nodes.forEach(n=>{
    if(n.kind==='table'&&n.source?.name){
      n.title=readableTableName(n.source.name);
      n.description=erdPurpose[n.source.name]||`Stored records in ${erdAreaName(erdAreaOf(n.source))}.`;
    }
  });
  if(['domain','background','component'].includes(state.view))graph.nodes.forEach(n=>{
    const c=n.source?.kind&&componentById.get(n.id) || n.source?.component;
    if(c&&n.kind!=='method')n.description=humanizedSummary(c);
    if(n.kind==='method'&&n.source?.method)n.description=humanizedMethodSummary(n.source.component,n.source.method)||'Declared method; execution not reviewed.';
  });
  return graph;
};
