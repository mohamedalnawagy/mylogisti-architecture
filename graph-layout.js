// The source inventory stays in explorer.js. This file only arranges documented parts.
// Links added here are backed by a method signature or an existing source reference.
function buildGraphLayout() {
  const graph = buildGraph();
  if (state.view === 'overview') return layoutOverview(graph);
  if (state.view === 'domain') return layoutDomain(graph);
  if (state.view === 'flow') return layoutFlow(graph);
  if (state.view === 'component') return layoutComponent(graph);
  if (state.view === 'data') return layoutData(graph);
  if (state.view === 'background') return layoutBackground(graph);
  return graph;
}

function layoutOverview(graph) {
  const symbols={warehousing:'warehouse',clearance:'customs',transportation:'truck',inventory:'inventory',payments:'payment',communication:'message',identity:'users',catalog:'catalog',governance:'governance','boundary:database':'database','boundary:moyasar':'payment','boundary:delivery':'message'};
  const lanes = [
    {title:'Core services', ids:['warehousing','clearance','transportation']},
    {title:'Work around a service', ids:['inventory','payments','communication']},
    {title:'System boundaries', ids:['boundary:database','boundary:moyasar','boundary:delivery']},
    {title:'Shared foundations', ids:['identity','catalog','governance']},
  ];
  const byId = new Map(graph.nodes.map(n => [n.id,n]));
  graph.groups = [];
  lanes.forEach((lane,row) => {
    const y = 18 + row * 164;
    graph.groups.push({title:lane.title,x:24,y,w:1162,h:148});
    lane.ids.forEach((id,col) => {
      const n = byId.get(id);
      if (!n) return;
      n.x = 43 + col * 384;
      n.y = y + 36;
      n.w = 346;
      n.h = 98;
      n.icon = symbols[id]||n.icon;
      n.ordinal = row === 0 ? String(col + 1).padStart(2,'0') : null;
    });
  });
  // This verified notification link is still available on selection. Showing it
  // at rest would cross the payment node and obscure the main flow.
  graph.edges.forEach(e => { if (e.from === 'warehousing' && e.to === 'communication') e.revealOnSelect = true; });
  graph.width = 1210;
  graph.height = 690;
  return graph;
}

function layoutDomain(graph) {
  const relationshipLabel = (method,targetKind) => {
    const exact={checkAvailability:'checks available space',createCheckoutUrl:'prepares checkout',createInvoice:'requests an invoice',send:'sends an update',broadcast:'broadcasts an event'};
    if(exact[method])return exact[method];
    if(targetKind==='repository'){
      if(/^find|^get|^load|^list/.test(method))return 'reads stored data';
      if(/^create|^store/.test(method))return 'creates a record';
      if(/^update|^upsert/.test(method))return 'saves changes';
      if(/^delete|^destroy/.test(method))return 'deletes a record';
    }
    return 'calls '+method+'()';
  };
  const columns = [[],[],[]];
  graph.nodes.forEach(n => {
    const rank = ['controller','validation'].includes(n.kind) ? 0 : ['service','dto','contract'].includes(n.kind) ? 1 : 2;
    columns[rank].push(n);
  });
  columns[0].sort((a,b) => Number(b.kind === 'validation')-Number(a.kind === 'validation'));
  // Order each lane by confirmed calls from the lane before it. This reduces
  // crossings without claiming a call where the extractor found none.
  for (let rank = 1; rank < 3; rank++) {
    const previous = new Map(columns[rank-1].map((n,i) => [n.id,i]));
    columns[rank].sort((a,b) => {
      const weight = n => {
        const callers = graph.edges.filter(e => e.to === n.id && previous.has(e.from));
        return callers.length ? callers.reduce((sum,e) => sum + previous.get(e.from),0) / callers.length : 100;
      };
      return weight(a) - weight(b) || a.title.localeCompare(b.title);
    });
  }
  const labels = ['Requests and input checks','Business decisions','Records and persistence'];
  graph.groups = columns.map((items,col) => ({title:labels[col],x:20+col*392,y:22,w:368,h:Math.max(296,80+items.length*122)}));
  columns.forEach((items,col) => items.forEach((n,row) => {
    n.x = 36 + col*392;
    n.y = 76 + row*122;
    n.w = 336;
    n.h = 100;
    n.title = componentLabel(n.source);
    n.description = componentDescriptions[n.source.name] || indexedResponsibility(n.source) || n.description;
  }));
  // A FormRequest appears in a controller action signature. The signature is
  // verified; the execution order here follows Laravel's FormRequest behavior.
  for (const check of columns[0].filter(n => n.kind === 'validation')) {
    for (const handler of columns[0].filter(n => n.kind === 'controller')) {
      const method = handler.source.methods.find(m => m.signature.includes(check.source.name+' '));
      if (method) graph.edges.push({id:'form-request:'+check.id+':'+handler.id,from:check.id,to:handler.id,label:'checks input before '+method.name+'()',confidence:'Inferred',explanation:'The action signature requires this FormRequest. Its validation-before-action order follows Laravel FormRequest behavior; this graph does not trace the framework runtime.',ref:{file:handler.ref.file,line:method.line}});
    }
  }
  graph.edges.filter(edge=>edge.id.startsWith('dep:')).forEach(edge=>{
    const target=graph.nodes.find(n=>n.id===edge.to),method=edge.label.replace(/\(\)$/,'');
    edge.label=relationshipLabel(method,target?.kind);
  });
  graph.width = 1210;
  graph.height = Math.max(420,...graph.groups.map(g => g.y+g.h+22));
  return graph;
}

