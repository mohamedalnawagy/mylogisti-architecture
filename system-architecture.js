// A source-backed, representative layering map. This is a dependency map,
// not a claim that every endpoint uses every layer or follows this exact path.
state.view='architecture';
state.guideMode='free';
Object.assign(typeNames,{architecture:'Architecture layer',archgroup:'Architecture group'});

const ARCH_REF=(file,line,symbol='')=>({file:'logisti-backend/'+file,line,symbol});
const ARCH_COMPONENT=name=>componentByName.get(name);
const ARCH_NODE=(id,title,description,kind,icon,ref,detail,related=[],component=null)=>({
  id,title,description,kind,icon,ref,source:component||null,
  arch:{detail,related,component:component?.name||null}
});
const ARCH_ALL=[
  ARCH_NODE('arch:route','Start a booking','A client sends the space and date details.','entry','route',ARCH_REF('routes/api.php',225),'Laravel maps the incoming booking request to WarehouseBookingController.store(). This is one representative entry point; CLI commands and webhooks enter separately.',['controller:WarehouseBookingController']),
  ARCH_NODE('controller:WarehouseBookingController','Booking requests','Controller turns checked details into a response.','controller','route',ARCH_REF('app/Http/Controllers/Api/WarehouseBookingController.php',142,'store'),'store() converts the checked request into WarehouseBookingDTO, calls WarehouseBookingService.create(), and returns a 201 JSON response containing the booking and any checkout URL. It catches a ValidationException for a 422 response.',['service:WarehouseBookingService','validation:StoreWarehouseBookingRequest'],ARCH_COMPONENT('WarehouseBookingController')),
  ARCH_NODE('service:WarehouseBookingService','Booking decisions','Service checks space, prices it, and saves.','service','box',ARCH_REF('app/Services/WarehouseBookingService.php',91,'create'),'create() opens DB::transaction, loads the warehouse, checks availability and price, creates the booking and pending payment, may notify the provider, and prepares checkout. This service owns this booking workflow.',['repository:WarehouseBookingRepository','service:WarehousePricingService','repository:PaymentRepository','service:BookingCheckoutService'],ARCH_COMPONENT('WarehouseBookingService')),
  ARCH_NODE('repository:WarehouseBookingRepository','Booking records','Repository creates the booking through its model.','repository','database',ARCH_REF('app/Repositories/WarehouseBookingRepository.php',22,'create'),'create() calls WarehouseBooking::create($data). Other repository methods query bookings for clients, companies, and administrators.',['model:WarehouseBooking'],ARCH_COMPONENT('WarehouseBookingRepository')),
  ARCH_NODE('model:WarehouseBooking','Warehouse booking','Model represents one stored booking.','model','database',ARCH_REF('app/Models/WarehouseBooking.php',12,'WarehouseBooking'),'WarehouseBooking is the Eloquent model used by the repository. Its persisted fields and declared relationships are separate from request execution. Open Data relationships for the migration-backed schema.',['arch:table'],ARCH_COMPONENT('WarehouseBooking')),
  ARCH_NODE('arch:table','Saved booking','The booking fields are stored for later work.','data','database',erdTables.get('warehouse_bookings')?.ref,'The warehouse_bookings migration declares the stored fields and foreign keys. The ERD shows its links to warehouses and other records. This diagram represents source declarations, not a live production schema.',['model:WarehouseBooking']),
  ARCH_NODE('arch:middleware','Shared request checks','Prepare and limit incoming API requests.','middleware','shield',ARCH_REF('bootstrap/app.php',25),'Laravel 12 registers API middleware in bootstrap/app.php. The configured pipeline includes stateful-request handling, route binding, SecurityHeaders, ProfileRequests, and an API rate limiter. Response-side behavior runs as the request unwinds. Exact framework priority is not measured here.',['arch:route','arch:auth']),
  ARCH_NODE('arch:auth','Sign-in check','A signed-in caller is required here.','auth','shield',ARCH_REF('routes/api.php',109),'The warehouse-bookings route is inside the auth:sanctum group. Authentication can stop the request before the controller runs. The public warehouse browsing route is outside this group, so this check is not universal.',['arch:route']),
  ARCH_NODE('validation:StoreWarehouseBookingRequest','Booking details check','Checks the warehouse, space, quantity, and dates.','validation','shield',ARCH_REF('app/Http/Requests/WarehouseBooking/StoreWarehouseBookingRequest.php',7,'StoreWarehouseBookingRequest'),'Laravel resolves this Form Request for store(). It requires an existing warehouse UUID, allowed unit and storage types, positive quantity, a duration from one to twelve months, and a start date no earlier than today. Its authorize() also requires a user. Invalid input stops the request before the booking service runs.',['controller:WarehouseBookingController'],ARCH_COMPONENT('StoreWarehouseBookingRequest')),
  ARCH_NODE('dto:WarehouseBookingDTO','Checked booking data','Prepares the checked details for booking work.','dto','box',ARCH_REF('app/DTOs/WarehouseBookingDTO.php',32,'fromRequest'),'The controller calls WarehouseBookingDTO::fromRequest($request). It looks up the warehouse UUID, uses the warehouse database ID and signed-in client ID, and carries the validated booking fields to the service. The service attaches calculated prices before saving.',['controller:WarehouseBookingController','service:WarehouseBookingService'],ARCH_COMPONENT('WarehouseBookingDTO')),
  ARCH_NODE('arch:response','Booking result','Returns the booking and any checkout link, or an error.','response','arrow',ARCH_REF('app/Http/Controllers/Api/WarehouseBookingController.php',148,'store'),'On success, store() returns 201 JSON with a booking resource and optional checkout URL. A booking availability or checkout ValidationException is caught and returned as 422. Response middleware can add headers on the way out.',['controller:WarehouseBookingController']),
  ARCH_NODE('service:WarehousePricingService','Capacity & price','Checks available space and calculates a price.','service','box',ARCH_REF('app/Services/WarehousePricingService.php',65,'checkAvailability'),'WarehouseBookingService calls checkAvailability() before creating the booking. An unavailable result becomes a validation error. The pricing service has its own repository queries; it is a supporting service, not the next mandatory layer for every request.',['service:WarehouseBookingService'],ARCH_COMPONENT('WarehousePricingService')),
  ARCH_NODE('repository:PaymentRepository','Payment record','Stores a pending payment for the booking.','repository','database',ARCH_REF('app/Services/WarehouseBookingService.php',140,'create'),'WarehouseBookingService calls PaymentRepository.create() with the booking ID, amount, currency, method, and pending status. This happens within the service transaction.',['service:WarehouseBookingService'],ARCH_COMPONENT('PaymentRepository')),
  ARCH_NODE('service:BookingCheckoutService','Checkout preparation','Requests a checkout URL when needed.','service','link',ARCH_REF('app/Services/WarehouseBookingService.php',153,'create'),'The booking service calls BookingCheckoutService.createCheckoutUrl(). That service can call MoyasarService to create an invoice. This crosses an external boundary; database rollback cannot undo an external request already made.',['service:WarehouseBookingService'],ARCH_COMPONENT('BookingCheckoutService')),
  ARCH_NODE('service:UserNotificationService','Provider update','May notify the warehouse provider.','service','message',ARCH_REF('app/Services/WarehouseBookingService.php',131,'create'),'If the warehouse has a linked company user, the booking service calls the notification service after creating the booking. This call is conditional. Its delivery behavior depends on the configured driver.',['service:WarehouseBookingService'],ARCH_COMPONENT('UserNotificationService'))
];
const ARCH_BY_ID=new Map(ARCH_ALL.map(n=>[n.id,n]));
const ARCH_EDGE=(id,from,to,label,ref,type='dependency')=>({id,from,to,label,ref,relationType:type,confidence:'Verified',arch:true});
const ARCH_EDGES=[
  ARCH_EDGE('arch:route-controller','arch:route','controller:WarehouseBookingController','dispatches',ARCH_REF('routes/api.php',225),'request dispatch'),
  ARCH_EDGE('arch:controller-service','controller:WarehouseBookingController','service:WarehouseBookingService','calls create()',ARCH_REF('app/Http/Controllers/Api/WarehouseBookingController.php',145,'store')),
  ARCH_EDGE('arch:service-repo','service:WarehouseBookingService','repository:WarehouseBookingRepository','creates booking',ARCH_REF('app/Services/WarehouseBookingService.php',128,'create')),
  ARCH_EDGE('arch:repo-model','repository:WarehouseBookingRepository','model:WarehouseBooking','calls create()',ARCH_REF('app/Repositories/WarehouseBookingRepository.php',24,'create')),
  ARCH_EDGE('arch:model-table','model:WarehouseBooking','arch:table','maps to table',ARCH_REF('app/Models/WarehouseBooking.php',16,'WarehouseBooking'),'ORM mapping'),
  ARCH_EDGE('arch:route-middleware','arch:route','arch:middleware','API group',ARCH_REF('bootstrap/app.php',25),'request check'),
  ARCH_EDGE('arch:route-auth','arch:route','arch:auth','protected group',ARCH_REF('routes/api.php',109),'authentication'),
  ARCH_EDGE('arch:form-controller','validation:StoreWarehouseBookingRequest','controller:WarehouseBookingController','validates input',ARCH_REF('app/Http/Controllers/Api/WarehouseBookingController.php',141,'store'),'validation'),
  ARCH_EDGE('arch:controller-dto','controller:WarehouseBookingController','dto:WarehouseBookingDTO','builds data',ARCH_REF('app/Http/Controllers/Api/WarehouseBookingController.php',144,'store')),
  ARCH_EDGE('arch:dto-service','dto:WarehouseBookingDTO','service:WarehouseBookingService','passes details',ARCH_REF('app/Http/Controllers/Api/WarehouseBookingController.php',145,'store')),
  ARCH_EDGE('arch:controller-response','controller:WarehouseBookingController','arch:response','returns after work',ARCH_REF('app/Http/Controllers/Api/WarehouseBookingController.php',148,'store'),'response'),
  ARCH_EDGE('arch:service-pricing','service:WarehouseBookingService','service:WarehousePricingService','checks space & price',ARCH_REF('app/Services/WarehouseBookingService.php',98,'create')),
  ARCH_EDGE('arch:service-payment','service:WarehouseBookingService','repository:PaymentRepository','creates pending payment',ARCH_REF('app/Services/WarehouseBookingService.php',140,'create')),
  ARCH_EDGE('arch:service-checkout','service:WarehouseBookingService','service:BookingCheckoutService','prepares checkout',ARCH_REF('app/Services/WarehouseBookingService.php',153,'create')),
  ARCH_EDGE('arch:service-notify','service:WarehouseBookingService','service:UserNotificationService','may notify provider',ARCH_REF('app/Services/WarehouseBookingService.php',131,'create'))
];
const ARCH_PRIMARY=new Set(['arch:route-controller','arch:controller-service','arch:service-repo','arch:repo-model','arch:model-table']);
function architectureGraph(){
  const mobile=(window.innerWidth||1440)<1000;
  if(mobile){
    const ids=['arch:route','controller:WarehouseBookingController','service:WarehouseBookingService','repository:WarehouseBookingRepository','model:WarehouseBooking','arch:table'];
    const nodes=ids.map((id,i)=>({...ARCH_BY_ID.get(id),x:12,y:26+i*99,w:166,h:84,description:['Booking request enters the API.','Checks data and returns JSON.','Checks space and coordinates work.','Saves through the model.','Represents the booking.','Stores booking fields.'][i]}));
    nodes.push(ARCH_NODE('arch:checks-group','Checks & input','Middleware, sign-in, validation, and booking data.','archgroup','shield',ARCH_REF('bootstrap/app.php',25),'These checks are applied at different points in this booking request. Authentication and validation can stop it before booking work runs.',['arch:middleware','arch:auth','validation:StoreWarehouseBookingRequest','dto:WarehouseBookingDTO']));
    nodes.push(ARCH_NODE('arch:support-group','Supporting work','Pricing, payment, checkout, provider update, and response.','archgroup','box',ARCH_REF('app/Services/WarehouseBookingService.php',91),'The service calls pricing, payment storage, checkout, and sometimes notification. The controller returns the result separately.',['service:WarehousePricingService','repository:PaymentRepository','service:BookingCheckoutService','service:UserNotificationService','arch:response']));
    nodes[6].x=196;nodes[6].y=156;nodes[6].w=166;nodes[6].h=116;
    nodes[7].x=196;nodes[7].y=364;nodes[7].w=166;nodes[7].h=116;
    return {nodes,edges:ARCH_EDGES.filter(e=>ARCH_PRIMARY.has(e.id)),groups:[],width:376,height:626};
  }
  const placements={
    'arch:route':[456,26],'controller:WarehouseBookingController':[456,140],
    'service:WarehouseBookingService':[456,254],'repository:WarehouseBookingRepository':[456,368],
    'model:WarehouseBooking':[456,482],'arch:table':[456,596],
    'arch:middleware':[28,30],'arch:auth':[28,144],
    'validation:StoreWarehouseBookingRequest':[28,258],'dto:WarehouseBookingDTO':[28,372],
    'arch:response':[880,142],'service:WarehousePricingService':[880,254],
    'repository:PaymentRepository':[880,366],'service:BookingCheckoutService':[880,478],
    'service:UserNotificationService':[880,590]
  };
  const nodes=ARCH_ALL.map(n=>({...n,x:placements[n.id][0],y:placements[n.id][1]+20,w:n.id.startsWith('arch:')?278:292,h:88}));
  const groups=[
    {title:'CHECKS AND INPUT · before business work',x:12,y:8,w:326,h:500},
    {title:'MAIN DEPENDENCIES · booking example',x:436,y:8,w:330,h:710},
    {title:'SUPPORTING WORK · conditional where stated',x:860,y:8,w:324,h:710}
  ];
  const visibleSide=new Set(['arch:route-middleware','arch:route-auth','arch:form-controller','arch:controller-response','arch:service-pricing']);
  return {nodes,edges:ARCH_EDGES.map(e=>({...e,revealOnSelect:!ARCH_PRIMARY.has(e.id)&&!visibleSide.has(e.id)})),groups,width:1200,height:734};
}

