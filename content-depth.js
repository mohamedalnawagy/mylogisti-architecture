// Editorial layer for the reviewed snapshot. IDs and source evidence stay in architecture-data.json.
// A domain with no reviewed journey is described as indexed, never as a traced execution path.
const areaExplanations = {
  identity: {
    lead: 'People use accounts to enter the platform. Some work is open to visitors; protected work needs a signed-in user.',
    path: ['A visitor or user reaches an API route.', 'Protected routes require an identity. The action or its input check may then decide whether that user is allowed to continue.', 'The result is returned to the caller.'],
    caution: 'The exact permission rule varies by operation. Open its route and source before relying on an access claim.',
    depth: 'Routes and components are indexed here. No account journey has been reviewed step by step.'
  },
  warehousing: {
    lead: 'Clients can find warehouse space and request a reservation. A reservation records the chosen space, dates, price, and a pending payment.',
    path: ['A visitor can browse the warehouses visible to that caller.', 'A signed-in client submits a warehouse, space type, quantity, duration, and start date.', 'The booking service checks capacity and price before it saves the booking and payment. The response may include an online checkout link.'],
    caution: 'Unavailable space stops the booking. A checkout failure can roll back its database transaction; an earlier external notification may already have been sent.',
    depth: 'Warehouse browsing and booking creation have reviewed request journeys.'
  },
  clearance: {
    lead: 'A client can ask a clearance company to handle customs work. Requests, company quotations, and bookings are distinct records.',
    path: ['A client creates a clearance request. The service creates a draft booking with it and notifies active, verified brokers.', 'A broker can quote while the request is open for bids and the broker has no active quotation for it.', 'When a client accepts a quotation, the service checks ownership and booking details, then advances the booking according to its documents and payment state.'],
    caution: 'An inactive request or duplicate active quotation rejects a new quote. The quotation acceptance path has additional document rules in source.',
    depth: 'These actions were reviewed in their services, but this explorer does not provide a complete clearance request journey.'
  },
  transportation: {
    lead: 'A client posts a transport job. Companies can offer a price, and the client can choose a bid to move the job forward.',
    path: ['A company submits a bid on a job. Only one live bid from that company may remain on the same job.', 'The client can accept a pending bid on their own job. The service calculates fees and VAT, records payment, and requests checkout.', 'The chosen bid is accepted, other pending bids are closed, and the job stage changes. A scheduled command can expire old pending bids later.'],
    caution: 'Bid acceptance has no enclosing database transaction in the reviewed method. A failed invoice request can leave the checkout link empty while later updates continue.',
    depth: 'Bid acceptance and the scheduled expiry command have reviewed journeys.'
  },
  inventory: {
    lead: 'This area keeps records of stock and movements into and out of warehouses.',
    path: ['Inventory has routes for viewing and changing stock records.', 'Inbound and outbound movements have their own request handlers and records.', 'Open a specific route or component to inspect its declared methods and source.'],
    caution: 'The inventory routes are indexed, but their full business decisions have not been traced here.',
    depth: 'No inventory journey has been reviewed step by step.'
  },
  payments: {
    lead: 'Payment records connect an amount due to work such as a booking or transport job. Online checkout uses Moyasar.',
    path: ['A business operation can create or update a pending payment and request an invoice.', 'Moyasar can later send a payment event to a webhook.', 'The webhook tries to match that event to stored work before updating related state.'],
    caution: 'The reviewed webhook handler does not show a signature check. An ignored or unmatched event can still receive HTTP 200.',
    depth: 'The payment webhook has a reviewed journey. Payment creation is also shown within the warehouse and transport journeys.'
  },
  communication: {
    lead: 'Conversations and updates help users hear about requests, bids, bookings, and messages.',
    path: ['Business services ask notification code to address the relevant user.', 'User preferences can stop a notification from being created.', 'Some events broadcast immediately. Mail dispatch timing depends on the configured queue driver and worker.'],
    caution: 'The code shows dispatch and broadcast calls, but this snapshot cannot prove that a production worker or delivery service is running.',
    depth: 'Communication components are indexed and appear in reviewed journeys; no standalone delivery journey is traced.'
  },
  catalog: {
    lead: 'This area supplies service choices and public content used elsewhere in the platform.',
    path: ['Some lists can be read without signing in.', 'Changes to catalog content require protected routes.', 'Other business areas use catalog records as choices or references.'],
    caution: 'A stored option does not by itself prove that every business operation uses it.',
    depth: 'Catalog routes and records are indexed. No catalog journey has been reviewed step by step.'
  },
  governance: {
    lead: 'Reviews, disputes, reports, and dashboards help people assess work and inspect outcomes.',
    path: ['A caller reaches the relevant review, dispute, or reporting route.', 'The operation applies its own access and data rules.', 'Open that action to see the source for its exact behavior.'],
    caution: 'Access rules differ by action; there is no single rule for this entire area.',
    depth: 'These operations are indexed. No governance journey has been reviewed step by step.'
  }
};

