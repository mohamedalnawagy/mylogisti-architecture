// Discovery layer: cross-request business lifecycles remain separate from the five traced requests.
const DISC=DATA.discovery;
const discoveryActor=new Map(DISC.actors.map(a=>[a.id,a]));
const discoveryCapability=new Map(DISC.capabilities.map(c=>[c.id,c]));
const discoveryLifecycle=new Map(DISC.lifecycles.map(l=>[l.id,l]));
const lifecycleForPillar=id=>DISC.lifecycles.find(l=>l.pillar===(id==='inventory'?'warehousing':id));
let lifecycleTimer=null,discoveryMode='actors',discoveryReturn=null;
state.lifecycle=null;state.lifecycleStep=0;state.lifecycleOutcome=null;
systemChapters.splice(0,systemChapters.length,
  {title:'People start and receive work',copy:'Clients request logistics services. Company users respond through transport, clearance, or warehouse service profiles. Administrators manage selected platform actions. A named driver appears in records, but no driver account action was established.',view:'overview',targets:['transportation','clearance','warehousing'],links:['Client, company, and administrator are application roles.','A driver is a named participant in fields, not a verified login role.']},
  {title:'Three business pillars',copy:'Shipping moves jobs from bids to delivery proof. Customs clearance moves requests through quotations, documents, and duty review. Warehousing moves from reserving space to receiving and releasing stock.',view:'overview',targets:['transportation','clearance','warehousing'],links:['Each pillar has its own records and decisions.','Open a pillar to see its components and lifecycle.']},
  {title:'Requests meet their checks',copy:'The API applies shared request checks. Protected routes also require a signed-in user. Individual actions may then check ownership, permission, and supplied information before changing records.',view:'checks',targets:['check:0','check:1'],links:['Checks differ by endpoint.','A failed check can stop one request before business work begins.']},
  {title:'Work passes between people',copy:'A company may submit an offer, process documents, or record a handover in later requests. A client may accept, pay, submit a file, or review proof. These are separate actions over time, not one continuous HTTP request.',view:'overview',targets:['transportation','clearance','warehousing'],links:['Transport: job, bid, stage, proof, client review.','Clearance: request, quote, documents, duty review.','Warehouse: space, inbound, outbound, handover.']},
  {title:'Records preserve the result',copy:'Jobs, quotations, bookings, payments, stock movements, and documents are stored separately. The ERD covers every indexed migration table. Choose an area to see its tables, declared foreign keys, and links to records elsewhere.',view:'data',targets:['erd-area:transportation','erd-area:clearance','erd-area:warehousing'],links:['Search a table to inspect its fields and constraints.','A data relationship is not a request call.']},
  {title:'Other processes may continue work',copy:'Commands are registered to expire old bids, close completed work, and maintain warehouse bookings. Notifications can broadcast immediately; mail timing depends on the queue driver. Source code does not establish what runs in production.',view:'background',targets:['ExpireTransportationBids','NotificationCreated','MailService'],links:['Scheduled commands need a running scheduler.','External delivery depends on runtime configuration.']}
);
chapterIcons.splice(0,chapterIcons.length,'users','truck','shield','route','database','clock');

Object.assign(componentDescriptions,{
  TransportationJobService:'Creates transport jobs, advances an accepted delivery through its allowed stages, and records proof for client review.',
  ClearanceBookingWorkflowService:'Controls who may change a clearance booking stage, requests and receives documents, and handles duty-invoice review.',
  InboundService:'Checks the warehouse, booking, free capacity, and item ownership before recording stock arriving at a warehouse.',
  OutboundService:'Records a client request to release stock, calculates the company charge, and tracks pickup or return.',
  TransportationBidService:'Accepts company offers on transport jobs, checks live-bid rules, prepares payment, and updates the chosen bid.',
  ClearanceQuotationService:'Receives clearance quotations, rejects duplicate active offers, and applies the client’s acceptance to the booking.'
});