const architectureBaseBuildGraphLayout=buildGraphLayout;
buildGraphLayout=function(){return state.view==='architecture'?architectureGraph():architectureBaseBuildGraphLayout()};
const architectureBaseNavItems=navItems;
navItems=function(){const original=architectureBaseNavItems();return [
  {id:'architecture',label:'System architecture',description:'How the backend is structured',icon:'grid',view:'architecture'},
  {id:'overview',label:'Business map',description:'Three pillars and shared work',icon:'warehouse',view:'overview'},
  ...original.slice(1)
]};
const architectureBaseRenderHeader=renderHeader;
renderHeader=function(){
  document.body.classList.toggle('architecture-mode',state.view==='architecture');
  if(state.view!=='architecture')return architectureBaseRenderHeader();
  document.body.classList.remove('erd-mode');
  $('erdScope').hidden=true;$('erdSearch').hidden=true;$('erdOrmWrap').hidden=true;
  $('journeySelect').hidden=true;$('actorsButton').hidden=true;$('capabilitiesButton').hidden=true;
  $('pageTitle').textContent='System architecture';
  $('pageDescription').textContent='See how one warehouse booking moves from a request to a stored record. The side columns show checks and extra work. Other requests can differ.';
  $('viewLabel').textContent='How a booking works';
  $('entryActions').hidden=false;$('overviewShortcuts').hidden=true;$('journeyDock').hidden=true;
  $('typeFilter').hidden=true;$('clearButton').hidden=!state.selected;
  renderBreadcrumbs();renderNav();updateModeButtons();renderViewInfo();
};
const architectureBaseBreadcrumbs=renderBreadcrumbs;
renderBreadcrumbs=function(){if(state.view!=='architecture')return architectureBaseBreadcrumbs();const root=$('breadcrumbs');clear(root);node('span','','System architecture',root)};
const architectureBaseMapKey=renderMapKey;
renderMapKey=function(){if(state.view!=='architecture')return architectureBaseMapKey();const root=$('legendContent');clear(root);
  [['Main path','Solid arrows show source-backed calls or ORM storage in this booking example.'],
   ['Side links','Select a part to reveal its checked inputs, supporting calls, and response.'],
   ['Scope','This is one verified example, not a universal pipeline. Some actions work directly in controllers or models.']].forEach(([title,copy])=>{const row=node('div','key-row',null,root);node('strong','',title,row);node('span','',copy,row)});
  $('legendTitle').textContent='Architecture key';
};
const architectureBaseRenderGraph=renderGraph;
renderGraph=function(options){architectureBaseRenderGraph(options);if(state.view!=='architecture')return;
  $('coverageBadge').textContent='Booking example · '+state.graph.nodes.length+' parts shown · '+DATA.components.length+' indexed';
  document.querySelectorAll('.graph-node[data-view="architecture"]').forEach(button=>{
    const n=state.graph.nodes.find(x=>x.id===button.dataset.nodeId);if(!n)return;
    const eyebrow=button.querySelector('.node-eyebrow');if(eyebrow)eyebrow.textContent=n.id==='arch:table'?'Storage':n.id==='arch:route'?'Entry point':n.id==='arch:response'?'Result':n.kind==='archgroup'?'Related parts':typeNames[n.kind]||humanize(n.kind);
  });
};
const architectureBaseRenderEdges=renderEdges;
renderEdges=function(){architectureBaseRenderEdges();if(state.view!=='architecture')return;
  document.querySelectorAll('#edgeGroup .edge-path[data-edge]').forEach(path=>{
    if(ARCH_PRIMARY.has(path.dataset.edge))path.classList.add('architecture-primary-edge');
    else path.classList.add('architecture-side-edge');
  });
};
const architectureBaseRenderOverview=renderOverview;
renderOverview=function(root,type,item,c){
  if(state.view!=='architecture'||!(item?.arch||item?.arch===true))return architectureBaseRenderOverview(root,type,item,c);
  if(type==='edge'){
    textBlock(root,'Why these parts connect',item.label+'. '+(item.relationType==='ORM mapping'?'The model maps to a migration-declared table.':'This relationship is supported by the cited call or route declaration.'));
    evidence(root,item.confidence);sourceLink(root,item.ref);return;
  }
  textBlock(root,'What this part does',item.arch.detail);
  if(item.kind==='archgroup')textBlock(root,'How to read this group','Open Connections to see each part, then choose one for its exact source and implementation.');
  evidence(root,'Verified');
};
const architectureBaseRenderHow=renderHow;
renderHow=function(root,type,item,c){
  if(state.view!=='architecture'||!item?.arch||type==='edge')return architectureBaseRenderHow(root,type,item,c);
  textBlock(root,'In this booking example',item.arch.detail);
  if(c&&item.arch.component){node('h3','','Inside this component',root);architectureBaseRenderHow(root,type,item,c)}
  if(item.id==='service:WarehouseBookingService'){
    node('h3','','What changes',root);
    list(root,['Capacity and price are checked before saving.','The repository creates a warehouse booking; a pending Payment is created.','Checkout may call an external service. A failure can roll back database changes, but not an external effect already made.']);
  }
  if(item.id==='arch:middleware')textBlock(root,'When it runs','API middleware surrounds the controller. The response returns back through it, so SecurityHeaders can add headers after the handler finishes.');
};
const architectureBaseRenderConnections=renderConnections;
renderConnections=function(root,type,item,c){
  if(state.view!=='architecture'||!item?.arch||type==='edge')return architectureBaseRenderConnections(root,type,item,c);
  node('h3','','Related parts',root);
  item.arch.related.forEach(id=>{const target=ARCH_BY_ID.get(id);if(!target)return;
    relatedButton(root,target.title,target.description,()=>openDetail({type:'node',item:target},null,{push:true}));
  });
  if(c&&item.arch.component){node('h3','','Complete indexed connections',root);architectureBaseRenderConnections(root,type,item,c)}
  if(item.id==='arch:route'||item.id==='controller:WarehouseBookingController'){
    node('h3','','Follow the complete request',root);
    relatedButton(root,'Reserve warehouse space','See the verified success and failure paths.',()=>{closeDetail();enterRequestGuide('warehouse-booking')});
  }
};
const architectureBaseRenderTechnical=renderTechnical;
renderTechnical=function(root,type,item,c){
  if(state.view!=='architecture'||!item?.arch||type==='edge')return architectureBaseRenderTechnical(root,type,item,c);
  textBlock(root,'Technical identifier',item.arch.component||item.id);
  evidence(root,'Verified');sourceLink(root,item.ref);
  if(c&&item.arch.component){node('h3','','Implementation inventory',root);architectureBaseRenderTechnical(root,type,item,c)}
  if(item.id==='arch:table')relatedButton(root,'Open ERD','Inspect columns and declared relations.',()=>{closeDetail();state.erdScope='warehousing';setView('data');focusNode('table:warehouse_bookings')});
};
const architectureBaseSearchMatches=searchMatches;
searchMatches=function(query){const q=query.toLowerCase();return [
  ...ARCH_ALL.filter(n=>`${n.title} ${n.description} ${n.arch.component||''}`.toLowerCase().includes(q)).slice(0,7).map(n=>({title:n.title,meta:'System architecture · '+(n.arch.component||n.id),action:()=>{setView('architecture');const shown=state.graph.nodes.find(x=>x.id===n.id);if(shown){focusNode(n.id);openDetail({type:'node',item:shown},document.querySelector('[data-node-id="'+CSS.escape(n.id)+'"]'))}else openDetail({type:'node',item:n},$('searchInput'))}})),
  ...architectureBaseSearchMatches(query)
].slice(0,32)};
const architectureBaseViewKey=viewKey;
viewKey=function(){return architectureBaseViewKey()+(state.view==='architecture'?(window.innerWidth||1440)<1000?'@compact-architecture':'@wide-architecture':'')};
