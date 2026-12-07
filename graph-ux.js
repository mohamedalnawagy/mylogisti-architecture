let pendingNodeDetail = null;

const componentDescriptions = {
  ClearanceRequestController:'Receives requests to create, view, and cancel a clearance request.',
  ClearanceQuotationController:'Receives broker quotations and client decisions about them.',
  ClearanceBookingController:'Handles booking status, document, and customs duty invoice requests.',
  ClearanceRequestService:'Creates clearance requests and finds the brokers to notify.',
  ClearanceQuotationService:'Submits, accepts, and cancels broker quotations.',
  ClearanceBookingWorkflowService:'Checks booking status changes and handles requested documents and duty invoices.',
  InventoryController:'Receives requests to view and change warehouse inventory.',
  InboundController:'Handles inbound stock records and their payment action.',
  OutboundController:'Handles outbound stock records, status changes, and payment.',
  InventoryService:'Creates, updates, lists, and changes inventory status.',
  ChatController:'Handles conversations and message requests.',
  ChatService:'Finds or creates conversations and sends messages.',
  OTPAuthController:'Receives one-time code and password reset requests.',
  AuthService:'Handles registration, login with a one-time code, and password reset.',
  ReviewController:'Receives review creation, update, and listing requests.',
  DisputeService:'Checks dispute eligibility, opens disputes, and resolves them.',
};

function indexedResponsibility(component) {
  const subject=humanize(component.name.replace(/^(Store|Update|Create|Accept)/,'').replace(/(Controller|Service|Repository|Request|Resource|Interface)$/,'')).toLowerCase();
  if(component.kind==='validation')return `Checks submitted fields for ${subject}.`;
  if(component.kind==='repository')return `Accesses ${subject} records for the operation that calls it.`;
  if(component.kind==='model')return `Represents a stored ${subject} record and its declared relationships.`;
  const actions={index:'listing',show:'viewing',store:'creating',create:'creating',update:'updating',destroy:'deleting',delete:'deleting',cancel:'cancelling',accept:'accepting',reject:'rejecting',pay:'starting payment',resolve:'resolving',sendMessage:'sending messages',expire:'expiring'};
  const observed=[...new Set(component.methods.map(method=>actions[method.name]).filter(Boolean))].slice(0,4);
  if(observed.length)return `Handles ${subject} operations such as ${observed.join(', ')}.`;
  return null;
}

Object.assign(displayNames, {
  ClearanceRequestController:'Clearance requests',
  ClearanceQuotationController:'Quotation requests',
  ClearanceBookingController:'Clearance booking requests',
  ClearanceRequestService:'Clearance request work',
  ClearanceQuotationService:'Quotation decisions',
  ClearanceBookingWorkflowService:'Booking workflow',
  InventoryController:'Inventory requests',
  InboundController:'Inbound requests',
  OutboundController:'Outbound requests',
  InventoryService:'Inventory decisions',
  ChatController:'Conversation requests',
  ChatService:'Conversations and messages',
  OTPAuthController:'One-time code requests',
  AuthService:'Account access',
  ReviewController:'Review requests',
  DisputeService:'Dispute decisions',
});

Object.assign(insights, {
  ClearanceRequestService:{does:componentDescriptions.ClearanceRequestService,matters:'A clearance request is the starting record for broker quotations.'},
  ClearanceQuotationService:{does:componentDescriptions.ClearanceQuotationService,matters:'The accepted quotation determines which offer the client moves forward with.'},
  ClearanceBookingWorkflowService:{does:componentDescriptions.ClearanceBookingWorkflowService,matters:'It keeps document and invoice actions tied to the current booking stage.'},
  InventoryService:{does:componentDescriptions.InventoryService,matters:'Warehouse stock changes use this service before they reach stored records.'},
  ChatService:{does:componentDescriptions.ChatService,matters:'Participants need a conversation record before messages can be exchanged.'},
  AuthService:{does:componentDescriptions.AuthService,matters:'It groups the account actions that prove access and establish a login.'},
  DisputeService:{does:componentDescriptions.DisputeService,matters:'A dispute must pass eligibility checks before it is opened.'},
});

const componentWhy = {
  ClearanceRequestController:'This is where clearance requests enter the application.',
  ClearanceQuotationController:'This is where quotation submissions and decisions enter the application.',
  ClearanceBookingController:'This is where booking documents and status actions enter the application.',
  InventoryController:'This is where inventory changes enter the application.',
  InboundController:'This is where incoming stock actions enter the application.',
  OutboundController:'This is where outgoing stock actions enter the application.',
  ChatController:'This is where conversation and message requests enter the application.',
  OTPAuthController:'This is where one-time code requests enter the application.',
  ReviewController:'This is where review requests enter the application.',
};
Object.entries(componentWhy).forEach(([name,matters]) => {
  insights[name] = {does:componentDescriptions[name],matters};
});

const baseEdgeGeometry = edgeGeometry;
edgeGeometry = function(a,b) {
  if (state.view === 'overview' && a.id === 'warehousing' && b.id === 'communication') {
    const x1=a.x+a.w/2, y1=a.y+a.h, x2=b.x+b.w/2, y2=b.y;
    const lane=y1+23;
    return {path:`M ${x1} ${y1} L ${x1} ${lane} L ${x2} ${lane} L ${x2} ${y2}`,labelX:(x1+x2)/2,labelY:lane-8};
  }
  if (state.view === 'domain' && Math.abs(a.x-b.x)<50 && Math.abs(a.y-b.y)>a.h+32) {
    const x1=a.x+a.w, y1=a.y+a.h/2, x2=b.x+b.w, y2=b.y+b.h/2, gutter=Math.max(x1,x2)+18;
    return {path:`M ${x1} ${y1} L ${gutter} ${y1} L ${gutter} ${y2} L ${x2} ${y2}`,labelX:gutter+8,labelY:(y1+y2)/2};
  }
  return baseEdgeGeometry(a,b);
};