function stopLifecycle(){clearTimeout(lifecycleTimer);lifecycleTimer=null;const b=$('lifecyclePlay');if(b)b.textContent='Play'}
function enterLifecycle(id){const l=discoveryLifecycle.get(id);if(!l)return;stopLifecycle();exitGuide();$('systemStory').hidden=true;setView('domain',l.pillar,{lifecycle:id})}
function lifecycleStep(index){const l=discoveryLifecycle.get(state.lifecycle);if(!l)return;const previous=state.lifecycleStep;state.lifecycleStep=Math.max(0,Math.min(index,l.phases.length-1));if(previous!==state.lifecycleStep&&state.lifecycleOutcome){state.lifecycleOutcome=null;renderGraph({fitView:false})}const id='life:'+l.id+':'+l.phases[state.lifecycleStep].id;state.selected=id;updateEmphasis();renderEdges();renderLifecycleDock();const button=document.querySelector('[data-node-id="'+CSS.escape(id)+'"]');if(button){const rect=button.getBoundingClientRect(),visible=$('graphViewport').getBoundingClientRect();if(rect.top<visible.top+12||rect.bottom>visible.bottom-12||rect.left<visible.left+12||rect.right>visible.right-12)focusNode(id)}}
function selectLifecycleOutcome(id){const l=discoveryLifecycle.get(state.lifecycle);if(!l)return;stopLifecycle();const p=l.phases[state.lifecycleStep],alt=p.alternatives.find(x=>x.id===id);state.lifecycleOutcome=alt?.id||null;const target=alt?'life-result:'+alt.id:'life:'+l.id+':'+p.id;state.selected=target;renderGraph({fitView:false});const button=document.querySelector('[data-node-id="'+CSS.escape(target)+'"]');if(button){const rect=button.getBoundingClientRect(),visible=$('graphViewport').getBoundingClientRect();if(rect.top<visible.top+12||rect.bottom>visible.bottom-12||rect.left<visible.left+12||rect.right>visible.right-12)focusNode(target)}}
function renderLifecycleDock(){const l=discoveryLifecycle.get(state.lifecycle),dock=$('lifecycleDock');dock.hidden=!l;if(!l)return;const p=l.phases[state.lifecycleStep],a=discoveryActor.get(p.actor);
  const alt=p.alternatives.find(x=>x.id===state.lifecycleOutcome);
  $('lifecycleCounter').textContent=alt?`Alternative outcome · Step ${state.lifecycleStep+1} of ${l.phases.length}`:`${a?.name||p.actor} · Step ${state.lifecycleStep+1} of ${l.phases.length}`;
  $('lifecycleStepTitle').textContent=alt?.title||p.title;$('lifecycleStepCopy').textContent=alt?.detail||p.detail;$('lifecycleHandoff').textContent=alt?.result||`Record: ${p.state}. Next: ${p.handoff}.`;
  const selector=$('lifecycleOutcome');clear(selector);const main=node('option','','Main path',selector);main.value='';p.alternatives.forEach(x=>{const option=node('option','',x.title,selector);option.value=x.id});selector.value=state.lifecycleOutcome||'';$('lifecycleOutcomeWrap').hidden=!p.alternatives.length;
  $('lifecyclePrevious').disabled=state.lifecycleStep===0;$('lifecycleNext').disabled=!!alt||state.lifecycleStep===l.phases.length-1;
  $('lifecyclePlay').disabled=!!alt||state.lifecycleStep===l.phases.length-1;
}
function playLifecycle(){if(lifecycleTimer){stopLifecycle();return}const l=discoveryLifecycle.get(state.lifecycle);if(!l||state.lifecycleOutcome)return;if(state.lifecycleStep>=l.phases.length-1)lifecycleStep(0);$('lifecyclePlay').textContent='Pause';const tick=()=>{lifecycleTimer=setTimeout(()=>{if(state.lifecycleStep>=l.phases.length-1||state.lifecycleOutcome){stopLifecycle();return}lifecycleStep(state.lifecycleStep+1);tick()},Number($('lifecycleSpeed').value))};tick()}