const areaEvidence = {
  warehousing:[{label:'Booking, capacity, transaction, and payment',ref:{file:'logisti-backend/app/Services/WarehouseBookingService.php',line:89,symbol:'create'}}],
  clearance:[{label:'Create request and draft booking',ref:{file:'logisti-backend/app/Services/ClearanceRequestService.php',line:38,symbol:'createClearanceRequest'}},{label:'Submit and accept quotations',ref:{file:'logisti-backend/app/Services/ClearanceQuotationService.php',line:37,symbol:'submitQuotation'}}],
  transportation:[{label:'Submit a company bid',ref:{file:'logisti-backend/app/Services/TransportationBidService.php',line:28,symbol:'submitBid'}},{label:'Accept a bid and prepare payment',ref:{file:'logisti-backend/app/Services/TransportationBidService.php',line:125,symbol:'acceptBidForPayment'}}],
  payments:[{label:'Match an incoming payment event',ref:{file:'logisti-backend/app/Services/MoyasarWebhookService.php',line:49,symbol:'handle'}}]
};

// These summaries are limited to responsibilities visible in the named methods.
// They improve the graph's first layer without presenting method names as a full trace.
const componentStories = {
  WarehouseService:['Finds warehouses for public, company, or administrator views and exposes warehouse details.','This is the listing work used before a client chooses where to book.'],
  WarehouseRepository:['Reads and writes warehouse records, including public listings and capacity services.','Business work uses these stored records when finding or changing a warehouse.'],
  WarehouseBookingRepository:['Creates and finds booking records and lists them for clients, companies, and administrators.','The booking service stores a reservation through this data access component.'],
  ClearanceRequestRepository:['Stores clearance requests and their draft bookings, and provides client and company lists.','It keeps the starting request available for later quotations.'],
  ClearanceBookingService:['Finds and changes clearance bookings, including status and stage information.','The booking record follows clearance work after a request is created.'],
  ClearanceBookingWorkflowService:['Checks status changes and handles requested documents and duty invoices.','Document and invoice decisions depend on the booking stage.'],
  TransportationJobService:['Creates transport jobs, finds visible jobs, and changes job status and stage.','A client job is the work that company bids respond to.'],
  TransportationBidRepository:['Stores and retrieves transport bids, including live bids and bids visible to clients.','The bid service uses these records when it checks or changes offers.'],
  InventoryService:['Lists stock records and exposes create, update, delete, and status actions.','This service is where inventory operations enter business processing.'],
  InboundService:['Handles incoming stock movement records and their payment action.','Inbound work is tracked separately from the general stock record.'],
  OutboundService:['Handles outgoing stock movements, company details, status changes, and payment.','Outbound work can progress through its own status and payment steps.'],
  PaymentService:['Lists payments, finds a payment for a user, checks access, and exposes invoice actions.','Users should reach only payment records this operation allows them to see.'],
  PaymentRepository:['Reads and writes payment records and can find or update payments tied to specific work.','Payment state is stored separately from the booking or job.'],
  CompanyProfileService:['Completes company profiles and maintains service and verification information.','A company profile describes which service work the company can offer.'],
  CmsPageService:['Lists, finds, creates, changes, and deletes content pages.','Public content is managed separately from service requests.'],
  CargoTypeService:['Lists and maintains cargo type choices, including status and ordering.','Cargo type choices are reused by operations that ask what is being moved.'],
  ReviewService:['Creates and lists reviews for reviewable work and exposes update and delete actions.','Reviews are stored alongside the service work people assess.'],
  DisputeService:['Checks whether work is eligible for a dispute, opens one, and handles resolution.','A dispute is a separate process when a service outcome is contested.'],
  ReportService:['Builds report records and CSV content for job, payment, and user activity data.','Reporting turns stored activity into a view administrators can inspect.']
};
Object.entries(componentStories).forEach(([name,[does,matters]])=>{
  componentDescriptions[name]=does;
  if(!insights[name])insights[name]={does,matters};
});

