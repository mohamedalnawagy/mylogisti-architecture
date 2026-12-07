// Guided explanations use the reviewed flow snapshot. They do not describe live traffic.
const systemChapters = [
  {title:'People bring work to the platform',copy:'Clients request logistics work. Service companies offer warehouse space, customs clearance, or transport. Administrators have their own access to selected catalog and reporting actions.',view:'overview',targets:['identity'],links:['Clients begin the work.','Companies respond in their service areas.']},
  {title:'Three ways to move work forward',copy:'A client can look for warehouse space, request customs clearance, or post a transport job. Each area manages its own requests, offers, and decisions.',view:'overview',targets:['warehousing','clearance','transportation'],links:['Warehouse work can become a booking.','Clearance requests can receive quotations.','Transport jobs can receive bids.']},
  {title:'Checks happen before the work',copy:'Shared request checks prepare and limit incoming traffic. Protected work also requires a signed-in user. A booking then checks the submitted details before it tries to reserve space.',view:'checks',targets:['check:0','check:1'],links:['A person who is not signed in cannot use a protected route.','Missing or invalid details can stop a booking before it is saved.']},
  {title:'A booking becomes a decision',copy:'The warehouse booking code checks whether the requested space is available and calculates a price. If the request can proceed, it saves the booking and a pending payment together.',view:'domain',id:'warehousing',targets:['WarehouseBookingService','WarehouseBookingController','WarehousePricingService','WarehouseBookingRepository'],links:['The customer supplies the requested space and dates.','Availability and pricing decide whether the booking can continue.','The reservation and amount due become stored records.']},
  {title:'The application keeps records',copy:'Warehouses, bookings, and payments are separate stored records. A booking keeps its chosen warehouse, quantity, dates, and calculated price; a payment keeps the amount due and its state.',view:'data',targets:['table:warehouses','table:warehouse_bookings','table:payments'],links:['The records are linked by fields in the stored data.','The map marks links inferred from field names; open a record to check actual constraints.']},
  {title:'Some work continues elsewhere',copy:'The code can broadcast certain updates immediately. Scheduled maintenance can expire old transport bids. Source code alone cannot show whether the scheduler, mail worker, or delivery service is running in production.',view:'background',targets:['UserNotificationService','NotificationCreated','ExpireTransportationBids','MailService'],links:['Some updates are broadcast during the current work.','Scheduled and mail work depends on runtime setup.']},
];
const chapterIcons=['users','warehouse','shield','warehouse','database','clock'];

