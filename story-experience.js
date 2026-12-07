// Editorial layer for the five reviewed paths. Every chapter points to existing flow steps.
// The technical inventory remains separate: an indexed route is not a reviewed story.
const storyCatalog = {
  'warehouse-list': {
    actor:'Visitor', goal:'Find warehouse options', why:'The caller needs a list of warehouses they are allowed to see.',
    precondition:'No sign-in is required for the public listing.', trigger:'Open the warehouse list or submit search filters.',
    outcome:'A page of warehouse records and a total count are returned.', changes:'This path reads warehouse records; it does not save a booking.',
    components:['WarehouseController','WarehouseService','WarehouseRepository','WarehouseResource'],
    chapters:[
      {start:0,end:0,title:'Ask for warehouses',kind:'action',summary:'A visitor requests a warehouse list, optionally with search filters.',part:'WarehouseController',needs:'Search filters',decision:'The request reaches the warehouse list route.',next:'The API prepares and checks it.'},
      {start:1,end:2,title:'Check the search',kind:'check',summary:'The API applies shared request checks. The handler validates the search fields before reading records.',part:'WarehouseController',needs:'The supplied query fields',decision:'Are the search values valid?',next:'Valid search values can be used to choose the visible records.'},
      {start:3,end:4,title:'Read the right records',kind:'data',summary:'The handler chooses a public, company, or administrator query, then retrieves a page of matching warehouses.',part:'WarehouseService',needs:'Caller identity, filters, page size',decision:'Which warehouse records may this caller see?',next:'The results are formatted for the caller.'},
      {start:5,end:6,title:'Return the list',kind:'outcome',summary:'The API formats each warehouse and returns the page with its total count. Response checks add security headers.',part:'WarehouseResource',needs:'The selected warehouse records',decision:'The documented read is complete.',next:'The visitor can inspect the returned options.'}
    ]
  },
  'warehouse-booking': {
    actor:'Signed-in client', goal:'Reserve warehouse space', why:'The client needs a recorded reservation and, when applicable, a checkout link.',
    precondition:'The caller is signed in and supplies a warehouse, space type, quantity, duration, and start date.', trigger:'Submit the warehouse booking form.',
    outcome:'The API returns the booking and any checkout URL. The saved payment starts as pending.',
    changes:'Inside one database transaction, the service creates a warehouse booking and pending payment. A provider notification can be sent before the transaction finishes.',
    components:['WarehouseBookingController','StoreWarehouseBookingRequest','WarehouseBookingService','WarehousePricingService','WarehouseBookingRepository','BookingCheckoutService','Payment'],
    related:[{id:'moyasar-webhook',label:'A later payment event is a separate request.'}],
    chapters:[
      {start:0,end:0,title:'Submit the request',kind:'action',summary:'The client sends the warehouse, requested space, quantity, and dates.',part:'WarehouseBookingController',needs:'Booking fields',decision:'The request reaches the booking route.',next:'The API checks the caller and fields.'},
      {start:1,end:3,title:'Check the caller and details',kind:'check',summary:'Shared API checks run. The protected route requires a signed-in user, and the booking request checks required fields.',part:'StoreWarehouseBookingRequest',needs:'Caller identity and submitted fields',decision:'Is the caller signed in, and are the details allowed?',next:'Checked values go to booking logic.'},
      {start:4,end:5,title:'Check space and calculate price',kind:'decision',summary:'The service loads the warehouse. Its pricing collaborator checks the requested capacity and calculates the price.',part:'WarehouseBookingService',needs:'Warehouse, space type, quantity, duration, start date',decision:'Can this warehouse supply the requested space?',next:'Available space allows the reservation to be saved.'},
      {start:6,end:7,title:'Save and prepare payment',kind:'change',summary:'The service stores the booking and a pending payment. It may notify the provider and requests online checkout when needed.',part:'WarehouseBookingService',needs:'Checked booking data and calculated amount',decision:'Does the chosen payment method need online checkout, and does checkout succeed?',next:'The handler can return the booking and any checkout link.'},
      {start:8,end:9,title:'Return the booking',kind:'outcome',summary:'The controller returns the booking and checkout URL, if one was created. Response checks add security headers.',part:'WarehouseBookingController',needs:'Saved booking and optional checkout URL',decision:'The documented request completes.',next:'A later payment webhook may update payment state through its own endpoint.'}
    ]
  },
  'bid-accept': {
    actor:'Transport job client', goal:'Accept a transport bid', why:'The client chooses a company offer and moves the job toward payment.',
    precondition:'The caller is signed in and owns the job; the selected bid exists and is pending.', trigger:'Accept a bid by its public identifier.',
    outcome:'The API returns the updated job and a checkout URL when an invoice URL exists.',
    changes:'The service upserts a payment, accepts the selected bid, closes other pending bids, and updates the job stage. This method has no enclosing database transaction.',
    components:['TransportationBidController','TransportationBidService','TransportationBid','TransportationJob','MoyasarService'],
    related:[{id:'moyasar-webhook',label:'A later payment event enters through a separate webhook.'}],
    chapters:[
      {start:0,end:0,title:'Choose a bid',kind:'action',summary:'The client sends the identifier of the bid they want to accept.',part:'TransportationBidController',needs:'Bid identifier',decision:'The acceptance route receives the request.',next:'The API checks the caller.'},
      {start:1,end:3,title:'Check the choice',kind:'decision',summary:'The route identifies the caller. The controller requires an existing pending bid on that client’s job.',part:'TransportationBidController',needs:'Caller, bid, linked job',decision:'Does this client own an existing pending bid?',next:'An eligible bid can move to payment preparation.'},
      {start:4,end:4,title:'Calculate and request checkout',kind:'external',summary:'The service adds platform fees and VAT, upserts payment information, and requests a Moyasar invoice.',part:'TransportationBidService',needs:'Quoted price and configured fee percentages',decision:'Did the invoice provide a checkout URL?',next:'The acceptance method continues; the URL can remain empty.'},
      {start:5,end:5,title:'Move the job forward',kind:'change',summary:'The chosen bid is accepted, other pending bids close, the company may be notified, and the job stage changes.',part:'TransportationBidService',needs:'Chosen bid, job, payment',decision:'The service applies the accepted-bid changes.',next:'The controller returns the result.'},
      {start:6,end:7,title:'Return the result',kind:'outcome',summary:'The caller receives the updated job and any checkout URL. Response checks add security headers.',part:'TransportationBidController',needs:'Updated job and optional checkout URL',decision:'The documented request completes.',next:'A later payment event is handled by a different endpoint.'}
    ]
  },
  'moyasar-webhook': {
    actor:'Moyasar payment provider', goal:'Report a payment event', why:'The application needs to connect an incoming payment result to related work.',
    precondition:'Moyasar sends an event payload to the documented webhook route.', trigger:'POST a payment event to the webhook endpoint.',
    outcome:'The endpoint returns an HTTP 200 acknowledgement with the service status, including ignored events.',
    changes:'When a target is matched, its handler may update payment and related business state. An unmatched or unidentified event can leave records unchanged.',
    components:['WebhookController','MoyasarWebhookService','Payment'],
    chapters:[
      {start:0,end:1,title:'Receive the event',kind:'action',summary:'Moyasar calls a separate webhook endpoint. The API applies request checks and rate limits.',part:'WebhookController',needs:'Event type and data',decision:'The webhook request reaches its handler.',next:'The event is passed to payment processing.'},
      {start:2,end:3,title:'Identify the payment',kind:'decision',summary:'The service searches event metadata, description, or transaction ID for the related payment.',part:'MoyasarWebhookService',needs:'Event type, identifiers, transaction data',decision:'Does the event identify related work?',next:'A matching handler can apply the event.'},
      {start:4,end:4,title:'Apply a matching update',kind:'change',summary:'A handler for the matched entity may change payment and booking, job, or movement state and send updates.',part:'MoyasarWebhookService',needs:'Matched payment and event status',decision:'Can the target be matched?',next:'The controller acknowledges the result.'},
      {start:5,end:6,title:'Acknowledge the event',kind:'outcome',summary:'The endpoint returns the service status with HTTP 200; response checks add security headers.',part:'WebhookController',needs:'Service status',decision:'The documented webhook request ends.',next:'This is a separate request from creating a booking or accepting a bid.'}
    ]
  },
  'expire-bids': {
    actor:'Application scheduler', goal:'Expire old transport bids', why:'Pending offers past their validity date should no longer remain pending.',
    precondition:'The scheduler is configured to invoke the command hourly; source code does not prove it runs in production.', trigger:'Run the transportation-bids:expire command.',
    outcome:'The command reports how many matching bids changed.',
    changes:'Only pending bids with a non-null valid_until before the current time change to expired. Other bid statuses remain as they were.',
    components:['ExpireTransportationBids','TransportationBid'],
    chapters:[
      {start:0,end:0,title:'Start maintenance',kind:'action',summary:'The scheduler can invoke the bid expiry command each hour.',part:'ExpireTransportationBids',needs:'Scheduler invocation',decision:'The command begins if the deployed scheduler runs.',next:'It compares bids with the current time.'},
      {start:1,end:1,title:'Read the current time',kind:'check',summary:'The command takes the current time as the cutoff for expired offers.',part:'ExpireTransportationBids',needs:'Current time',decision:'Which validity dates are earlier than now?',next:'Matching pending bids are updated.'},
      {start:2,end:2,title:'Expire matching bids',kind:'change',summary:'Pending bids with a past valid_until date change to expired. Other statuses are left alone.',part:'ExpireTransportationBids',needs:'Bid status and valid_until',decision:'Are any pending bids past their expiry date?',next:'The command reports the changed row count.'},
      {start:3,end:3,title:'Report the count',kind:'outcome',summary:'The command logs and prints the number of bids changed.',part:'ExpireTransportationBids',needs:'Changed row count',decision:'The command completes.',next:'There is no HTTP response because this is a CLI command.'}
    ]
  }
};

