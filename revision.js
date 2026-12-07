// Targeted review revision. The dataset and stable component IDs remain unchanged.
Object.assign(componentDescriptions, {
  WarehouseController:'Lists warehouses using the caller’s allowed view of the records.',
  WarehouseBookingController:'Accepts booking requests and returns a reservation or a booking error.',
  StoreWarehouseBookingRequest:'Checks the warehouse, space type, quantity, period, and start date before booking.',
  WarehouseService:'Retrieves warehouse lists and individual warehouse information.',
  WarehouseBookingService:'Checks capacity and price, saves the booking and pending payment, then prepares checkout.',
  WarehousePricingService:'Checks whether the requested space is available for the period and calculates its price.',
  BookingCheckoutService:'Skips online checkout for cash or bank transfer; otherwise requests a Moyasar invoice.',
  WarehouseBookingRepository:'Creates and retrieves stored warehouse booking records.',
  WarehouseRepository:'Reads warehouse records for listings and booking operations.',
  WarehouseBookingExtensionController:'Receives requests to add time or space to an existing warehouse booking.',
  WarehouseBookingExtensionService:'Checks space for extra months, prices the extension, stores it and a pending payment, then prepares checkout.',
  WarehouseMovementScopeService:'Limits movement and shipment records to the caller’s bookings or company warehouses.',
  ExpireTransportationBids:'Changes pending transport bids with a past valid_until date to expired.',
  ExpireClearanceQuotations:'Changes clearance quotations whose validity period has ended.',
  UserNotificationService:'Stores an allowed user notification and broadcasts its creation.',
  NotificationCreated:'Carries a newly stored notification to the configured broadcast driver.',
  ChatMessageDelivery:'Stores a chat message and attempts a live broadcast to other participants.',
  MailService:'Dispatches email work using the configured mail and queue drivers.',
  WebhookController:'Receives Moyasar payment events and passes them to payment processing.',
  MoyasarWebhookService:'Matches payment events to stored work and applies the matching status update.',
  AppServiceProvider:'Registers application services, observers, and named rate limits.',
  AdminCatalogObserver:'Responds to changes in catalog models it is registered to observe.'
});
Object.assign(displayNames,{
  WarehouseBookingExtensionController:'Booking extension requests',
  WarehouseBookingExtensionService:'Booking extensions',
  WarehouseMovementScopeService:'Movement access scope'
});

const methodNarratives={
  WarehouseBookingService:{
    __construct:'Receives the data, pricing, payment, and notification collaborators.',
    listForUser:'Selects the booking list and status counts for an administrator, company, or client.',
    getClientBookings:'Gets a paginated list of one client’s bookings.',
    getAllBookings:'Gets a paginated list for administrators.',
    getWarehouseBookings:'Gets bookings for one warehouse.',
    getCompanyWarehouseBookings:'Gets bookings belonging to one company.',
    create:'Checks capacity and price, then creates a booking and pending payment in one transaction.',
    update:'Finds a booking and saves changes inside a database transaction.',
    findByUuid:'Finds a booking with details using its public UUID.',
    findById:'Finds a booking with warehouse and client using its database ID.',
    cancel:'Marks the booking cancelled and sends updates to the client and provider.',
    accept:'Changes the booking status to active.',
    complete:'Changes the booking status to completed.',
    delete:'Soft-deletes the booking record.',
    getStatistics:'Reads statistics for a warehouse’s bookings.'
  },
  WarehouseBookingExtensionService:{
    create:'Checks space for extra months, calculates the price, stores the extension and pending payment, then requests checkout.',
    findByUuid:'Finds an extension together with its booking and payment.',
    appendBookingLog:'Adds an extension entry to the parent booking’s log.'
  }
};