const journeyCopy = {
  'warehouse-list':{goal:'A visitor wants to find a warehouse.',steps:[
    ['Ask for warehouses','A visitor sends a search request for warehouses. The route points to the warehouse request handler.'],
    ['Prepare the request','The shared API checks prepare the request and apply a rate limit. Too many requests can stop here.'],
    ['Check the search','The handler checks the supplied search fields. Invalid values return an error instead of a list.'],
    ['Choose the visible records','The handler chooses a public, company, or administrator query based on the caller. This keeps the public list to its allowed scope.'],
    ['Load a page of warehouses','The warehouse service asks its data access component for the matching page of records.'],
    ['Shape the answer','The response formatter presents each warehouse, and the handler adds the total count.'],
    ['Send the answer back','The response returns through the request checks. A response check adds security headers.'],
  ]},
  'warehouse-booking':{goal:'A customer wants to reserve warehouse space.',steps:[
    ['Ask to reserve space','The customer submits a booking request with the warehouse, space type, quantity, duration, and start date.'],
    ['Run shared checks','The API prepares and rate-limits the request before the booking code handles it.'],
    ['Identify the customer','The protected route requires a signed-in user. Without one, the request ends with 401.'],
    ['Check the booking details','A booking input check reviews the warehouse identifier and required fields. Invalid values stop before a booking is created.'],
    ['Pass checked values to the service','The handler puts the checked values into a booking data object and passes it to the booking service.'],
    ['Decide whether space is available','Inside a database transaction, the pricing service checks capacity and calculates the price. A failed check stops the booking.'],
    ['Save the reservation','The booking repository stores the reservation. The service may notify the warehouse provider if it finds a recipient.'],
    ['Prepare payment','The service creates a pending payment. Cash and bank transfer skip online checkout; other methods request an invoice from Moyasar.'],
    ['Return the booking','The handler returns the booking and a checkout URL when one was created.'],
    ['Finish the response','A response check adds security headers as the answer returns to the customer.'],
  ]},
  'bid-accept':{goal:'A customer wants to accept a transport company’s bid.',steps:[
    ['Choose a bid','The customer sends the bid identifier to the acceptance endpoint.'],
    ['Run shared checks','The API prepares and rate-limits the request.'],
    ['Identify the customer','The protected route requires a signed-in user.'],
    ['Check the choice','The handler requires an existing, pending bid on the customer’s own job. A missing bid, wrong owner, or inactive bid stops here.'],
    ['Calculate and request checkout','The bid service adds platform fees and VAT, stores payment information, and asks the payment provider for an invoice. An unsuccessful invoice can leave the checkout URL empty in this path.'],
    ['Move the job forward','The chosen bid is accepted, other pending bids are closed, the company is notified, and the job stage changes. This method has no enclosing transaction.'],
    ['Return the result','The handler sends the updated job and any checkout URL to the customer.'],
    ['Finish the response','A response check adds security headers before the answer leaves the API.'],
  ]},
  'moyasar-webhook':{goal:'A payment provider wants to report a payment result.',steps:[
    ['Receive the payment event','Moyasar sends an event to the webhook endpoint. A webhook rate limit applies.'],
    ['Run shared checks','The API group prepares and rate-limits this request.'],
    ['Hand the event to payment logic','The handler passes the event type and data to payment event processing. The reviewed handler does not check a signature.'],
    ['Find the related work','The service looks for payment identifiers in metadata, description, or a stored transaction ID. Without an identifier, it can ignore the event.'],
    ['Apply a matching update','The matched handler may change payment and booking, job, or movement state and send updates. An unmatched target is logged.'],
    ['Acknowledge the event','The endpoint returns a status with HTTP 200, including for ignored events.'],
    ['Finish the response','A response check adds security headers on the way out.'],
  ]},
  'expire-bids':{goal:'The system needs to expire old transport bids.',steps:[
    ['Start scheduled maintenance','The scheduler can invoke the transport bid expiry command hourly. Deployment decides whether it actually runs.'],
    ['Read the current time','The command reads the clock to compare it with bid expiry dates.'],
    ['Expire matching bids','Pending bids with a past valid_until date are changed to expired. If none match, zero rows change.'],
    ['Report what changed','The command writes the changed-row count to logs and console output.'],
  ]},
};

const branchQuestions = {
  'warehouse-list':{2:'Are the search values valid?'},
  'warehouse-booking':{2:'Is the customer signed in?',3:'Are the booking fields valid and allowed?',5:'Can the warehouse supply this space?',7:'Did online checkout succeed when required?'},
  'bid-accept':{3:'Does this customer own an existing pending bid?'},
  'moyasar-webhook':{3:'Does the event include a payment identifier?',4:'Can the event be matched to stored work?'},
  'expire-bids':{2:'Are any pending bids past their expiry date?'},
};

const glossary = {
  Request:'Information sent to the application to ask it to do something.',
  Endpoint:'The HTTP method and path that receive a request.',
  Middleware:'Checks or changes that run around a request handler.',
  Validation:'Checks whether submitted information meets the required rules.',
  Permission:'A rule that decides whether this caller may perform an action.',
  Database:'Stored records used by the application.',
  'Background job':'Work dispatched to run outside the current request, if a worker is running.',
  'External service':'Another system the application calls, such as a payment provider.',
};

state.guideMode='system';
state.storyIndex=0;
state.storyTargets=[];
let storyNavigating=false;

function storyTargetIds(chapter) {
  return chapter.targets.map(value => componentByName.get(value)?.id || value).filter(id => state.graph?.nodes.some(n => n.id===id));
}

function updateModeButtons() {
  [['exploreButton','system'],['journeyButton','request'],['freeButton','free']].forEach(([id,mode]) => {
    const button=$(id);
    button.classList.toggle('active',state.guideMode===mode);
    button.setAttribute('aria-pressed',String(state.guideMode===mode));
  });
  $('systemStory').hidden=state.guideMode!=='system';
  $('journeyDock').hidden=state.view!=='flow'||state.guideMode!=='request';
  $('journeySelect').value=state.flow||'';
}