const discoveryBaseSetView=setView;
setView=function(view,id,options={}){stopLifecycle();state.lifecycle=options.lifecycle||null;state.lifecycleStep=0;state.lifecycleOutcome=null;discoveryBaseSetView(view,id,options);renderLifecycleDock()};
const discoveryBaseBuildGraphLayout=buildGraphLayout;
buildGraphLayout=function(){
  if(state.view==='overview'){
    const base=discoveryBaseBuildGraphLayout(),byId=new Map(base.nodes.map(n=>[n.id,n]));
    const lanes=[{title:'The three business pillars',ids:['transportation','clearance','warehousing'],y:20,h:170},{title:'Shared capabilities',ids:['identity','payments','communication','catalog','governance'],y:208,h:288},{title:'System boundaries',ids:['boundary:database','boundary:moyasar','boundary:delivery'],y:514,h:145}];
    const nodes=[],groups=[];
    if(window.innerWidth<600){const sets=[{title:'The three business pillars',ids:['transportation','clearance','warehousing']},{title:'Shared capabilities',ids:['identity','payments','communication','catalog','governance']},{title:'System boundaries',ids:['boundary:database','boundary:moyasar','boundary:delivery']}],short={transportation:'Clients post jobs; companies bid, deliver, and provide proof.',clearance:'Companies quote, collect documents, and process clearance requests.',warehousing:'Clients reserve space; companies receive stock and release goods.'};let y=18;sets.forEach((set,row)=>{const gap=row===2?106:138,h=45+set.ids.length*gap;groups.push({title:set.title,x:8,y,w:374,h});set.ids.forEach((id,i)=>{const n=byId.get(id);if(!n)return;n.x=28;n.y=y+36+i*gap;n.w=334;n.h=row===2?90:row===0?120:108;n.description=short[id]||n.description;n.ordinal=row===0?String(i+1).padStart(2,'0'):null;n.icon={transportation:'truck',clearance:'customs',warehousing:'warehouse',identity:'users',payments:'payment',communication:'message',catalog:'catalog',governance:'governance','boundary:database':'database','boundary:moyasar':'payment','boundary:delivery':'message'}[id];nodes.push(n)});y+=h+18});return {nodes,groups,edges:[],width:390,height:y+10}}
    lanes.forEach((lane,row)=>{groups.push({title:lane.title,x:20,y:lane.y,w:1166,h:lane.h});lane.ids.forEach((id,i)=>{const n=byId.get(id);if(!n)return;const cols=row===1?3:3,slot=i%cols,rank=Math.floor(i/cols);n.x=40+slot*382;n.y=lane.y+35+rank*(row===1?122:0);n.w=344;n.h=row===0?116:row===1?105:92;n.ordinal=row===0?String(i+1).padStart(2,'0'):null;n.icon={transportation:'truck',clearance:'customs',warehousing:'warehouse',identity:'users',payments:'payment',communication:'message',catalog:'catalog',governance:'governance','boundary:database':'database','boundary:moyasar':'payment','boundary:delivery':'message'}[id];nodes.push(n)})});
    return {nodes,groups,edges:base.edges.filter(e=>nodes.some(n=>n.id===e.from)&&nodes.some(n=>n.id===e.to)).map(e=>({...e,revealOnSelect:true})),width:1206,height:684};
  }
  const l=discoveryLifecycle.get(state.lifecycle);
  if(state.view==='domain'&&l){const mobile=window.innerWidth<600,x=mobile?20:180,w=mobile?330:430,p=l.phases[state.lifecycleStep],alt=p?.alternatives.find(a=>a.id===state.lifecycleOutcome),phases=alt?l.phases.slice(0,state.lifecycleStep+1):l.phases;
    const nodes=phases.map((step,i)=>({id:'life:'+l.id+':'+step.id,title:step.title,description:step.detail.split('.')[0]+'.',kind:step.actor==='scheduler'?'job':step.actor==='visitor'?'action':'service',icon:step.actor==='scheduler'?'clock':step.actor==='visitor'?'search':step.actor==='transport-company'?'truck':step.actor==='clearance-company'?'customs':step.actor==='warehouse-company'?'warehouse':'users',ref:step.ref,x,y:28+i*145,w,h:108,ordinal:String(i+1).padStart(2,'0'),source:{lifecycle:l,phase:step}}));
    const edges=nodes.slice(1).map((n,i)=>({id:'life-edge:'+i,from:nodes[i].id,to:n.id,label:l.phases[i].handoff,confidence:'Verified',ref:n.ref,meaning:'Business handoff between separate entry points. It is not one synchronous request.',relationType:'business handoff'}));
    if(alt){const prior=nodes.at(-1);nodes.push({id:'life-result:'+alt.id,title:alt.title,description:alt.result,kind:'rejection',icon:'shield',ref:alt.ref,x,y:28+nodes.length*145,w,h:108,ordinal:'END',source:{lifecycle:l,phase:p,alternative:alt}});edges.push({id:'life-outcome:'+alt.id,from:prior.id,to:'life-result:'+alt.id,label:'stops here',confidence:'Verified',ref:alt.ref,meaning:alt.detail,relationType:'alternative outcome'})}
    return {nodes,edges,groups:[{title:'Separate requests and processes · follow the actors',x:mobile?8:126,y:8,w:mobile?374:540,h:Math.max(300,38+nodes.length*145)}],width:mobile?390:792,height:Math.max(400,48+nodes.length*145)}
  }
  return discoveryBaseBuildGraphLayout();
};
const discoveryBaseRenderHeader=renderHeader;
renderHeader=function(){discoveryBaseRenderHeader();const l=discoveryLifecycle.get(state.lifecycle);document.body.classList.toggle('lifecycle-mode',!!l);if(l){$('pageTitle').textContent=window.innerWidth<600?({warehousing:'Warehouse lifecycle',transportation:'Transport lifecycle',clearance:'Clearance lifecycle'}[l.pillar]):l.title;$('typeFilter').hidden=true;$('areaSelect').hidden=true;$('pageDescription').textContent=l.intro;$('systemStory').hidden=true;renderViewInfo()}const pillar=state.view==='domain'&&lifecycleForPillar(state.area);$('lifecycleButton').hidden=!pillar;$('lifecycleButton').textContent=l?(window.innerWidth<600?'Components':'Back to components'):'Follow business lifecycle';$('actorsButton').hidden=state.view==='flow'||state.view==='component';$('capabilitiesButton').hidden=state.view==='flow'||state.view==='component';$('lifecycleDock').hidden=!l};
const discoveryBaseRenderMapKey=renderMapKey;
renderMapKey=function(){if(!state.lifecycle)return discoveryBaseRenderMapKey();const root=$('legendContent');clear(root);[['solid','Each card is a separate request or scheduled process.'],['dashed','Arrows show the documented business handoff, not one synchronous call.'],['stop','An alternative outcome stops the selected path; later success steps are not executed.']].forEach(([kind,copy])=>{const row=node('div','key-row',null,root);node('i','key-swatch'+(kind==='dashed'?' inferred':''),null,row);node('span','',copy,row)});$('legendTitle').textContent='Business lifecycle key'};
const discoveryBaseRenderBreadcrumbs=renderBreadcrumbs;
renderBreadcrumbs=function(){discoveryBaseRenderBreadcrumbs();const l=discoveryLifecycle.get(state.lifecycle);if(l){$('breadcrumbs').append(icon('chevron'));node('span','',l.title,$('breadcrumbs'))}};
const discoveryBaseRenderGraph=renderGraph;
renderGraph=function(options){discoveryBaseRenderGraph(options);const l=discoveryLifecycle.get(state.lifecycle),cov=DISC.coverage;if(l){$('coverageBadge').textContent=`${l.phases.length} business steps · separate entry points · source-reviewed`;renderLifecycleDock();document.querySelectorAll('.graph-node[data-node-id^="life:"]').forEach(el=>{const phase=state.graph.nodes.find(n=>n.id===el.dataset.nodeId)?.source?.phase;if(phase){const eyebrow=el.querySelector('.node-eyebrow');if(eyebrow)eyebrow.textContent=discoveryActor.get(phase.actor)?.name||phase.actor}})}else if(state.view==='overview')$('coverageBadge').textContent=`3 pillars · ${cov.capabilitiesCurated} curated capabilities · ${cov.requestTracesReviewed} detailed request traces`;else if(state.view==='domain'){$('coverageBadge').textContent=`${state.graph.nodes.length} shown · ${DATA.components.filter(c=>c.domain===state.area).length} indexed components · ${DISC.capabilities.filter(c=>c.pillar===(state.area==='inventory'?'warehousing':state.area)).length} curated capabilities`}};
const discoveryBaseUpdateRevisionControls=updateRevisionControls;
updateRevisionControls=function(){discoveryBaseUpdateRevisionControls();if(state.view==='overview')$('coverageBadge').textContent=`3 pillars · ${DISC.coverage.capabilitiesCurated} curated capabilities · ${DISC.coverage.requestTracesReviewed} detailed request traces`;else if(state.lifecycle)$('coverageBadge').textContent=`${discoveryLifecycle.get(state.lifecycle)?.phases.length||0} business steps · separate entry points · source-reviewed`};
const discoveryBaseUpdateEmphasis=updateEmphasis;
updateEmphasis=function(){discoveryBaseUpdateEmphasis();const l=discoveryLifecycle.get(state.lifecycle);if(!l)return;document.querySelectorAll('.graph-node[data-node-id^="life:"]').forEach(el=>{const i=l.phases.findIndex(p=>el.dataset.nodeId==='life:'+l.id+':'+p.id);el.classList.toggle('lifecycle-current',i===state.lifecycleStep&&!state.lifecycleOutcome);el.classList.toggle('lifecycle-complete',i<state.lifecycleStep||i===state.lifecycleStep&&!!state.lifecycleOutcome);el.classList.toggle('lifecycle-upcoming',i>state.lifecycleStep)});document.querySelectorAll('.graph-node[data-node-id^="life-result:"]').forEach(el=>el.classList.toggle('lifecycle-current',!!state.lifecycleOutcome))};