const storyFor=id=>storyCatalog[id];
const storyEdgeLabels={
  'warehouse-list':['checks search','reads records','returns list'],
  'warehouse-booking':['checks identity and fields','checks capacity','saves and prepares payment','returns booking'],
  'bid-accept':['checks ownership and status','requests invoice','updates bid and job','returns result'],
  'moyasar-webhook':['finds payment','applies event','acknowledges'],
  'expire-bids':['reads time','updates matching bids','reports count']
};
const storyChanges={
  'warehouse-booking':{3:{before:'No reservation or payment has been committed for this request.',action:'The service creates a WarehouseBooking and a pending Payment inside DB::transaction.',after:'Both database records commit if the transaction finishes. A checkout failure rolls the writes back; an earlier notification broadcast may already have happened.'}},
  'bid-accept':{2:{before:'The chosen bid is still pending.',action:'The service upserts payment information and asks Moyasar for an invoice.',after:'An invoice URL may be stored, or checkout_url may remain empty. This method has no enclosing transaction.'},3:{before:'The chosen bid is pending and the job has not yet been advanced by this operation.',action:'The service accepts the bid, closes other pending bids, and updates the job stage.',after:'The chosen bid and job have their new stored states. The code has no enclosing transaction for this method.'}},
  'moyasar-webhook':{2:{before:'The matched business record has its prior payment or work state.',action:'The entity-specific handler may apply the incoming event.',after:'The resulting state depends on the matched target and event. The generic path does not establish one universal transition.'}},
  'expire-bids':{2:{before:'Matching bids are pending and their valid_until date is in the past.',action:'The command updates their status to expired.',after:'Only matching bids are expired; accepted, rejected, cancelled, and closed bids keep their status.'}}
};
function storyChapter(id,step){const chapters=storyFor(id)?.chapters||[];return chapters.find(c=>step>=c.start&&step<=c.end)||chapters.at(-1)}
function storyChapterIndex(id,step){return Math.max(0,(storyFor(id)?.chapters||[]).indexOf(storyChapter(id,step)))}
function storyComponentFor(name){return componentByName.get(name)||null}
function storyFlowsForComponent(c){return DATA.flows.filter(f=>storyFor(f.id)?.components.includes(c.name)||f.steps.some(s=>s.ref.file===c.ref.file))}
function storyStepComponent(flow,step){return DATA.components.find(c=>c.ref.file===step?.ref.file&&c.methods.some((m,i)=>m.line<=step.ref.line&&(!c.methods[i+1]||c.methods[i+1].line>step.ref.line)))||DATA.components.find(c=>c.ref.file===step?.ref.file)}
function storyMethodFor(c,step){if(!c||!step||step.ref.file!==c.ref.file)return null;return c.methods.filter(m=>m.line<=step.ref.line).at(-1)||null}