function explanatoryList(root, title, entries) {
  node('h3','',title,root);
  const ordered=node('ol','explanation-steps',null,root);
  entries.forEach(entry=>node('li','',entry,ordered));
}

const previousDepthOverview=renderOverview;
renderOverview=function(root,type,item,component){
  if(type!=='node'||item.kind!=='domain'){
    previousDepthOverview(root,type,item,component);
    if(component&&!linkedJourneys(component).length)node('p','coverage-note','This component is indexed by its source declaration and methods. No reviewed request journey follows its full behavior.',root);
    return;
  }
  const area=areaExplanations[item.id];
  textBlock(root,'What people can do here',area.lead);
  textBlock(root,'People involved',item.source.actors);
  explanatoryList(root,'The short story',area.path);
  textBlock(root,'Where the story may stop',area.caution);
  node('p','coverage-note',area.depth,root);
};

const previousDepthHow=renderHow;
renderHow=function(root,type,item,component){
  if(type!=='node'||item.kind!=='domain')return previousDepthHow(root,type,item,component);
  const area=areaExplanations[item.id];
  explanatoryList(root,'How this area works',area.path);
  node('h3','','Rules seen in the reviewed code',root);
  item.source.rules.forEach(rule=>node('p','rule-line',rule,root));
  textBlock(root,'What remains untraced',area.depth);
  const flows=DATA.flows.filter(flow=>flow.domain===item.id);
  if(flows.length){node('h3','','Follow an actual operation',root);flows.forEach(flow=>relatedButton(root,flow.title,flow.endpoint,()=>{closeDetail();enterRequestGuide(flow.id)}));}
};

const previousDepthTechnical=renderTechnical;
renderTechnical=function(root,type,item,component){
  if(type!=='node'||item.kind!=='domain')return previousDepthTechnical(root,type,item,component);
  const id=item.id, routes=DATA.routes.filter(route=>route.domain===id), parts=DATA.components.filter(c=>c.domain===id), tables=DATA.tables.filter(t=>t.domain===id);
  evidence(root,'Verified');
  textBlock(root,'Coverage',`${routes.length} API routes, ${parts.length} indexed components, ${tables.length} migration tables. ${areaExplanations[id].depth}`);
  (areaEvidence[id]||[]).forEach(entry=>{node('p','evidence-caption',entry.label,root);sourceLink(root,entry.ref)});
  node('h3','','Representative routes',root);
  if(!routes.length)node('p','','No API route was assigned to this area by the extractor.',root);
  routes.slice(0,12).forEach(route=>{const line=node('div','technical-row',null,root);node('code','',`${route.method} ${route.path}`,line);node('span','',route.name,line);sourceLink(line,route.ref)});
  if(routes.length>12)node('p','coverage-note',`${routes.length-12} more routes are available in the technical inventory. These routes were indexed, not traced step by step.`,root);
  node('h3','','Key implementation parts',root);
  ['controller','service','validation','repository','model'].forEach(kind=>{
    const group=parts.filter(c=>c.kind===kind).slice(0,4);if(!group.length)return;
    const line=node('div','technical-group',null,root);node('strong','',typeNames[kind]||kind,line);
    group.forEach(c=>{const part=node('div','technical-row',null,line);node('code','',c.name,part);sourceLink(part,c.ref)});
  });
  if(tables.length){node('h3','','Stored records',root);tables.slice(0,8).forEach(table=>{const line=node('div','technical-row',null,root);node('code','',table.name,line);sourceLink(line,table.ref)});}
};