function renderLifecycleDetail(root,type,item){const p=item.source?.phase,l=item.source?.lifecycle,alt=item.source?.alternative;if(!p||!l)return false;const cap=discoveryCapability.get(p.capability),actor=discoveryActor.get(p.actor);if(alt){
    if(state.activeTab==='overview'){textBlock(root,'What stopped this path',alt.detail);textBlock(root,'Result',alt.result);node('p','coverage-note','This is a documented alternative outcome of the selected business step. Later success steps are not executed on this path.',root)}
    else if(state.activeTab==='how-it-works'){textBlock(root,'Decision',alt.title);textBlock(root,'What the code does',alt.detail);textBlock(root,'Stored result',alt.result)}
    else if(state.activeTab==='connections'){relatedButton(root,p.title,'Return to the decision step',()=>openDetail({type:'node',item:state.graph.nodes.find(n=>n.id==='life:'+l.id+':'+p.id)},null,{push:true}))}
    else{evidence(root,'Verified');sourceLink(root,alt.ref);textBlock(root,'Entry point',cap?.entryPoints[0]?.label||'Not matched')}
    return true
  }if(state.activeTab==='overview'){
    textBlock(root,'What happens',p.detail);textBlock(root,'Who acts',`${actor?.name||p.actor}. ${actor?.kind||''}`);textBlock(root,'What changes',p.state);textBlock(root,'Who acts next',p.handoff);node('p','coverage-note','This map joins separate API requests and scheduled processes. Open a documented request journey for exact synchronous steps.',root);
  }else if(state.activeTab==='how-it-works'){
    textBlock(root,'How this phase starts',cap?.entryPoints.map(e=>e.label).join(' · ')||'No entry point matched');textBlock(root,'Decision or change',p.detail);textBlock(root,'Recorded state',p.state);textBlock(root,'Possible continuation',p.handoff);
  }else if(state.activeTab==='connections'){
    node('h3','','Related implementation',root);(cap?.components||[]).forEach(x=>{const c=componentById.get(x.id);if(c)relatedButton(root,componentLabel(c),componentDescriptions[c.name]||c.name,()=>openDetail({type:'component',item:c,lifecycleContext:{lifecycle:l,phase:p,capability:cap}},null,{push:true}))});
    const flows=DATA.flows.filter(f=>cap?.entryPoints.some(e=>e.label===f.endpoint));if(flows.length){node('h3','','Detailed request traces',root);flows.forEach(f=>relatedButton(root,f.title,f.endpoint,()=>{closeDetail();setView('flow',f.id)}))}
  }else{
    evidence(root,p.confidence);textBlock(root,'Capability',cap?.name||p.capability);textBlock(root,'Coverage',cap?.status||'Indexed');(cap?.entryPoints||[]).forEach(e=>{const row=node('div','technical-row',null,root);node('code','',e.label,row);sourceLink(row,e.ref)});sourceLink(root,p.ref);node('p','coverage-note','The lifecycle is assembled from static source evidence. It is not runtime tracing or proof of production enablement.',root)
  }return true}