let storyLibraryReturn=null;
function openStoryLibrary(trigger){const dialog=$('storyLibrary');storyLibraryReturn=trigger||document.activeElement;renderStoryLibrary();if(!dialog.open)dialog.showModal();$('storySearch').focus({preventScroll:true})}
function closeStoryLibrary(){const dialog=$('storyLibrary');if(dialog.open)dialog.close();storyLibraryReturn?.focus?.({preventScroll:true});storyLibraryReturn=null}
function renderStoryLibrary(){const root=$('storyResults');clear(root);const q=$('storySearch').value.trim().toLowerCase(),actor=$('storyActor').value;
  const rows=DATA.flows.filter(f=>{const s=storyFor(f.id);return s&&(actor==='all'||actor===s.actor)&&(!q||[f.title,s.actor,s.goal,s.why,domainById.get(f.domain)?.name,f.endpoint].join(' ').toLowerCase().includes(q))});
  $('storyCount').textContent=`${rows.length} of ${DATA.flows.length} source-reviewed stories`;
  if(!rows.length){node('p','library-empty','No stories match. Try another action or actor.',root);return}
  const groups=new Map();rows.forEach(f=>{const name=domainById.get(f.domain)?.name||'Shared work';if(!groups.has(name))groups.set(name,[]);groups.get(name).push(f)});
  groups.forEach((flows,area)=>{const section=node('section','library-group',null,root);node('h3','',area,section);
    flows.forEach(f=>{const s=storyFor(f.id),card=node('article','story-card',null,section),top=node('div','story-card-top',null,card);node('span','story-actor',s.actor,top);node('span','story-coverage','Reviewed path',top);node('h4','',f.title,card);node('p','',s.goal+'. '+s.why,card);
      const actions=node('div','story-card-actions',null,card),start=node('button','button primary','Follow this story',actions);start.type='button';start.onclick=()=>{closeStoryLibrary();enterRequestGuide(f.id)};
      const details=node('details','story-card-details',null,card);node('summary','','Story scope and evidence',details);const body=node('div','story-card-body',null,details);
      [['Starts when',s.trigger],['Before it starts',s.precondition],['Success',s.outcome],['Stored changes',s.changes],['Other outcomes',f.branches.map(b=>branchResult(f,b).title).join('; ')||'No alternative path was reviewed.']].forEach(([label,value])=>{const row=node('div','story-fact',null,body);node('strong','',label,row);node('span','',value,row)});
      const refs=node('div','story-source',null,body);node('strong','','Source evidence',refs);sourceLink(refs,f.steps[0].ref);if(f.steps.length>1)sourceLink(refs,f.steps[Math.floor(f.steps.length/2)].ref);
      (s.related||[]).forEach(link=>{const related=flowById.get(link.id);if(!related)return;const row=node('div','story-related',null,body);node('strong','','Related, separate entry point',row);const button=node('button','inline-link',related.title+' — '+link.label,row);button.type='button';button.onclick=()=>{closeStoryLibrary();enterRequestGuide(related.id)}});
    });
  });
}