const journeyOutcomes={
  'warehouse-list':['The search enters the API.','The request can continue if it stays within the rate limit.','Only acceptable search values continue.','The caller sees the warehouse records allowed for that scope.','A matching page is read.','The list becomes an API response.','The caller receives the list and total.'],
  'warehouse-booking':['The system has the details needed to attempt a reservation.','Shared checks let the request proceed.','Only a signed-in customer can continue.','The required booking information is accepted.','The booking service receives checked values.','Availability decides whether the booking can continue to pricing.','A booking record is saved; a provider may be notified.','A pending amount is recorded, with a checkout link only when applicable.','The customer gets the booking result.','The final response leaves the API.'],
  'bid-accept':['The customer identifies the offer to accept.','The request passes the common checks.','The customer identity is available.','Only an eligible bid on the customer’s job continues.','The amount due is recorded and checkout is requested.','The chosen bid and job move forward; other pending bids close.','The customer receives the updated job.','The response leaves the API.'],
  'moyasar-webhook':['The payment event enters the API.','The request passes shared checks.','The event reaches payment processing.','The service either finds an identifier or ignores the event.','Matched work can be updated; unmatched work is logged.','The provider receives an acknowledgement.','The response leaves the API.'],
  'expire-bids':['The command may run when the scheduler invokes it.','The command has a time to compare against.','Expired pending bids change status.','The changed-row count is written to logs and console.']
};

const previousDepthJourney=renderJourney;
renderJourney=function(){
  previousDepthJourney();
  const flow=flowById.get(state.flow);if(!flow)return;
  const step=flow.steps[state.step],branch=flow.branches.find(b=>b.id===state.branch&&b.at===state.step),next=flow.steps[state.step+1];
  const outcome=journeyOutcomes[flow.id]?.[state.step]||step.output;
  $('journeyContext').textContent=`Result: ${outcome}${branch?' On this path: '+branch.why:next?' Next: '+(journeyCopy[flow.id]?.steps[state.step+1]?.[0]||next.title)+'.':''}`;
  const root=$('journeyTraceContent');clear(root);
  const line=(term,value)=>{const row=node('div','trace-row',null,root);node('strong','',term,row);node('span','',value,row)};
  line('Entry point',flow.endpoint);
  line('Code step',step.title);
  line('Receives',step.input);
  line('Produces',step.output);
  line('Failure',branch?.why||step.failure||'No failure outcome was recorded for this step.');
  line('Timing',step.async==='scheduled'?'Scheduled command, if the scheduler runs':step.async==='sync'?'Before the response':String(step.async));
  line('Transaction',step.transaction?'Inside a database transaction':'No transaction recorded for this step');
  evidence(root,step.confidence||'Verified');sourceLink(root,step.ref);
  if(branch?.ref)sourceLink(root,branch.ref);
};

Object.assign(glossary,{
  'Warehouse booking':'A request to reserve a chosen warehouse space for a quantity and period.',
  'Quotation':'A company offer for work requested by a client.',
  'Bid':'A company offer for a transport job.',
  'Checkout link':'A URL returned for online payment when an invoice is created.'
});