const discoveryBaseRenderOverview=renderOverview,discoveryBaseRenderHow=renderHow,discoveryBaseRenderConnections=renderConnections,discoveryBaseRenderTechnical=renderTechnical;
const discoveryBaseRenderModal=renderModal;
renderModal=function(){discoveryBaseRenderModal();if(state.modal?.type==='node'&&state.modal.item?.source?.phase)$('dialogKicker').textContent=state.modal.item.source.alternative?'Alternative outcome':'Business step'};
renderOverview=function(root,type,item,c){if(type==='edge'&&item.relationType){textBlock(root,item.relationType==='alternative outcome'?'What stops here':'What this handoff means',item.meaning||item.label);textBlock(root,'Direction',`${nodeTitle(item.from)} → ${nodeTitle(item.to)}`);node('p','coverage-note','This is a source-backed business relationship between separate actions. It is not a single request call.',root);sourceLink(root,item.ref);return}if(type==='node'&&item.source?.phase)return renderLifecycleDetail(root,type,item);const ctx=state.modal?.lifecycleContext;if(c&&ctx){const block=node('section','story-role',null,root);node('span','dialog-kicker','In '+ctx.lifecycle.title,block);node('h3','',ctx.phase.title,block);node('p','',ctx.phase.detail,block);node('small','',`Actor: ${discoveryActor.get(ctx.phase.actor)?.name||ctx.phase.actor} · Record: ${ctx.phase.state}`,block)}discoveryBaseRenderOverview(root,type,item,c);if(type==='node'&&item.kind==='domain'&&DISC.pillars.some(p=>p.id===item.id)){const count=DISC.capabilities.filter(x=>x.pillar===item.id).length;node('h3','','People and work',root);node('p','',`${count} capabilities have been curated from this area. The complete component and route indexes remain available separately.`,root);const row=node('div','discovery-modal-actions',null,root);const actors=node('button','button secondary','People & roles',row);actors.onclick=()=>{closeDetail();openDiscovery('actors',item.id,actors)};const caps=node('button','button primary','Browse capabilities',row);caps.onclick=()=>{closeDetail();openDiscovery('capabilities',item.id,caps)}}};
renderHow=function(root,type,item,c){if(type==='edge'&&item.relationType){textBlock(root,'Relationship type',item.relationType);textBlock(root,'Source-backed explanation',item.meaning||item.label);sourceLink(root,item.ref);return}if(type==='node'&&item.source?.phase)return renderLifecycleDetail(root,type,item);const ctx=state.modal?.lifecycleContext;if(c&&ctx){textBlock(root,'In this business step',ctx.phase.detail);sourceLink(root,ctx.phase.ref)}return discoveryBaseRenderHow(root,type,item,c)};
renderConnections=function(root,type,item,c){if(type==='node'&&item.source?.phase)return renderLifecycleDetail(root,type,item);return discoveryBaseRenderConnections(root,type,item,c)};
renderTechnical=function(root,type,item,c){if(type==='node'&&item.source?.phase)return renderLifecycleDetail(root,type,item);return discoveryBaseRenderTechnical(root,type,item,c)};