const reviewedBranchResults = {
  'warehouse-booking': {
    capacity:{title:'Booking rejected · 422',copy:'The warehouse cannot supply the requested space. The service raises a validation error before a booking or payment is created. The database transaction rolls back, and the controller returns JSON 422 with its booking rejection message and validation errors.',output:'JSON 422. No booking or payment record is committed.',technical:'WarehouseBookingService.create → WarehouseBookingController.store'},
    gateway:{title:'Checkout rejected · 422',copy:'The online invoice request fails. The database transaction rolls back the booking and payment writes. A provider notification broadcast earlier in this operation may already have happened; the transaction cannot undo that external effect. The controller returns JSON 422.',output:'JSON 422. Booking and payment writes are rolled back; an earlier broadcast may remain.',technical:'BookingCheckoutService.createCheckoutUrl → WarehouseBookingController.store'},
    unauth:{title:'Sign-in required · 401',copy:'The protected route cannot identify the caller. Authentication stops the request before booking work begins and the API returns JSON 401.',output:'JSON 401. No booking work runs.'},
    validation:{title:'Booking details rejected',copy:'The booking input check rejects invalid fields before the controller runs. Invalid fields return 422; a failed authorize check can return 403.',output:'JSON 422 for invalid input or 403 for a failed authorize check.'}
  }
};

const bookingChapters = [
  {start:0,end:0,title:'Submit the booking',summary:'The customer sends the warehouse, space type, quantity, and dates.',why:'These details identify the space and period the customer wants.',next:'The API applies its shared checks.',stops:'A later check can reject missing or invalid details.'},
  {start:1,end:3,title:'Check the request',summary:'The application checks the caller and the supplied booking details.',why:'Only an identified caller with acceptable details can start a booking.',next:'Checked values go to the booking service.',stops:'Authentication can return 401. The input check can return 422 for invalid fields or 403 if authorize fails.'},
  {start:4,end:5,title:'Check space and price',summary:'The booking service asks whether the warehouse can supply the requested space and calculates a price.',why:'A reservation should only proceed when the requested capacity is available.',next:'If space is available, the service stores the reservation.',stops:'Unavailable space raises ValidationException. The database transaction rolls back and the controller returns JSON 422.'},
  {start:6,end:7,title:'Reserve and prepare payment',summary:'The service saves the booking and pending payment, may notify the provider, and requests online checkout when needed.',why:'The customer needs a stored reservation and a way to settle its amount.',next:'The controller returns the booking and any checkout link.',stops:'Checkout failure rolls back booking and payment writes. An earlier notification broadcast may already have occurred.'},
  {start:8,end:9,title:'Return the result',summary:'The controller sends the booking and any checkout link back to the customer.',why:'The caller needs the booking result and the next payment action, if applicable.',next:'The response passes through response-side checks.',stops:'No additional rejection is documented in these response steps.'}
];

function activeBranch(){return state.view==='flow'&&state.branch?flowById.get(state.flow)?.branches.find(b=>b.id===state.branch):null}
function activeLength(){const f=flowById.get(state.flow),b=activeBranch();return b?b.at+2:f?.steps.length||0}
function branchResult(flow,branch){return reviewedBranchResults[flow.id]?.[branch.id]||{title:branch.title,copy:branch.why+' The documented path stops here.',output:'The normal downstream steps are not executed on this path.'}}
function stepInfo(){const f=flowById.get(state.flow),b=activeBranch();if(!f)return null;if(b&&state.step===b.at+1)return {flow:f,branch:b,result:branchResult(f,b),terminal:true};return {flow:f,step:f.steps[state.step],terminal:false}}
function currentNodeId(){const b=activeBranch();return b&&state.step===b.at+1?'branch:'+b.id:'step:'+state.step}