state.storyLevel='business';
const storyBaseSetView=setView;
setView=function(view,id,options){if(view==='flow'&&(state.view!=='flow'||state.flow!==id))state.storyLevel='business';storyBaseSetView(view,id,options)};
const storyBaseEnterRequestGuide=enterRequestGuide;
enterRequestGuide=function(id){state.storyLevel='business';storyBaseEnterRequestGuide(id);if(state.view==='flow'){renderGraph();renderJourney()}};

const storyBaseBuildGraphLayout=buildGraphLayout;
buildGraphLayout=function(){
  if(state.view!=='flow'||state.storyLevel!=='business')return storyBaseBuildGraphLayout();
  const f=flowById.get(state.flow),s=storyFor(f.id),branch=activeBranch(),last=branch?storyChapterIndex(f.id,branch.at):s.chapters.length-1,chapters=s.chapters.slice(0,last+1);
  const nodes=chapters.map((c,i)=>({id:'chapter:'+i,title:c.title,description:c.summary,kind:c.kind,icon:{action:'users',check:'shield',decision:'shield',data:'database',change:'database',external:'payment',outcome:'route'}[c.kind],ref:f.steps[c.start].ref,x:54,y:32+i*150,w:410,h:112,ordinal:String(i+1).padStart(2,'0'),source:{flow:f,chapter:c}}));
  const edges=nodes.slice(1).map((n,i)=>({id:'story-edge:'+i,from:nodes[i].id,to:n.id,label:storyEdgeLabels[f.id]?.[i]||'continues',confidence:'Verified',ref:f.steps[n.source.chapter.start].ref,explanation:s.chapters[i].next}));
  const mobile=window.innerWidth<600;
  if(branch){const result=branchResult(f,branch),current=nodes.at(-1);nodes.push({id:'branch:'+branch.id,title:result.title,description:result.output,kind:'rejection',icon:'shield',ref:branch.ref,x:mobile?54:568,y:mobile?current.y+150:current.y,w:mobile?410:350,h:112,source:{flow:f,branch,result}});edges.push({id:'story-branch',from:current.id,to:'branch:'+branch.id,label:'stops here',confidence:'Verified',ref:branch.ref,explanation:result.copy})}
  return {nodes,edges,groups:[],width:branch&&!mobile?970:520,height:Math.max(200,36+(chapters.length+(branch&&mobile?1:0))*150)};
};

const storyBaseCurrentNodeId=currentNodeId;
currentNodeId=function(){if(state.view!=='flow'||state.storyLevel!=='business')return storyBaseCurrentNodeId();const b=activeBranch();return b&&state.step===b.at+1?'branch:'+b.id:'chapter:'+storyChapterIndex(state.flow,state.step)};
const storyBaseUpdateEmphasis=updateEmphasis;
updateEmphasis=function(){storyBaseUpdateEmphasis();if(state.view!=='flow'||state.storyLevel!=='business')return;const id=currentNodeId(),current=storyChapterIndex(state.flow,activeBranch()&&state.step===activeBranch().at+1?activeBranch().at:state.step);document.querySelectorAll('.graph-node').forEach(el=>{const i=Number(el.dataset.nodeId.split(':')[1]);el.classList.toggle('current',el.dataset.nodeId===id);el.classList.toggle('story-complete',el.dataset.nodeId.startsWith('chapter:')&&i<current);el.classList.toggle('story-upcoming',el.dataset.nodeId.startsWith('chapter:')&&i>current);el.classList.toggle('story-terminal',el.dataset.nodeId.startsWith('branch:'))})};
const storyBaseRenderEdges=renderEdges;
renderEdges=function(){storyBaseRenderEdges();if(state.view!=='flow'||state.storyLevel!=='business')return;const b=activeBranch(),terminal=b&&state.step===b.at+1,current=storyChapterIndex(state.flow,terminal?b.at:state.step),active=terminal?'story-branch':current>0?'story-edge:'+(current-1):null;document.querySelectorAll('.edge-path').forEach(el=>{el.classList.toggle('active',el.dataset.edge===active);el.classList.toggle('dimmed',!!active&&el.dataset.edge!==active)})};
const storyBaseRenderGraph=renderGraph;
renderGraph=function(options){storyBaseRenderGraph(options);if(state.view==='flow'&&state.storyLevel==='business')$('coverageBadge').textContent=`${state.graph.nodes.filter(n=>n.id.startsWith('chapter:')).length} chapters shown · ${flowById.get(state.flow).steps.length} source steps · ${DATA.flows.length} reviewed journeys`};