function renderSystemStory() {
  if(state.guideMode!=='system')return;
  const chapter=systemChapters[state.storyIndex];
  $('storyCounter').textContent=`Chapter ${state.storyIndex+1} of ${systemChapters.length}`;
  $('storyIcon').replaceChildren(icon(chapterIcons[state.storyIndex]));
  $('storyTitle').textContent=chapter.title;
  $('storyCopy').textContent=chapter.copy;
  const progress=$('storyProgress');clear(progress);
  systemChapters.forEach((entry,index)=>{
    const step=node('button',index===state.storyIndex?'active':'',null,progress);
    step.type='button';step.title=entry.title;
    step.setAttribute('aria-label',`Chapter ${index+1}: ${entry.title}`);
    if(index===state.storyIndex)step.setAttribute('aria-current','step');
    step.onclick=()=>showSystemChapter(index);
  });
  const links=$('storyLinks');clear(links);
  chapter.links.forEach(line=>node('span','',line,links));
  $('storyPrevious').disabled=state.storyIndex===0;
  $('storyNext').replaceChildren(document.createTextNode(state.storyIndex===systemChapters.length-1?'Explore freely':'Next '),icon('arrow'));
  state.storyTargets=storyTargetIds(chapter);
  state.selected=null;
  updateEmphasis();
  updateModeButtons();
  requestAnimationFrame(()=>keepTargetClear(state.storyTargets[0],$('systemStory')));
}

function keepTargetClear(id,panel) {
  if(!id||panel.hidden||panel.classList.contains('collapsed'))return;
  const target=state.graph?.nodes.find(n=>n.id===id),viewport=$('graphViewport').getBoundingClientRect(),cover=panel.getBoundingClientRect();
  if(!target||cover.top<=viewport.top||cover.width<1)return;
  const left=viewport.left+state.tx+target.x*state.scale,right=left+target.w*state.scale;
  const top=viewport.top+state.ty+target.y*state.scale,bottom=top+target.h*state.scale;
  if(left<cover.right+8&&right>cover.left-8&&top<cover.bottom+8&&bottom>cover.top-8){
    state.ty+=cover.top-bottom-18;
    applyViewport();
  }
}

function showSystemChapter(index) {
  state.guideMode='system';
  state.storyIndex=Math.max(0,Math.min(systemChapters.length-1,index));
  const chapter=systemChapters[state.storyIndex];
  if(state.view!==chapter.view || (chapter.id||null)!==(state.area||null)) {
    storyNavigating=true;
    setView(chapter.view,chapter.id);
    storyNavigating=false;
  }
  renderSystemStory();
}

function enterRequestGuide(id) {
  const target=id||state.flow||'warehouse-booking';
  state.guideMode='request';
  state.storyTargets=[];
  if(state.view==='flow'&&state.flow===target){updateModeButtons();return}
  storyNavigating=true;
  setView('flow',target);
  storyNavigating=false;
  updateModeButtons();
}

function exitGuide() {
  state.guideMode='free';
  state.storyTargets=[];
  updateModeButtons();
  updateEmphasis();
}

function renderMapKey() {
  const root=$('legendContent');clear(root);
  const lines=state.view==='data' ? [
    ['inferred','Dashed links are inferred from matching *_id field names. They do not prove a foreign-key constraint or a request call.'],
    ['record','Open a record to inspect its migration fields and explicit constraints.'],
  ] : state.view==='flow' ? [
    ['verified','Solid arrows show the reviewed sequence for this journey. A selected failure path adds its own branch.'],
    ['record','The animation illustrates code order. It is not live traffic or measured time.'],
  ] : state.view==='background' ? [
    ['verified','Solid arrows show source-backed registration or broadcast calls.'],
    ['record','Scheduled commands and mail dispatch have different runtime timing.'],
  ] : [
    ['verified','Solid arrows show a source-backed call or relationship. Click an arrow for its exact meaning.'],
    ['inferred','Dashed arrows show an interpretation, such as FormRequest execution order.'],
  ];
  lines.forEach(([type,copy])=>{const row=node('div','key-row',null,root);node('i','key-swatch'+(type==='inferred'?' inferred':''),null,row);node('span','',copy,row)});
  $('legendTitle').textContent=state.view==='data'?'Data map key':state.view==='flow'?'Journey key':'Map key';
}