const revisionBaseBuildGraph=buildGraph;
buildGraph=function(){
  if(state.view==='component'){
    const c=componentById.get(state.component);
    if(!c)return revisionBaseBuildGraph();
    const count=state.showAllMethods?c.methods.length:Math.min(10,c.methods.length);
    const nodes=[{id:c.id,title:componentLabel(c),description:componentDescriptions[c.name]||c.summary,kind:c.kind,ref:c.ref,x:36,y:78,w:352,h:124,source:c}];
    c.methods.slice(0,count).forEach((m,i)=>nodes.push({id:c.id+':'+m.name,title:m.name+'()',description:methodNarratives[c.name]?.[m.name]||'Indexed declaration; open for source evidence.',kind:'method',ref:{file:c.ref.file,line:m.line,symbol:m.name},x:448+(i%2)*362,y:72+Math.floor(i/2)*114,w:332,h:92,source:{component:c,method:m}}));
    return {nodes,edges:[],groups:[{title:'The component',x:24,y:24,w:376,h:220},{title:`Methods in this component · showing ${count} of ${c.methods.length}`,x:420,y:24,w:752,h:Math.max(300,80+Math.ceil(count/2)*114)}],width:1200,height:Math.max(386,126+Math.ceil(count/2)*114)};
  }
  if(state.view==='flow'){
    const g=revisionBaseBuildGraph(),b=activeBranch();
    if(!b)return g;
    g.nodes=g.nodes.filter(n=>n.id.startsWith('step:')&&Number(n.id.slice(5))<=b.at);
    g.edges=g.edges.filter(e=>e.id.startsWith('flow:')&&Number(e.id.slice(5))<b.at);
    const prior=g.nodes.at(-1),result=branchResult(flowById.get(state.flow),b);
    g.nodes.push({id:'branch:'+b.id,title:result.title,description:result.output,kind:'rule',ref:b.ref,x:prior.x,y:prior.y+134,w:330,h:104,source:{flow:flowById.get(state.flow),branch:b,result}});
    g.edges.push({id:'branch-edge',from:'step:'+b.at,to:'branch:'+b.id,label:'Stops here',confidence:'Verified',ref:b.ref,explanation:result.copy});
    return g;
  }
  if(state.view==='checks'){
    const id=state.checksFlow||'warehouse-booking';
    if(id==='inventory'){
      const g=revisionBaseBuildGraph();
      g.nodes.forEach((n,i)=>{n.title=['Shared API checks','Sign-in check','One-time-code limit','Response security headers','Optional request profiling'][i]||n.title;n.description=['Applies to API routes; exact framework priority is not reconstructed here.','Applies to protected routes, including warehouse booking.','Applies to selected authentication routes, not warehouse booking.','Adds response headers after the next handler returns.','Can add diagnostics when runtime configuration enables it.'][i]||n.description});
      return g;
    }
    const f=flowById.get(id)||flowById.get('warehouse-booking');
    const entries=f.steps.map((s,i)=>({s,i})).filter(({s})=>['entry','middleware','auth','validation'].includes(s.kind));
    const work=f.steps.find(s=>['process','rule','data'].includes(s.kind));
    if(work)entries.push({s:{...work,title:'Business handler',what:f.id==='warehouse-booking'?'Checks space and price, then saves a booking and pending payment if the request can proceed.':work.what,kind:'process'},i:f.steps.indexOf(work)});
    f.steps.map((s,i)=>({s,i})).filter(({s})=>s.kind==='response').forEach(x=>entries.push(x));
    const nodes=entries.map(({s,i},j)=>({id:'checkstep:'+i,title:s.title==='Business handler'?'Business handler':journeyCopy[f.id]?.steps[i]?.[0]||s.title,description:s.title==='Business handler'?s.what:journeyCopy[f.id]?.steps[i]?.[1]||s.what,kind:s.kind,ref:s.ref,source:{flow:f,step:s,index:i},x:38+(j%3)*384,y:60+Math.floor(j/3)*150,w:348,h:122}));
    const edges=nodes.slice(1).map((n,i)=>({id:'checkedge:'+i,from:nodes[i].id,to:n.id,label:n.source.step.kind==='response'?'response returns':'continues',confidence:'Verified',ref:n.ref,explanation:'This is the source-reviewed path for '+f.endpoint+'. Exact framework middleware priority was not measured at runtime.'}));
    return {nodes,edges,groups:[],width:1210,height:110+Math.ceil(nodes.length/3)*150};
  }
  return revisionBaseBuildGraph();
};