function layoutData(graph) {
  const meanings = {
    users:'Accounts that can sign in.',companies:'Organizations connected to service work.',
    warehouses:'Facilities offered for storage.',warehouse_bookings:'Requests to reserve warehouse space.',payments:'Amounts and payment state for related work.',
    clearance_requests:'Client requests for clearance work.',clearance_quotations:'Offers submitted for a clearance request.',clearance_bookings:'Clearance work linked to a client and company.',
    transportation_jobs:'Transport work requested by a client.',transportation_bids:'Company offers for transport jobs.',
    inventories:'Client stock items and their status.',inbounds:'Incoming stock movements for a booking.',outbounds:'Outgoing stock movements for a booking.',
    conversations:'Message threads between participants.',messages:'Messages in a conversation.',notifications:'Saved updates addressed to a user.',
  };
  const lanes = [
    ['People and companies','users','companies'],
    ['Warehouse bookings and payment','warehouses','warehouse_bookings','payments'],
    ['Customs clearance','clearance_requests','clearance_quotations','clearance_bookings'],
    ['Transportation','transportation_jobs','transportation_bids'],
    ['Inventory movements','inventories','inbounds','outbounds'],
    ['Messages and updates','conversations','messages','notifications'],
  ];
  const byId = new Map(graph.nodes.map(n => [n.id,n]));
  graph.groups = lanes.map((lane,row) => ({title:lane[0],x:24,y:20+row*150,w:1148,h:138}));
  const rowByTable = new Map(lanes.flatMap((lane,row) => lane.slice(1).map(name => ['table:'+name,row])));
  graph.edges.forEach(edge => {
    const distance = Math.abs((rowByTable.get(edge.from)??0)-(rowByTable.get(edge.to)??0));
    if (distance > 1) edge.revealOnSelect = true;
    const field=edge.label;
    edge.label=field+' field';
    edge.explanation='This link is inferred from the '+field+' field name. Open the record to inspect its migration constraints. A field name alone does not prove a database foreign key.';
  });
  lanes.forEach((lane,row) => lane.slice(1).forEach((name,col) => {
    const n = byId.get('table:'+name);
    if (!n) return;
    n.x = 42 + col*372;
    n.y = 54 + row*150;
    n.w = 338; n.h = 94;
    n.description = meanings[name]||null;
  }));
  graph.width = 1196;
  graph.height = 932;
  return graph;
}

function layoutBackground(graph) {
  const names = [
    ['Scheduled maintenance','ExpireTransportationBids','ExpireClearanceQuotations','CloseCompletedWarehouseBookings','NotifyUpcomingWarehouseBookings'],
    ['Live updates','UserNotificationService','NotificationCreated','ChatMessageDelivery','MessageSent'],
    ['Catalog and email','AppServiceProvider','AdminCatalogObserver','MailService'],
  ];
  const byName = new Map(graph.nodes.map(n => [n.source?.name,n]));
  graph.groups = names.map((lane,row) => ({title:lane[0],x:24,y:20+row*168,w:1148,h:150}));
  names.forEach((lane,row) => lane.slice(1).forEach((name,col) => {
    const n = byName.get(name);
    if (!n) return;
    n.x = 42 + col*284;
    n.y = 66 + row*168;
    n.w = 258; n.h = 92;
    n.description = n.source.summary;
  }));
  graph.width = 1196;
  graph.height = 544;
  return graph;
}

function layoutFlow(graph) {
  const steps = graph.nodes.filter(n => n.id.startsWith('step:'));
  const count = steps.length;
  const columns = 3;
  graph.groups = [];
  steps.forEach((n,i) => {
    const row = Math.floor(i/columns);
    const col = row%2 ? columns-1-i%columns : i%columns;
    n.x = 40 + col*378;
    n.y = 54 + row*132;
    n.w = 336;
    n.h = 104;
    n.ordinal = String(i+1).padStart(2,'0');
    const narrative=journeyCopy[state.flow]?.steps[i];
    n.title=narrative?.[0]||n.title;
    n.description=narrative?.[1]||n.source.step.what;
  });
  const branch = graph.nodes.find(n => n.id.startsWith('branch:'));
  if (branch) {
    const row = Math.ceil(count/columns);
    branch.x = 40 + (row%2 ? 2 : 0)*378;
    branch.y = 54 + row*132;
    branch.w = 336;
    branch.h = 104;
    branch.description=branch.source.branch.why;
  }
  graph.width = 1200;
  graph.height = 78 + (Math.ceil(count/columns)+(branch?1:0))*132;
  return graph;
}

function layoutComponent(graph) {
  const root = graph.nodes[0];
  if (!root) return graph;
  root.x = 36; root.y = 78; root.w = 352; root.h = 124;
  graph.groups = [
    {title:'The component',x:20,y:22,w:384,h:230},
    {title:'Methods declared here',x:430,y:22,w:748,h:Math.max(306,78+Math.ceil((graph.nodes.length-1)/2)*114)},
  ];
  graph.nodes.slice(1).forEach((n,i) => {
    n.x = 448 + (i%2)*362;
    n.y = 72 + Math.floor(i/2)*114;
    n.w = 332; n.h = 92;
    const calls = methodCalls(n.source.component,n.source.method);
    n.description = calls.length ? `Calls ${calls.slice(0,2).map(d => d.target+'.'+d.method+'()').join(' and ')}${calls.length>2?' and more':''}` : `Declared at line ${n.source.method.line}`;
  });
  graph.width = 1200;
  graph.height = Math.max(386,...graph.groups.map(g => g.y+g.h+24));
  return graph;
}

function methodCalls(component,method) {
  const methods = component.methods;
  const index = methods.indexOf(method);
  const next = methods[index+1]?.line ?? Infinity;
  return (component.dependencies||[]).filter(dep => dep.ref?.file === component.ref.file && dep.ref.line >= method.line && dep.ref.line < next);
}