function renderViewInfo() {
  $('infoTitle').textContent=$('pageTitle').textContent;
  $('infoCopy').textContent=$('pageDescription').textContent;
  const root=$('glossaryContent');clear(root);
  node('strong','glossary-title','Useful terms',root);
  const dl=node('dl','',null,root);
  Object.entries(glossary).forEach(([term,meaning])=>{node('dt','',term,dl);node('dd','',meaning,dl)});
  renderMapKey();
}

const oldStoryRenderOverview=renderOverview;
renderOverview=function(root,type,item,component){
  if(type==='edge'&&state.view==='data'){
    textBlock(root,'Why these records are linked',item.explanation||'This link was inferred from a field name.');
    evidence(root,item.confidence);
    return;
  }
  if(type==='node'&&item.kind==='table'){
    textBlock(root,'What this record keeps',item.description||'This is a stored application record.');
    textBlock(root,'How it connects','Lines in the data map follow matching field names. Open Technical details to see the actual migration constraints before relying on a link.');
    evidence(root,'Verified');
    return;
  }
  oldStoryRenderOverview(root,type,item,component);
};

const oldStoryRenderHow=renderHow;
renderHow=function(root,type,item,component){
  if(type==='edge'&&state.view==='data'){
    textBlock(root,'The actual evidence',item.explanation||'The source table contains a matching field name.');
    sourceLink(root,item.ref);
    return;
  }
  oldStoryRenderHow(root,type,item,component);
};

const oldRenderHeader=renderHeader;
renderHeader=function(){
  oldRenderHeader();
  $('entryActions').hidden=false;
  $('overviewShortcuts').hidden=true;
  updateModeButtons();
  renderViewInfo();
};

renderBreadcrumbs=function(){
  const root=$('breadcrumbs');clear(root);
  const add=(label,action)=>{const b=node('button','',label,root);b.type='button';b.onclick=action};
  if(state.view==='overview'){node('span','','System map',root);return}
  if(state.view==='flow'){add('Request journeys',()=>showFlyout('journeys'));return}
  add('Overview',()=>setView('overview'));
  if(state.view==='component'&&state.area){root.append(icon('chevron'));add(domainById.get(state.area).name,()=>setView('domain',state.area))}
};

const oldSetView=setView;
setView=function(view,id,options){
  if(!storyNavigating){state.guideMode=view==='flow'?'request':'free';state.storyTargets=[]}
  oldSetView(view,id,options);
  updateModeButtons();
};

const oldUpdateEmphasis=updateEmphasis;
updateEmphasis=function(){
  oldUpdateEmphasis();
  const guided=state.guideMode==='system'&&state.storyTargets.length>0;
  document.querySelectorAll('.graph-node').forEach(button=>{
    const isTarget=guided&&state.storyTargets.includes(button.dataset.nodeId);
    button.classList.toggle('story-focus',isTarget);
    button.classList.toggle('story-muted',guided&&!isTarget);
  });
};

const oldRenderEdges=renderEdges;
renderEdges=function(){
  oldRenderEdges();
  if(state.guideMode!=='system'||!state.storyTargets.length)return;
  const targets=new Set(state.storyTargets);
  document.querySelectorAll('.edge-path').forEach(path=>{
    const edge=state.graph?.edges.find(e=>e.id===path.dataset.edge);
    path.classList.toggle('story-active',!!edge&&targets.has(edge.from)&&targets.has(edge.to));
    path.classList.toggle('story-muted',!!edge&&!(targets.has(edge.from)&&targets.has(edge.to)));
  });
};