const revisionBaseBuildGraphLayout=buildGraphLayout;
buildGraphLayout=function(){
  const g=revisionBaseBuildGraphLayout();
  if(state.view==='domain'){
    g.groups=g.groups.filter(group=>g.nodes.some(n=>n.x>=group.x&&n.x<group.x+group.w));
    const visible=[...new Set(g.groups.map(x=>x.x))].sort((a,b)=>a-b);
    visible.forEach((old,col)=>{const next=20+col*392,delta=next-old;g.groups.filter(group=>group.x===old).forEach(group=>group.x=next);g.nodes.filter(n=>n.x>=old&&n.x<old+368).forEach(n=>n.x+=delta)});
    g.width=Math.max(410,visible.length*392+26);
    g.nodes.forEach(n=>{n.h=112;n.description=componentDescriptions[n.source.name]||n.description});
    g.groups.forEach(group=>{const count=g.nodes.filter(n=>n.x>=group.x&&n.x<group.x+group.w).length;group.h=Math.max(160,70+count*122)});
    g.height=Math.max(300,...g.groups.map(group=>group.y+group.h+20));
  }
  if(state.view==='background')g.nodes.forEach(n=>{n.description=componentDescriptions[n.source.name]||n.description;n.h=104});
  if(state.view==='component'){
    g.groups[1].title=`Methods in this component · ${g.nodes.length-1} of ${componentById.get(state.component).methods.length} shown · containment, not execution`;
    g.nodes[0].description=componentDescriptions[g.nodes[0].source.name]||g.nodes[0].description;
    g.nodes.slice(1).forEach(n=>{const m=n.source.method,c=n.source.component,calls=methodCalls(c,m),targets=[...new Set(calls.map(x=>componentLabel(componentByName.get(x.target)||{name:x.target})))];n.description=methodNarratives[c.name]?.[m.name]||reviewedMethodSteps(c,m)[0]?.step.why|| (targets.length?'Uses '+targets.slice(0,2).join(' and ')+(targets.length>2?' and others':'')+'.':'Indexed declaration; open for source evidence.')});
  }
  if(state.view==='flow'&&activeBranch()){
    const terminal=g.nodes.find(n=>n.id.startsWith('branch:'));if(terminal){terminal.title=terminal.source.result.title;terminal.description=terminal.source.result.output;terminal.kind='rule'}
  }
  if(state.view==='flow'){
    const short={
      'warehouse-booking':['Customer submits space, quantity and dates.','Shared API checks prepare and limit the request.','Protected route requires a signed-in customer.','Required booking fields are checked.','Checked values are passed to booking logic.','Capacity is checked before a price is accepted.','Booking is stored; provider may be notified.','Pending payment is stored; checkout may be requested.','Booking and checkout link are returned.','Security headers are added to the response.'],
      'warehouse-list':['Visitor asks for warehouses.','Shared API checks apply.','Search fields are checked.','Caller role determines visible records.','Matching warehouses are read.','Records are shaped for the API.','Response returns through checks.']
    };
    g.nodes.forEach(n=>{if(n.id.startsWith('step:'))n.description=short[state.flow]?.[Number(n.id.slice(5))]||n.description});
  }
  if(state.view==='background')g.edges.forEach(e=>{e.relationType=e.label==='registers'?'observer registration':e.label==='broadcasts'?'event broadcast':'dependency'});
  return g;
};

const revisionBaseRenderGraph=renderGraph;
renderGraph=function(options){revisionBaseRenderGraph(options);updateRevisionControls()};
const revisionBaseRenderHeader=renderHeader;
renderHeader=function(){revisionBaseRenderHeader();updateRevisionControls()};
function updateRevisionControls(){
  const methods=$('methodsToggle'),area=$('areaSelect'),checks=$('checksEndpointSelect'),badge=$('coverageBadge');
  if(!methods||!area||!checks||!badge)return;
  methods.hidden=state.view!=='component';
  if(state.view==='component'){const total=componentById.get(state.component)?.methods.length||0;methods.hidden=total<=10;methods.textContent=state.showAllMethods?'Show first 10 methods':`Show all ${total} methods`}
  area.hidden=(window.innerWidth||1440)>600||!['overview','domain'].includes(state.view);area.value=state.view==='domain'?state.area:'';
  checks.hidden=state.view!=='checks';checks.value=state.checksFlow||'warehouse-booking';
  const shown=state.graph?.nodes.length||0;
  const components=DATA.components.length,tables=DATA.tables.length,reviewed=DATA.flows.length;
  const copy={overview:`${shown} shown · ${components} components indexed · ${reviewed} journeys reviewed`,domain:`${shown} shown · ${DATA.components.filter(c=>c.domain===state.area).length} indexed in this area`,component:`${Math.max(0,shown-1)} methods shown · ${componentById.get(state.component)?.methods.length||0} indexed`,flow:`${shown} steps shown · ${reviewed} journeys reviewed`,data:`${shown} tables shown · ${tables} migration tables indexed`,background:`${shown} selected parts shown · inventory has ${components} components`,checks:state.checksFlow==='inventory'?'Middleware inventory · route applicability varies':`Checks selected for ${flowById.get(state.checksFlow||'warehouse-booking')?.endpoint||'warehouse booking'}`} ;
  badge.textContent=copy[state.view]||'';
}