function queueNodeDetail(item, trigger) {
  clearTimeout(pendingNodeDetail);
  const view = viewKey();
  pendingNodeDetail = setTimeout(() => {
    pendingNodeDetail = null;
    if (view === viewKey() && !document.getElementById('detailDialog').open)
      openDetail({type:'node',item},trigger);
  }, 520);
}

function openNodeDeep(item, trigger) {
  clearTimeout(pendingNodeDetail);
  pendingNodeDetail = null;
  if (document.getElementById('detailDialog').open && state.modal?.item?.id === item.id && state.activeTab === 'how-it-works') return;
  openDetail({type:'node',item},trigger);
  state.activeTab = 'how-it-works';
  renderModal();
}

function reviewedMethodSteps(component, method) {
  const index = component.methods.indexOf(method);
  const next = component.methods[index+1]?.line ?? Infinity;
  return DATA.flows.flatMap(flow => flow.steps
    .filter(step => step.ref.file === component.ref.file && step.ref.line >= method.line && step.ref.line < next)
    .map(step => ({flow,step})));
}

function methodWork(root, component, method) {
  const calls = methodCalls(component,method);
  const reviewed = reviewedMethodSteps(component,method);
  const section = node('details','method-detail',null,root);
  const heading = node('summary','',null,section);
  const label = node('span','method-label',null,heading);
  node('code','',method.name+'()',label);
  const targets=[...new Set(calls.map(x=>componentLabel(componentByName.get(x.target)||{name:x.target})))];
  const summary = methodNarratives?.[component.name]?.[method.name] || reviewed[0]?.step.why || (targets.length ? `Uses ${targets.slice(0,2).join(' and ')}${targets.length>2?' and other parts':''}.` : 'Indexed declaration; open to inspect its source.');
  node('span','method-summary',summary,heading);
  const body = node('div','method-body',null,section);
  if (reviewed.length) {
    node('strong','','Reviewed request journey',body);
    reviewed.forEach(({flow,step}) => {
      node('p','',step.what+' '+step.why,body);
      relatedButton(body,flow.title,step.title,()=>{closeDetail();setView('flow',flow.id)});
    });
  }
  if (calls.length) {
    node('strong','','Direct calls observed in this method',body);
    const ul = node('ul','method-calls',null,body);
    calls.slice(0,12).forEach(call => {
      const li = node('li','',null,ul);
      node('code','',call.target+'.'+call.method+'()',li);
      sourceLink(li,call.ref);
    });
    if (calls.length > 12) node('p','',`${calls.length-12} more calls are indexed under Technical details.`,body);
  }
  if (!calls.length && !reviewed.length) node('p','','The declaration is indexed, but this method has not been followed as a full execution path.',body);
  sourceLink(body,{file:component.ref.file,line:method.line,symbol:method.name});
  return section;
}

const baseRenderHow = renderHow;
renderHow = function(root,type,item,component) {
  if (type === 'edge' && item.explanation) {
    baseRenderHow(root,type,item,component);
    textBlock(root,'How this link was drawn',item.explanation);
    return;
  }
  if (type === 'node' && item.source?.method) {
    const owner = item.source.component;
    const method = item.source.method;
    const reviewed = reviewedMethodSteps(owner,method);
    if (reviewed.length) {
      textBlock(root,'What happens',reviewed.map(x => x.step.what).join(' '));
      textBlock(root,'Why it happens',reviewed.map(x => x.step.why).join(' '));
    } else {
      textBlock(root,'What the source confirms',`This method belongs to ${owner.name}. The calls below are extracted from its source lines; its full business behavior has not been reviewed as a journey.`);
    }
    node('h3','','Calls and evidence',root);
    const calls = methodCalls(owner,method);
    if (calls.length) calls.forEach(call => {
      const row = node('div','call-row',null,root);
      node('span','',componentLabel(componentByName.get(call.target)||{name:call.target})+' · '+call.method+'()',row);
      sourceLink(row,call.ref);
    });
    else node('p','','No constructor-backed calls were indexed inside this method.',root);
    node('h3','','Source',root);
    sourceLink(root,{file:owner.ref.file,line:method.line,symbol:method.name});
    return;
  }
  baseRenderHow(root,type,item,component);
  if (component && !(type === 'node' && item.source?.method) && component.methods.length) {
    node('h3','','Methods and responsibilities',root);
    node('p','method-intro','Open a method to see reviewed journey steps and exact calls found on its source lines.',root);
    const list = node('div','method-list',null,root);
    component.methods.filter(m => m.name !== '__construct').slice(0,9).forEach(m => methodWork(list,component,m));
    if (component.methods.length > 10) node('p','',`The remaining methods are listed under Technical details.`,root);
  }
};

const baseRenderOverview = renderOverview;
renderOverview = function(root,type,item,component) {
  baseRenderOverview(root,type,item,component);
  if (!component || item.source?.method) return;
  const facts = node('div','component-facts',null,root);
  [
    [component.methods.length,'Methods declared'],
    [component.dependencies.length,'Direct calls indexed'],
    [linkedJourneys(component).length,'Related journeys'],
  ].forEach(([value,label]) => {
    const fact = node('div','component-fact',null,facts);
    node('strong','',value,fact);
    node('span','',label,fact);
  });
  node('p','fact-note','Counts describe this source snapshot, not runtime activity.',root);
};