const oldRenderJourney=renderJourney;
renderJourney=function(){
  oldRenderJourney();
  const flow=flowById.get(state.flow);if(!flow)return;
  const step=flow.steps[state.step],copy=journeyCopy[flow.id],narrative=copy?.steps[state.step];
  $('journeyGoal').textContent=copy?.goal||flow.plain;
  if(narrative){$('journeyStepTitle').textContent=narrative[0];$('journeyStepCopy').textContent=narrative[1]}
  const component=DATA.components.find(item=>item.ref.file===step.ref.file);
  const part=component?componentLabel(component):step.kind==='entry'?'Route entry':step.kind==='middleware'?'Shared request checks':step.kind==='auth'?'Identity check':typeNames[step.kind]||humanize(step.kind);
  $('journeyComponent').textContent='Handled by: '+part;
  $('journeyMode').textContent=step.async==='scheduled'?'Scheduled command':step.async==='sync'?'Before the response':'Execution mode: '+step.async;
  const next=flow.steps[state.step+1];
  $('journeyContext').textContent=`Uses: ${step.input}. Produces: ${step.output}. ${next?'Next: '+(copy?.steps[state.step+1]?.[0]||next.title)+'.':'This is the end of the documented path.'}`;
  const decision=$('journeyDecision'),at=flow.branches.filter(b=>b.at===state.step),chosen=at.find(b=>b.id===state.branch),question=branchQuestions[flow.id]?.[state.step];
  decision.hidden=!question;
  if(question)decision.textContent=`Decision: ${question} ${chosen?'Chosen outcome: '+chosen.title+'. '+chosen.why:'On this path, the request continues. Choose a failure path below to see a documented alternative.'}`;
};

const oldSetStep=setStep;
setStep=function(index,options){
  oldSetStep(index,options);
  requestAnimationFrame(()=>keepTargetClear('step:'+state.step,$('journeyDock')));
};

const oldInstallEvents=installEvents;
installEvents=function(){
  oldInstallEvents();
  $('exploreButton').onclick=()=>showSystemChapter(0);
  $('journeyButton').onclick=()=>enterRequestGuide();
  $('freeButton').onclick=exitGuide;
  $('storyPrevious').onclick=()=>showSystemChapter(state.storyIndex-1);
  $('storyNext').onclick=()=>state.storyIndex===systemChapters.length-1?exitGuide():showSystemChapter(state.storyIndex+1);
  $('storyExit').onclick=exitGuide;
  $('exitJourney').onclick=exitGuide;
  [['storyCollapse','systemStory'],['journeyCollapse','journeyDock']].forEach(([buttonId,panelId])=>{
    $(buttonId).onclick=()=>{
      const collapsed=$(panelId).classList.toggle('collapsed');
      $(buttonId).textContent=collapsed?'Expand':'Collapse';
      $(buttonId).setAttribute('aria-expanded',String(!collapsed));
      if(!collapsed)requestAnimationFrame(()=>keepTargetClear(panelId==='systemStory'?state.storyTargets[0]:'step:'+state.step,$(panelId)));
    };
  });
  $('journeySelect').onchange=()=>{if($('journeySelect').value)enterRequestGuide($('journeySelect').value)};
  const choose=node('option','','Choose a journey',$('journeySelect'));choose.value='';
  DATA.flows.forEach(flow=>{const option=node('option','',flow.title,$('journeySelect'));option.value=flow.id});
  $('journeySelect').value='';
  const toggle=(panel,button)=>{const next=$(panel).hidden;$(panel).hidden=!next;$(button).setAttribute('aria-expanded',String(next));if(next){const other=panel==='infoPanel'?'graphLegend':'infoPanel',otherButton=panel==='infoPanel'?'keyButton':'helpButton';$(other).hidden=true;$(otherButton).setAttribute('aria-expanded','false')}};
  $('helpButton').onclick=()=>toggle('infoPanel','helpButton');$('keyButton').onclick=()=>toggle('graphLegend','keyButton');
  $('closeInfo').onclick=()=>toggle('infoPanel','helpButton');$('closeKey').onclick=()=>toggle('graphLegend','keyButton');
  document.addEventListener('keydown',e=>{if(e.key==='Escape'){if(!$('infoPanel').hidden)toggle('infoPanel','helpButton');if(!$('graphLegend').hidden)toggle('graphLegend','keyButton')}});
};

const oldInit=init;
init=function(){oldInit();renderSystemStory()};