// A panel that is in the layout cannot cover a graph node. Fit uses the measured graph rectangle.
keepTargetClear=function(){};
const revisionBaseRenderSystemStory=renderSystemStory;
renderSystemStory=function(){revisionBaseRenderSystemStory();requestAnimationFrame(()=>{if(state.guideMode==='system'&&state.storyIndex===0)fit()})};

function showActiveNode(){
  const n=state.graph?.nodes.find(x=>x.id===currentNodeId());if(!n)return;
  const rect=$('graphViewport').getBoundingClientRect(),margin=35;
  const left=n.x*state.scale+state.tx,top=n.y*state.scale+state.ty,right=left+n.w*state.scale,bottom=top+n.h*state.scale;
  if(left<margin)state.tx+=margin-left;else if(right>rect.width-margin)state.tx-=right-(rect.width-margin);
  if(top<margin)state.ty+=margin-top;else if(bottom>rect.height-margin)state.ty-=bottom-(rect.height-margin);
  applyViewport();
}

renderJourney=function(){
  const info=stepInfo();if(!info)return;
  const {flow:f,step,branch,terminal,result}=info,b=activeBranch(),total=activeLength(),copy=journeyCopy[f.id],next=!terminal&&state.step+1<total&&!(b&&state.step===b.at)?f.steps[state.step+1]:null;
  $('journeyCounter').textContent=`Step ${state.step+1} of ${total}`;
  $('journeyMode').textContent=terminal?'Terminal response':step.async==='scheduled'?'Scheduled work':step.async==='sync'?'Before the response':step.async;
  $('journeyGoal').textContent=copy?.goal||f.plain;
  $('journeyStepTitle').textContent=terminal?result.title:copy?.steps[state.step]?.[0]||step.title;
  $('journeyStepCopy').textContent=terminal?result.copy:copy?.steps[state.step]?.[1]||step.what;
  $('journeyComponent').textContent=terminal?result.technical||'Request stopped':'Handled by: '+(DATA.components.find(c=>c.ref.file===step.ref.file)?.name||step.ref.symbol||step.kind);
  const chapter=f.id==='warehouse-booking'?(terminal?bookingChapters.find(x=>b.at>=x.start&&b.at<=x.end):bookingChapters.find(x=>state.step>=x.start&&state.step<=x.end)):null;
  $('journeyChapter').textContent=chapter?`Chapter ${bookingChapters.indexOf(chapter)+1} of 5 · ${chapter.title}`:terminal?'Alternative outcome':f.endpoint;
  $('journeyChapterDetails').hidden=!chapter;
  $('journeyContext').textContent=terminal?result.output:`Uses ${step.input}. ${b&&state.step===b.at?'Next: '+branchResult(f,b).title+'.':next?'Next: '+(copy?.steps[state.step+1]?.[0]||next.title)+'.':'This completes the documented path.'}`;
  const question=branchQuestions[f.id]?.[state.step];$('journeyDecision').hidden=!question;$('journeyDecision').textContent=question?`Decision: ${question} ${b&&b.at===state.step?'Selected outcome: '+branchResult(f,b).title+'.':'Choose an outcome to follow a documented alternative.'}`:'';
  $('progressFill').style.width=((state.step+1)/total*100)+'%';
  $('previousButton').disabled=state.step===0;$('nextButton').disabled=state.step>=total-1;
  const select=$('branchSelect'),current=state.branch;clear(select);const success=node('option','','Success path',select);success.value='';f.branches.forEach(x=>{const o=node('option','',reviewedBranchResults[f.id]?.[x.id]?.title||x.title,select);o.value=x.id});select.value=current;
  const root=$('journeyTraceContent');clear(root);
  const line=(label,value)=>{const row=node('div','trace-row',null,root);node('strong','',label,row);node('span','',value,row)};
  line('Endpoint',f.endpoint);line('Code step',terminal?branch.title:step.title);
  line('Receives',terminal?'The selected failure from the previous step':step.input);
  line('Produces',terminal?result.output:step.output);
  line('Timing',terminal?'Stops before downstream steps':step.async==='scheduled'?'Scheduled command':'Before the response');
  line('Transaction',terminal&&f.id==='warehouse-booking'&&['capacity','gateway'].includes(branch.id)?'Database transaction rolled back':!terminal&&step.transaction?'Inside a database transaction':'No transaction recorded here');
  sourceLink(root,terminal?branch.ref:step.ref);
};