function renderChapterProgress(){const f=flowById.get(state.flow),s=storyFor(f?.id);if(!s)return;const root=$('chapterProgress');clear(root);const b=activeBranch(),at=b&&state.step===b.at+1?b.at:state.step,current=storyChapterIndex(f.id,at);s.chapters.forEach((c,i)=>{const button=node('button','chapter-pill'+(i===current?' active':'')+(i<current?' complete':'')+(b&&i>storyChapterIndex(f.id,b.at)?' skipped':''),null,root);button.type='button';button.disabled=!!b&&i>storyChapterIndex(f.id,b.at);button.setAttribute('aria-current',i===current?'step':'false');node('span','chapter-number',String(i+1),button);node('span','',c.title,button);button.onclick=()=>{pause();setStep(c.start,{center:true})}})}
function renderStoryLevel(){const business=state.storyLevel==='business';$('businessLevel').setAttribute('aria-pressed',String(business));$('technicalLevel').setAttribute('aria-pressed',String(!business));$('journeyDock').classList.toggle('business-story',business);$('journeyDock').classList.toggle('technical-story',!business)}
const storyBaseRenderJourney=renderJourney;
renderJourney=function(){storyBaseRenderJourney();if(state.view!=='flow')return;const f=flowById.get(state.flow),s=storyFor(f.id),b=activeBranch(),terminal=b&&state.step===b.at+1,at=terminal?b.at:state.step,c=storyChapter(f.id,at),index=storyChapterIndex(f.id,at);renderStoryLevel();renderChapterProgress();
  if(state.storyLevel==='business'){
    const result=terminal?branchResult(f,b):null;
    $('journeyCounter').textContent=`Chapter ${index+1} of ${s.chapters.length}`;
    $('journeyGoal').textContent=`${s.actor} · ${s.goal}`;
    $('journeyMode').textContent=terminal?'Stopped here':f.endpoint.startsWith('CLI ')?'Scheduled command':'Documented request';
    $('journeyChapter').textContent=terminal?`Alternative outcome at ${c.title}`:`${s.actor} · ${c.part}`;
    $('journeyStepTitle').textContent=terminal?result.title:c.title;
    $('journeyStepCopy').textContent=terminal?result.copy:c.summary;
    $('journeyContext').textContent=terminal?result.output:`Next: ${c.next}`;
    $('journeyDecision').hidden=terminal||!f.branches.some(x=>x.at>=c.start&&x.at<=c.end);
    if(!$('journeyDecision').hidden)$('journeyDecision').textContent=c.decision;
    $('journeyChapterDetails').hidden=false;$('journeyChapterDetails').textContent='Read this chapter';
    $('journeyStepDetails').textContent='Open component';
    $('previousButton').disabled=state.step===0;
    $('nextButton').disabled=terminal||index===s.chapters.length-1&&(!b||b.at<=c.end);
    $('progressFill').style.width=((index+1)/s.chapters.length*100)+'%';
  }else{$('journeyStepDetails').textContent='Open source step';$('journeyChapterDetails').hidden=false;$('journeyChapterDetails').textContent='Read business chapter'}
};
const storyBaseSetStep=setStep;
setStep=function(index,options={}){storyBaseSetStep(index,options);if(state.view==='flow'&&state.storyLevel==='business'){updateEmphasis();if(options.center)showActiveNode()}};
const storyBasePlay=play;
play=function(){if(state.view!=='flow'||state.storyLevel!=='business')return storyBasePlay();if(state.playing){pause();return}const f=flowById.get(state.flow),s=storyFor(f.id),b=activeBranch(),last=b?storyChapterIndex(f.id,b.at):s.chapters.length-1,at=b&&state.step===b.at+1?last:storyChapterIndex(f.id,state.step);if(at>=last&&(!b||state.step===b.at+1))setStep(0,{center:true});state.playing=true;$('playButton').replaceChildren(icon('pause'));$('playButton').setAttribute('aria-label','Pause journey');const tick=()=>{if(!state.playing)return;state.timer=setTimeout(()=>{const now=storyChapterIndex(f.id,state.step);if(b&&now===last){setStep(b.at+1,{center:true});pause();return}if(now>=last){pause();return}setStep(s.chapters[now+1].start,{center:true});tick()},Number($('speedSelect').value))};tick()};