function openDiscovery(mode='actors',pillar='all',trigger=document.activeElement){discoveryMode=mode;discoveryReturn=trigger;$('discoveryPillar').value=pillar||'all';$('discoverySearch').value='';renderDiscovery();$('discoveryDialog').showModal();$('discoverySearch').focus({preventScroll:true})}
function closeDiscovery(){if($('discoveryDialog').open)$('discoveryDialog').close();discoveryReturn?.focus?.({preventScroll:true});discoveryReturn=null}
function discoveryStatusLabel(status){return {
  'Representative behavior source-reviewed; other actions indexed':'Some steps reviewed',
  'Implemented routes; full trace pending':'Source indexed',
  'Conditional on runtime configuration':'Depends on setup',
  'Reachable route with ownership gap':'Access rule needs review',
  'Explicit application role':'Account role',
  'Company service profile':'Company type',
  'Public caller':'Visitor',
  'Shared access context, not a separate role':'Shared access',
  'External system participant':'External service',
  'Infrastructure process':'System process',
  'Field-level business participant':'Assigned participant'
}[status]||status}
function renderDiscovery(){
  const root=$('discoveryResults'),q=$('discoverySearch').value.trim().toLowerCase(),pillar=$('discoveryPillar').value;
  clear(root);$('discoveryTitle').textContent=discoveryMode==='actors'?'People & roles':'Business capabilities';
  $('discoveryIntro').textContent=discoveryMode==='actors'?'Who starts work, what they receive, and who acts next. Open a card for its source evidence.':'What people can do in each business area. Open a card for its route and source evidence.';
  if(discoveryMode==='actors'){
    const relevant=DISC.actors.filter(a=>pillar==='all'||DISC.capabilities.some(c=>c.pillar===pillar&&c.actors.includes(a.id))).filter(a=>!q||Object.values(a).join(' ').toLowerCase().includes(q));
    $('discoveryCount').textContent=`${relevant.length} of ${DISC.actors.length} participants shown`;
    relevant.forEach(a=>{const card=node('article','discovery-card',null,root),head=node('div','discovery-card-head',null,card);node('h3','',a.name,head);node('span','discovery-status',discoveryStatusLabel(a.kind),head);node('p','discovery-lead',a.does,card);[['Starts when',a.starts],['What happens next',a.next]].forEach(([label,value])=>{const row=node('div','discovery-fact',null,card);node('strong','',label,row);node('span','',value,row)});const more=node('details','discovery-more',null,card);node('summary','','What they can see, receive, and do',more);[['Can see',a.sees],['Who assigns work',a.assignedBy],['Receives',a.receives],['Produces',a.produces],['Source classification',a.kind]].forEach(([label,value])=>{const row=node('div','discovery-fact',null,more);node('strong','',label,row);node('span','',value,row)});sourceLink(more,a.ref)});
  }else{
    const relevant=DISC.capabilities.filter(c=>(pillar==='all'||c.pillar===pillar)&&(!q||[c.name,c.summary,...c.actors,c.records.join(' '),c.entryPoints.map(e=>e.label).join(' '),c.components.map(x=>x.name).join(' ')].join(' ').toLowerCase().includes(q)));
    $('discoveryCount').textContent=`${relevant.length} of ${DISC.capabilities.length} curated capabilities · ${DISC.coverage.apiRoutesIndexed} direct API routes mapped`;
    relevant.forEach(c=>{
      const card=node('article','discovery-card',null,root),head=node('div','discovery-card-head',null,card);node('h3','',c.name,head);node('span','discovery-status',discoveryStatusLabel(c.status),head);node('p','discovery-lead',c.summary,card);
      [['Who does it',c.actors.map(id=>discoveryActor.get(id)?.name||id).join(', ')],['Business area',DISC.pillars.find(p=>p.id===c.pillar)?.name||c.pillar]].forEach(([label,value])=>{const row=node('div','discovery-fact',null,card);node('strong','',label,row);node('span','',value||'Not established',row)});
      const actions=node('div','discovery-card-actions',null,card);
      if(c.story){const l=discoveryLifecycle.get(c.story);if(l){const b=node('button','button secondary','Follow business lifecycle',actions);b.onclick=()=>{closeDiscovery();enterLifecycle(l.id)}}}
      c.components.slice(0,3).forEach(x=>{const part=componentById.get(x.id);if(part){const b=node('button','inline-link',componentLabel(part),actions);b.onclick=()=>{closeDiscovery();openDetail({type:'component',item:part},b)}}});
      const evidencePanel=node('details','discovery-more',null,card);node('summary','','Records, entry points, and source evidence',evidencePanel);[['Records and states',c.records.join(', ')+(c.states?' / '+c.states:'')],['Main entry',c.entryPoints[0]?.label||'No entry point matched']].forEach(([label,value])=>{const row=node('div','discovery-fact',null,evidencePanel);node('strong','',label,row);node('span','',value||'Not established',row)});if(c.entryPoints.length>1)c.entryPoints.forEach(e=>{const row=node('div','discovery-entry',null,evidencePanel);node('code','',e.label,row);sourceLink(row,e.ref)});else if(c.evidence[0])sourceLink(evidencePanel,c.evidence[0]);
      const coverageRow=node('div','discovery-fact',null,evidencePanel);node('strong','','Review status',coverageRow);node('span','',c.status,coverageRow);
    });
  }
  if(!root.children.length)node('p','library-empty','No matching discoveries. Try another term or area.',root);
  $('discoveryFooter').textContent=`Coverage: ${DISC.coverage.apiRoutesIndexed} direct API routes mapped to capabilities; ${DISC.coverage.requestTracesReviewed} request traces reviewed step by step. A mapped route is not a fully traced behavior. Source presence does not prove production use.`;
}

const discoveryBaseRenderStoryLibrary=renderStoryLibrary;
renderStoryLibrary=function(){
  discoveryBaseRenderStoryLibrary();
  const root=$('storyResults'),q=$('storySearch').value.trim().toLowerCase(),actor=$('storyActor').value;
  const lifecycles=DISC.lifecycles.filter(l=>(actor==='all'||l.phases.some(p=>discoveryActor.get(p.actor)?.name===actor))&&(!q||[l.title,l.intro,DISC.pillars.find(p=>p.id===l.pillar)?.name,l.phases.map(p=>p.title).join(' ')].join(' ').toLowerCase().includes(q)));
  const first=root.querySelector('.library-empty');if(first&&lifecycles.length)first.remove();
  $('storyCount').textContent=`${DATA.flows.length} detailed request traces · ${DISC.lifecycles.length} cross-request lifecycles`;
  if(!lifecycles.length)return;
  const group=node('section','library-group lifecycle-library',null,root);
  node('h3','','Across people and separate requests',group);
  lifecycles.forEach(l=>{
    const card=node('article','story-card',null,group),top=node('div','story-card-top',null,card);
    node('span','story-actor',DISC.pillars.find(p=>p.id===l.pillar)?.name,top);
    node('span','story-coverage','Business lifecycle',top);
    node('h4','',l.title,card);node('p','',l.intro,card);
    const actions=node('div','story-card-actions',null,card),start=node('button','button primary','Follow this lifecycle',actions);
    start.onclick=()=>{closeStoryLibrary();enterLifecycle(l.id)};
    const details=node('details','story-card-details',null,card);
    node('summary','',`${l.phases.length} source-backed phases and entry points`,details);
    l.phases.forEach(p=>{const row=node('div','story-fact',null,details);node('strong','',`${discoveryActor.get(p.actor)?.name}: ${p.title}`,row);node('span','',p.detail,row);sourceLink(row,p.ref);p.alternatives.forEach(a=>{const result=node('div','story-fact story-alternative',null,details);node('strong','',a.title,result);node('span','',a.result,result);sourceLink(result,a.ref)})})
  });
  root.prepend(group);
};