setStep=function(index,{center=false}={}){
  if(state.view!=='flow')return;state.step=Math.max(0,Math.min(activeLength()-1,index));state.selected=currentNodeId();
  renderJourney();updateEmphasis();if(center)showActiveNode();
};

play=function(){
  if(state.playing){pause();return}
  const stop=activeLength()-1;if(state.step>=stop)setStep(0,{center:true});
  state.playing=true;$('playButton').replaceChildren(icon('pause'));$('playButton').setAttribute('aria-label','Pause journey');
  const tick=()=>{if(!state.playing)return;state.timer=setTimeout(()=>{if(state.step>=stop){pause();return}setStep(state.step+1,{center:true});if(state.step>=stop){pause();return}tick()},Number($('speedSelect').value))};tick();
};

const revisionBaseUpdateEmphasis=updateEmphasis;
updateEmphasis=function(){revisionBaseUpdateEmphasis();if(state.view!=='flow')return;const id=currentNodeId();document.querySelectorAll('.graph-node').forEach(el=>el.classList.toggle('current',el.dataset.nodeId===id));};
const revisionBaseRenderEdges=renderEdges;
renderEdges=function(){revisionBaseRenderEdges();if(state.view==='background')document.querySelectorAll('.edge-path').forEach(el=>{const e=state.graph?.edges.find(x=>x.id===el.dataset.edge);el.classList.toggle('registration',e?.relationType==='observer registration')});if(state.view!=='flow')return;const edge=state.step===0?null:activeBranch()&&state.step===activeBranch().at+1?'branch-edge':'flow:'+(state.step-1);document.querySelectorAll('.edge-path').forEach(el=>{el.classList.toggle('active',el.dataset.edge===edge);el.classList.toggle('dimmed',!!edge&&el.dataset.edge!==edge)})};

const revisionBaseRenderHow=renderHow;
renderHow=function(root,type,item,component){
  if(type==='node'&&item.source?.chapter){const {flow,chapter}=item.source;textBlock(root,'Source-backed steps','This chapter groups documented steps for explanation. It does not add a new application layer.');flow.steps.slice(chapter.start,chapter.end+1).forEach((step,offset)=>{const row=node('div','technical-row',null,root);node('strong','',`${chapter.start+offset+1}. ${journeyCopy[flow.id]?.steps[chapter.start+offset]?.[0]||step.title}`,row);node('p','',journeyCopy[flow.id]?.steps[chapter.start+offset]?.[1]||step.what,row);sourceLink(row,step.ref)});return}
  if(type==='node'&&item.source?.branch){const b=item.source.branch,r=branchResult(item.source.flow,b);textBlock(root,'What stops the operation',r.copy);textBlock(root,'Response or result',r.output);sourceLink(root,b.ref);return}
  revisionBaseRenderHow(root,type,item,component);
};

const revisionBaseRenderOverview=renderOverview;
renderOverview=function(root,type,item,component){
  if(type==='node'&&item.source?.chapter){const c=item.source.chapter;textBlock(root,'What happens',c.summary);textBlock(root,'Why it matters',c.why);textBlock(root,'What happens next',c.next);textBlock(root,'What can stop it',c.stops);return}
  revisionBaseRenderOverview(root,type,item,component);
};
const revisionBaseRenderTechnical=renderTechnical;
renderTechnical=function(root,type,item,component){
  if(type==='node'&&item.source?.chapter){const {flow,chapter}=item.source;textBlock(root,'Endpoint',flow.endpoint);flow.steps.slice(chapter.start,chapter.end+1).forEach(step=>{const row=node('div','technical-row',null,root);node('code','',step.ref.symbol||step.title,row);sourceLink(row,step.ref)});return}
  revisionBaseRenderTechnical(root,type,item,component);
};