const storyBaseRenderOverview=renderOverview;
renderOverview=function(root,type,item,c){
  if(type==='node'&&item.source?.chapter){const ch=item.source.chapter;const intro=node('div','explain-lead',null,root);node('p','',ch.summary,intro);textBlock(root,'What this chapter needs',ch.needs);textBlock(root,'The decision',ch.decision);textBlock(root,'What happens next',ch.next);const f=item.source.flow,change=storyChanges[f.id]?.[storyChapterIndex(f.id,ch.start)];if(change){node('h3','','What changes here?',root);[['Before',change.before],['Action',change.action],['After',change.after]].forEach(([label,value])=>{const row=node('div','story-fact',null,root);node('strong','',label,row);node('span','',value,row)})}node('h3','','Parts involved',root);f.steps.slice(ch.start,ch.end+1).forEach(step=>{const part=storyStepComponent(f,step);if(part)relatedButton(root,componentLabel(part),componentDescriptions[part.name]||part.name,()=>openDetail({type:'component',item:part,storyContext:{flow:f,step,chapter:ch}},null,{push:true}))});(storyFor(f.id)?.related||[]).forEach(link=>{const related=flowById.get(link.id);if(related)relatedButton(root,related.title,link.label,()=>{closeDetail();enterRequestGuide(link.id)})});return}
  if(type==='node'&&item.source?.step){const f=item.source.flow,step=item.source.step,part=storyStepComponent(f,step);const intro=node('div','explain-lead',null,root);node('p','',journeyCopy[f.id]?.steps[f.steps.indexOf(step)]?.[1]||step.what,intro);textBlock(root,'Why this step matters',step.why);textBlock(root,'What it needs',step.input);textBlock(root,'What it produces',step.output);if(part)relatedButton(root,'Open '+componentLabel(part),componentDescriptions[part.name]||part.name,()=>openDetail({type:'component',item:part,storyContext:{flow:f,step,chapter:storyChapter(f.id,f.steps.indexOf(step))}},null,{push:true}));return}
  if(type==='node'&&item.source?.method){const {component,method}=item.source;const reviewed=reviewedMethodSteps(component,method);textBlock(root,'What this method does',methodNarratives[component.name]?.[method.name]||reviewed.map(x=>journeyCopy[x.flow.id]?.steps[x.flow.steps.indexOf(x.step)]?.[1]||x.step.what).join(' ')||'This method is indexed by its declaration. Its full decisions have not been reviewed.');if(reviewed.length){node('h3','','Used in reviewed stories',root);reviewed.forEach(x=>relatedButton(root,x.flow.title,x.step.title,()=>{closeDetail();enterRequestGuide(x.flow.id);setStep(x.flow.steps.indexOf(x.step),{center:true})}))}else textBlock(root,'Coverage','Declaration and source location indexed; no reviewed journey reaches this method.');return}
  if(c){const ctx=state.modal?.storyContext,lead=node('div','explain-lead',null,root);node('p','',componentDescriptions[c.name]||indexedResponsibility(c)||c.summary,lead);node('code','component-identifier',c.name,lead);if(ctx){const method=storyMethodFor(c,ctx.step);const block=node('section','story-role',null,root);node('span','dialog-kicker','In '+ctx.flow.title,block);node('h3','',method?method.name+'() in this story':ctx.chapter.title,block);node('p','',journeyCopy[ctx.flow.id]?.steps[ctx.flow.steps.indexOf(ctx.step)]?.[1]||ctx.step.what,block);const all=node('button','inline-link','See all responsibilities',block);all.type='button';all.onclick=()=>{state.modal.storyContext=null;renderModal()}}
    textBlock(root,'What this part does',insights[c.name]?.does||componentDescriptions[c.name]||indexedResponsibility(c)||c.summary);
    const flows=storyFlowsForComponent(c);node('h3','','When it is used',root);if(flows.length)flows.forEach(f=>relatedButton(root,f.title,storyFor(f.id)?.actor+' · '+storyFor(f.id)?.goal,()=>{closeDetail();enterRequestGuide(f.id)}));else node('p','coverage-note','This part is indexed, but no reviewed journey establishes when it runs.',root);return}
  storyBaseRenderOverview(root,type,item,c)
};
const storyBaseRenderHow=renderHow;
renderHow=function(root,type,item,c){
  if(type==='node'&&item.source?.method){const {component,method}=item.source,reviewed=reviewedMethodSteps(component,method),calls=methodCalls(component,method);textBlock(root,'Purpose',methodNarratives[component.name]?.[method.name]||'The method is declared in the source. Its complete behavior has not been reviewed.');if(reviewed.length){node('h3','','Reviewed processing',root);reviewed.forEach((x,i)=>{const row=node('div','processing-row',null,root);node('span','step-count',String(i+1),row);const copy=node('div','',null,row);node('strong','',journeyCopy[x.flow.id]?.steps[x.flow.steps.indexOf(x.step)]?.[0]||x.step.title,copy);node('p','',x.step.what,copy);sourceLink(copy,x.step.ref)})}if(calls.length){node('h3','','Confirmed calls in this method',root);calls.forEach(dep=>{const row=node('div','story-fact',null,root);node('strong','',dep.target+'.'+dep.method+'()',row);sourceLink(row,dep.ref)})}if(!reviewed.length&&!calls.length)textBlock(root,'Coverage','No source-reviewed execution trace or constructor-backed call was mapped to this method.');return}
  if(c){const ctx=state.modal?.storyContext,related=ctx?[{flow:ctx.flow,step:ctx.step}]:storyFlowsForComponent(c).flatMap(flow=>flow.steps.filter(step=>step.ref.file===c.ref.file).map(step=>({flow,step})));node('h3','','What it receives',root);if(related.length){const used=new Set();related.forEach(({step})=>{if(used.has(step.input))return;used.add(step.input);const row=node('div','explain-row',null,root);node('strong','',step.input,row);node('span','','Information used for '+(journeyCopy[ctx?.flow.id||storyFlowsForComponent(c)[0]?.id]?.steps[(ctx?.flow||storyFlowsForComponent(c)[0]).steps.indexOf(step)]?.[0]||step.title).toLowerCase()+'.',row)})}else node('p','coverage-note','Inputs differ by method; inspect a method declaration below.',root);
    node('h3','','What happens inside',root);if(related.length)related.forEach(({flow,step},i)=>{const row=node('div','processing-row',null,root);node('span','step-count',String(i+1),row);const copy=node('div','',null,row);node('strong','',journeyCopy[flow.id]?.steps[flow.steps.indexOf(step)]?.[0]||step.title,copy);node('p','',journeyCopy[flow.id]?.steps[flow.steps.indexOf(step)]?.[1]||step.what,copy);sourceLink(copy,step.ref)});else node('p','coverage-note','No method execution was reviewed for this part.',root);
    node('h3','','What it produces',root);if(related.length)related.forEach(({step})=>{const row=node('div','explain-row',null,root);node('strong','','Result',row);node('span','',step.output,row)});else node('p','coverage-note','Open a method and its source to inspect the return value.',root);
    const branches=related.flatMap(({flow,step})=>flow.branches.filter(b=>b.at===flow.steps.indexOf(step)).map(b=>({flow,b})));if(branches.length){node('h3','','Rules and alternative outcomes',root);branches.forEach(({flow,b})=>{const row=node('div','rule-outcome',null,root);node('strong','',branchQuestions[flow.id]?.[b.at]||b.title,row);node('span','',branchResult(flow,b).copy,row);sourceLink(row,b.ref)})}return}
  storyBaseRenderHow(root,type,item,c)
};
const storyBaseRenderTechnical=renderTechnical;
renderTechnical=function(root,type,item,c){if(!c)return storyBaseRenderTechnical(root,type,item,c);evidence(root,'Verified');textBlock(root,'Source identifier',c.name);sourceLink(root,c.ref);node('h3','','Explore the implementation',root);node('p','coverage-note',`${c.methods.length} declared methods indexed. Reviewed behavior is marked within each method; an indexed declaration alone does not establish its execution.` ,root);c.methods.forEach(m=>{const details=node('details','method-detail',null,root),summary=node('summary','',null,details);node('code','',m.name+'()',summary);node('span','',methodNarratives[c.name]?.[m.name]||'Indexed declaration',summary);const body=node('div','method-body',null,details);const reviewed=reviewedMethodSteps(c,m);if(reviewed.length)node('p','',reviewed.map(x=>x.flow.title+': '+x.step.title).join('; '),body);else node('p','','No reviewed story follows this method.',body);sourceLink(body,{file:c.ref.file,line:m.line,symbol:m.name});const open=node('button','inline-link','Follow this method',body);open.type='button';open.onclick=()=>openDetail({type:'node',item:{id:c.id+':'+m.name,title:m.name+'()',kind:'method',ref:{file:c.ref.file,line:m.line,symbol:m.name},source:{component:c,method:m}}},null,{push:true})});if(c.relations.length){node('h3','','Model relationships',root);c.relations.forEach(r=>{const row=node('div','technical-row',null,root);node('code','',r.name+' → '+r.target+' ('+r.kind+')',row);sourceLink(row,{file:c.ref.file,line:r.line})})}};