// Every curated capability stays discoverable from the story library, while
// lifecycle and request traces remain the guided entry points.
const discoveryStoryLibraryWithLifecycles=renderStoryLibrary;
renderStoryLibrary=function(){
  discoveryStoryLibraryWithLifecycles();
  const root=$('storyResults'),q=$('storySearch').value.trim().toLowerCase(),actor=$('storyActor').value;
  const actions=DISC.capabilities.filter(c=>(actor==='all'||c.actors.some(a=>discoveryActor.get(a)?.name===actor))&&(!q||[c.name,c.summary,c.pillar,...c.actors.map(a=>discoveryActor.get(a)?.name||a),...c.entryPoints.map(e=>e.label)].join(' ').toLowerCase().includes(q)));
  const empty=root.querySelector('.library-empty');if(empty&&actions.length)empty.remove();
  $('storyCount').textContent=DISC.lifecycles.length+' cross-request lifecycles · '+DATA.flows.length+' detailed traces · '+actions.length+' of '+DISC.capabilities.length+' discovered actions';
  if(!actions.length)return;
  const group=node('section','library-group discovered-stories',null,root);
  node('h3','','Discovered actions',group);
  node('p','','These actions are source-indexed. The coverage label shows how deeply the behavior was reviewed.',group);
  const areas=[...DISC.pillars.map(p=>[p.id,p.name]),['shared','Shared capabilities'],['administration','Platform administration']];
  areas.forEach(([id,label])=>{
    const matching=actions.filter(c=>c.pillar===id);if(!matching.length)return;
    const section=node('details','discovered-story-area',null,group);if(q)section.open=true;
    node('summary','',label+' · '+matching.length+' '+(matching.length===1?'action':'actions'),section);
    matching.forEach(c=>{
      const card=node('article','discovered-story-row',null,section);
      const who=c.actors.map(a=>discoveryActor.get(a)?.name||a).join(', ');
      node('strong','',c.name,card);node('p','',c.summary,card);
      node('small','',who+' · '+c.status,card);
      const button=node('button','inline-link','Read action and evidence',card);
      button.onclick=()=>{closeStoryLibrary();openDiscovery('capabilities',c.pillar);$('discoverySearch').value=c.name;renderDiscovery()};
    });
  });
};

const discoveryBaseRenderNav=renderNav;
renderNav=function(){discoveryBaseRenderNav();const group=$('rail-children-areas');if(!group)return;const add=(label,description,action)=>{const b=node('button','rail-child discovery-rail-action',null);b.type='button';node('strong','',label,b);node('small','',description,b);b.onclick=()=>{const trigger=isMobileNav() ? $('menuButton') : b;closeMobileNav(false);action(trigger)};group.prepend(b)};add('Browse capabilities','Actions found across the backend',trigger=>openDiscovery('capabilities','all',trigger));add('People & roles','Who starts, receives, and completes work',trigger=>openDiscovery('actors','all',trigger))};
const discoveryBaseNavItems=navItems;
navItems=function(){return discoveryBaseNavItems().map(item=>item.id==='areas'?{...item,description:'3 pillars + shared work'}:item)};