const revisionBaseRenderConnections=renderConnections;
renderConnections=function(root,type,item,c){
  if(!c)return revisionBaseRenderConnections(root,type,item,c);
  const makeGroups=(title,entries)=>{
    node('h3','',title,root);if(!entries.length){node('p','','No direct constructor-backed call was indexed here.',root);return}
    const groups=new Map();entries.forEach(({target,dep})=>{if(!groups.has(target.id))groups.set(target.id,{target,deps:[]});groups.get(target.id).deps.push(dep)});
    [...groups.values()].slice(0,20).forEach(({target,deps})=>{
      const detail=node('details','connection-group',null,root),summary=node('summary','',null,detail);
      node('span','',componentLabel(target),summary);node('small','',`${deps.length} indexed call${deps.length===1?'':'s'} · ${componentDescriptions[target.name]||indexedResponsibility(target)||'Source relationship'}`,summary);
      const body=node('div','connection-body',null,detail);
      const open=node('button','inline-link','Open component details',body);open.type='button';open.onclick=()=>openDetail({type:'component',item:target},null,{push:true});
      deps.forEach(dep=>{const row=node('div','technical-row',null,body);node('code','',`${dep.method}()`,row);evidence(row,dep.confidence);sourceLink(row,dep.ref)});
    });
  };
  makeGroups('Calls',c.dependencies.filter(d=>componentByName.has(d.target)).map(dep=>({target:componentByName.get(dep.target),dep})));
  makeGroups('Called by',DATA.components.flatMap(other=>(other.dependencies||[]).filter(dep=>dep.target===c.name).map(dep=>({target:other,dep}))));
  node('h3','','Related request journeys',root);linkedJourneys(c).forEach(f=>relatedButton(root,f.title,f.endpoint,()=>{closeDetail();enterRequestGuide(f.id)}));
};

const revisionBaseInstallEvents=installEvents;
installEvents=function(){
  revisionBaseInstallEvents();
  const area=$('areaSelect');DATA.domains.forEach(d=>{const o=node('option','',d.name,area);o.value=d.id});area.onchange=()=>setView(area.value?'domain':'overview',area.value||undefined);
  const checks=$('checksEndpointSelect');DATA.flows.filter(f=>!f.endpoint.startsWith('CLI ')).forEach(f=>{const o=node('option','',f.endpoint,checks);o.value=f.id});const all=node('option','','All request checks · inventory',checks);all.value='inventory';state.checksFlow='warehouse-booking';checks.value=state.checksFlow;
  checks.onchange=()=>{state.checksFlow=checks.value;renderGraph();updateRevisionControls()};
  $('methodsToggle').onclick=()=>{state.showAllMethods=!state.showAllMethods;renderGraph({fitView:false});updateRevisionControls()};
  $('branchSelect').onchange=()=>{pause();state.branch=$('branchSelect').value;const b=activeBranch();state.step=b?b.at+1:0;state.selected=null;renderGraph();setStep(state.step,{center:true})};
  $('journeyStepDetails').onclick=()=>{const info=stepInfo();if(!info)return;const item=info.terminal?{id:'branch:'+info.branch.id,title:info.result.title,kind:'rule',ref:info.branch.ref,source:{flow:info.flow,branch:info.branch,result:info.result}}:{id:'step:'+state.step,title:info.step.title,kind:info.step.kind,ref:info.step.ref,source:{flow:info.flow,step:info.step,index:state.step}};openDetail({type:'node',item},$('journeyStepDetails'))};
  $('journeyChapterDetails').onclick=()=>{const flow=flowById.get(state.flow),branch=activeBranch(),index=branch&&state.step===branch.at+1?branch.at:state.step,chapter=bookingChapters.find(x=>index>=x.start&&index<=x.end);if(!chapter)return;openDetail({type:'node',item:{id:'chapter:'+bookingChapters.indexOf(chapter),title:chapter.title,description:chapter.summary,kind:'chapter',ref:flow.steps[chapter.start].ref,source:{flow,chapter}}},$('journeyChapterDetails'))};
  window.addEventListener('resize',updateRevisionControls);
};