const storyBaseOpenDetail=openDetail;
openDetail=function(descriptor,trigger,options={}){if(state.view==='flow'&&!descriptor.storyContext){const f=flowById.get(state.flow),s=storyFor(f?.id),b=activeBranch(),at=b&&state.step===b.at+1?b.at:state.step,ch=storyChapter(f.id,at),c=descriptor.type==='component'?descriptor.item:descriptor.item?.source?.component;if(c){const step=f.steps.find(x=>x.ref.file===c.ref.file&&f.steps.indexOf(x)>=ch.start&&f.steps.indexOf(x)<=ch.end)||f.steps.find(x=>x.ref.file===c.ref.file);if(step)descriptor.storyContext={flow:f,step,chapter:ch}}}storyBaseOpenDetail(descriptor,trigger,options)};

const storyBaseInstallEvents=installEvents;
const storyBaseRenderNav=renderNav;
renderNav=function(){storyBaseRenderNav();const group=$('rail-children-journeys');if(!group)return;const action=node('button','rail-library-action','Browse all stories',null);action.type='button';action.onclick=()=>{const trigger=isMobileNav() ? $('menuButton') : action;closeMobileNav(false);openStoryLibrary(trigger)};group.prepend(action)};
installEvents=function(){storyBaseInstallEvents();
  const actors=[...new Set(Object.values(storyCatalog).map(s=>s.actor))];actors.forEach(actor=>{const option=node('option','',actor,$('storyActor'));option.value=actor});$('storySearch').oninput=renderStoryLibrary;$('storyActor').onchange=renderStoryLibrary;$('closeStoryLibrary').onclick=closeStoryLibrary;$('storyLibrary').addEventListener('close',()=>{storyLibraryReturn?.focus?.({preventScroll:true});storyLibraryReturn=null});
  $('journeyButton').onclick=()=>openStoryLibrary($('journeyButton'));
  $('storyLibraryButton').onclick=()=>openStoryLibrary($('storyLibraryButton'));
  $('businessLevel').onclick=()=>{if(state.storyLevel==='business')return;pause();state.storyLevel='business';renderGraph();renderJourney();showActiveNode()};
  $('technicalLevel').onclick=()=>{if(state.storyLevel==='technical')return;pause();state.storyLevel='technical';renderGraph();renderJourney();showActiveNode()};
  const oldJourneyChange=$('journeySelect').onchange;$('journeySelect').onchange=()=>{oldJourneyChange();if(state.view==='flow'){state.storyLevel='business';renderGraph();renderJourney()}};
  $('previousButton').onclick=()=>{if(state.storyLevel!=='business')return setStep(state.step-1,{center:true});const f=flowById.get(state.flow),b=activeBranch();if(b&&state.step===b.at+1){setStep(storyFor(f.id).chapters[storyChapterIndex(f.id,b.at)].start,{center:true});return}const i=storyChapterIndex(f.id,state.step);setStep(storyFor(f.id).chapters[Math.max(0,i-1)].start,{center:true})};
  $('nextButton').onclick=()=>{if(state.storyLevel!=='business')return setStep(state.step+1,{center:true});const f=flowById.get(state.flow),s=storyFor(f.id),b=activeBranch(),i=storyChapterIndex(f.id,state.step);if(b&&i===storyChapterIndex(f.id,b.at)){setStep(b.at+1,{center:true});return}if(i<s.chapters.length-1)setStep(s.chapters[i+1].start,{center:true})};
  $('journeyChapterDetails').onclick=()=>{const f=flowById.get(state.flow),b=activeBranch(),at=b&&state.step===b.at+1?b.at:state.step,ch=storyChapter(f.id,at);openDetail({type:'node',item:{id:'chapter:'+storyChapterIndex(f.id,at),title:ch.title,description:ch.summary,kind:'chapter',ref:f.steps[ch.start].ref,source:{flow:f,chapter:ch}}},$('journeyChapterDetails'))};
  $('journeyStepDetails').onclick=()=>{const f=flowById.get(state.flow),b=activeBranch(),at=b&&state.step===b.at+1?b.at:state.step,ch=storyChapter(f.id,at);if(state.storyLevel==='business'){const part=storyComponentFor(ch.part),step=f.steps.find(x=>x.ref.file===part?.ref.file&&f.steps.indexOf(x)>=ch.start&&f.steps.indexOf(x)<=ch.end)||f.steps[ch.start];if(part){openDetail({type:'component',item:part,storyContext:{flow:f,step,chapter:ch}},$('journeyStepDetails'));return}}const step=f.steps[at];openDetail({type:'node',item:{id:'step:'+at,title:step.title,kind:step.kind,ref:step.ref,source:{flow:f,step,index:at}}},$('journeyStepDetails'))};
};