// The complete index stays searchable; curated graphs intentionally show a small subset.
renderInventory=function(root){
  const controls=node('div','inventory-controls',null,root),input=node('input','',null,controls),select=node('select','',null,controls);
  input.type='search';input.placeholder='Find a class, method, route, record, or capability';input.setAttribute('aria-label','Search complete technical inventory');
  [['components','Components'],['routes','API routes'],['unmapped','Routes awaiting capability review'],['web','Web routes'],['tables','Database tables'],['capabilities','Curated capabilities']].forEach(([id,label])=>{const option=node('option','',label,select);option.value=id});
  const count=node('div','inventory-count','',root),results=node('div','item-list inventory-items',null,root),more=node('button','button secondary','Show more',root);more.type='button';let limit=80;
  const update=()=>{clear(results);const q=input.value.trim().toLowerCase(),kind=select.value||'components',cover=new Map(DISC.routeCoverage.map(r=>[r.id,r]));let items;
    if(kind==='components')items=DATA.components.filter(c=>[c.name,c.kind,c.domain,...c.methods.map(m=>m.name)].join(' ').toLowerCase().includes(q));
    else if(kind==='routes'||kind==='unmapped')items=DATA.routes.filter(r=>(kind==='routes'||!cover.get(r.id)?.capabilities.length)&&[r.method,r.path,r.name,r.domain].join(' ').toLowerCase().includes(q));
    else if(kind==='web')items=DATA.webRoutes.filter(r=>[r.method,r.path,r.name].join(' ').toLowerCase().includes(q));
    else if(kind==='tables')items=DATA.tables.filter(t=>[t.name,t.domain,...t.fields].join(' ').toLowerCase().includes(q));
    else items=DISC.capabilities.filter(c=>[c.name,c.summary,c.actor,c.pillar,...c.entryPoints.map(e=>e.label)].join(' ').toLowerCase().includes(q));
    count.textContent=`Showing ${Math.min(limit,items.length)} of ${items.length} matches · ${DATA.components.length} components, ${DATA.routes.length} API routes, ${DATA.webRoutes.length} web routes, ${DATA.tables.length} tables, ${DISC.capabilities.length} curated capabilities`;
    items.slice(0,limit).forEach(item=>{const b=node('button','',null,results),copy=node('span','',null,b);let label,subtitle,action;
      if(kind==='components'){label=item.name;subtitle=`${typeNames[item.kind]||item.kind} · ${domainForComponent(item)?.name||'Shared'}`;action=()=>openDetail({type:'component',item},null,{push:true})}
      else if(kind==='routes'||kind==='unmapped'||kind==='web'){label=item.method+' '+item.path;subtitle=`${item.name} · ${kind==='web'?'Web route':cover.get(item.id)?.capabilities.length?'Mapped capability':'Indexed only'}`;action=()=>openDetail({type:'route',item},null,{push:true})}
      else if(kind==='tables'){label=item.name;subtitle=`Database table · ${item.domain}`;action=()=>openDetail({type:'node',item:{id:'table:'+item.name,title:item.name,kind:'table',source:item,ref:item.ref}},null,{push:true})}
      else{label=item.name;subtitle=`${discoveryActor.get(item.actor)?.name||item.actor} · ${item.status}`;action=()=>{closeDetail();openDiscovery('capabilities',item.pillar)}}
      node('strong','',label,copy);node('small','',subtitle,copy);b.append(icon('chevron'));b.onclick=action
    });
    more.hidden=items.length<=limit;if(!items.length)node('p','','No matching items. Try a different name or route path.',results)
  };
  input.oninput=()=>{limit=80;update()};select.onchange=()=>{limit=80;update()};more.onclick=()=>{limit+=80;update()};update();input.focus({preventScroll:true})
};

const discoveryBaseInstallEvents=installEvents;
installEvents=function(){
  discoveryBaseInstallEvents();
  DISC.pillars.forEach(p=>{const option=node('option','',p.name,$('discoveryPillar'));option.value=p.id});
  [['shared','Shared work'],['administration','Platform administration and infrastructure']].forEach(([id,label])=>{const option=node('option','',label,$('discoveryPillar'));option.value=id});
  DISC.actors.forEach(a=>{if([...$('storyActor').children].some(option=>option.value===a.name))return;const option=node('option','',a.name,$('storyActor'));option.value=a.name});
  $('actorsButton').onclick=()=>openDiscovery('actors',state.view==='domain'?(state.area==='inventory'?'warehousing':state.area):'all',$('actorsButton'));
  $('capabilitiesButton').onclick=()=>openDiscovery('capabilities',state.view==='domain'?(state.area==='inventory'?'warehousing':state.area):'all',$('capabilitiesButton'));
  $('lifecycleButton').onclick=()=>{const l=lifecycleForPillar(state.area);if(state.lifecycle)setView('domain',state.area);else if(l)enterLifecycle(l.id)};
  $('discoverySearch').oninput=renderDiscovery;$('discoveryPillar').onchange=renderDiscovery;$('closeDiscovery').onclick=closeDiscovery;
  $('discoveryDialog').addEventListener('close',()=>{discoveryReturn?.focus?.({preventScroll:true});discoveryReturn=null});
  $('lifecyclePrevious').onclick=()=>{stopLifecycle();lifecycleStep(state.lifecycleStep-1)};
  $('lifecycleNext').onclick=()=>{stopLifecycle();lifecycleStep(state.lifecycleStep+1)};
  $('lifecycleRestart').onclick=()=>{stopLifecycle();lifecycleStep(0)};
  $('lifecyclePlay').onclick=playLifecycle;
  $('lifecycleOutcome').onchange=()=>selectLifecycleOutcome($('lifecycleOutcome').value);
  $('lifecycleDetail').onclick=()=>{const l=discoveryLifecycle.get(state.lifecycle),p=l?.phases[state.lifecycleStep];if(!p)return;const id=state.lifecycleOutcome?'life-result:'+state.lifecycleOutcome:'life:'+l.id+':'+p.id;const item=state.graph.nodes.find(n=>n.id===id);if(item)openDetail({type:'node',item},$('lifecycleDetail'))};
  $('storySearch').oninput=renderStoryLibrary;$('storyActor').onchange=renderStoryLibrary;
  $('freeButton').title='Explore the three pillars and their source-backed capabilities';
};
