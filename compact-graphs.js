// Reflow each active graph into the visible workspace before fitting the camera.
// A source inventory may be larger than one graph; its displayed subset remains
// disclosed by the existing coverage badge and complete inventory.
const compactBaseBuildGraphLayout=buildGraphLayout;
buildGraphLayout=function(){
  const graph=compactBaseBuildGraphLayout();
  if(state.view==='data')return graph;
  const mobile=(window.innerWidth||1440)<700;
  if(mobile&&state.view==='checks'){
    const w=164,h=112,gapX=14,gapY=12;
    const short={
      'Ask to reserve space':'The customer sends the warehouse, space type, quantity, duration, and start date.',
      'Check the booking details':'Checks the warehouse ID and required booking fields.'
    };
    graph.nodes.forEach((n,i)=>{n.x=12+(i%2)*(w+gapX);n.y=24+Math.floor(i/2)*(h+gapY);n.w=w;n.h=h;
      n.description=short[n.title]||String(n.description||'').split(/(?<=[.!?])\s+/)[0]});
    graph.groups=[];graph.width=376;graph.height=44+Math.ceil(graph.nodes.length/2)*(h+gapY);
    return graph;
  }
  if(mobile&&state.view==='background'){
    const w=164,h=80,gapX=14,gapY=8;
    graph.nodes.forEach((n,i)=>{n.x=12+(i%2)*(w+gapX);n.y=24+Math.floor(i/2)*(h+gapY);n.w=w;n.h=h;n.description=''});
    graph.groups=[];graph.width=376;graph.height=44+Math.ceil(graph.nodes.length/2)*(h+gapY);
    return graph;
  }
  if(state.view==='background'||state.view==='checks')return graph;
  if(state.view==='overview'&&mobile){
    const byId=new Map(graph.nodes.map(n=>[n.id,n]));
    const slots=[
      {id:'transportation'},{id:'clearance'},{id:'warehousing'},
      {id:'overview-cluster:accounts',title:'Accounts & payments',description:'Identity and payment records',icon:'users',children:['identity','payments']},
      {id:'overview-cluster:communication',title:'Messages & content',description:'Updates, catalog, and site content',icon:'message',children:['communication','catalog']},
      {id:'overview-cluster:platform',title:'Platform & boundaries',description:'Reviews, database, and external services',icon:'governance',children:['governance','boundary:database','boundary:moyasar','boundary:delivery']}
    ];
    graph.nodes=slots.map((slot,i)=>{
      const n=byId.get(slot.id)||{id:slot.id,title:slot.title,description:slot.description,icon:slot.icon,kind:'overview-cluster',
        source:{cluster:slot.children.map(id=>byId.get(id)).filter(Boolean)},ref:byId.get(slot.children[0])?.ref};
      n.x=12+(i%2)*178;n.y=22+Math.floor(i/2)*116;n.w=164;n.h=100;
      if(i<3)n.description=String(n.description||'').split('.')[0]+'.';
      return n;
    });
    graph.edges=[];graph.groups=[];graph.width=376;graph.height=382;
    return graph;
  }
  if(state.view==='overview')return graph;
  if(state.view==='domain'&&state.lifecycle){
    const columns=mobile?2:4,w=mobile?164:264,h=mobile?88:104,gapX=mobile?14:22,gapY=mobile?13:22;
    graph.nodes.forEach((n,i)=>{const row=Math.floor(i/columns),col=row%2?columns-1-i%columns:i%columns;
      n.x=(mobile?12:26)+col*(w+gapX);n.y=42+row*(h+gapY);n.w=w;n.h=h});
    graph.groups=[{title:'Separate requests and processes · follow the numbered steps',x:mobile?4:12,y:12,w:mobile?370:1180,h:58+Math.ceil(graph.nodes.length/columns)*(h+gapY)}];
    graph.width=mobile?376:1200;graph.height=graph.groups[0].h+28;
    return graph;
  }
  if(state.view==='domain'){
    const columns=mobile?2:4,w=mobile?164:270,h=mobile?80:100,gapX=mobile?14:20,gapY=mobile?8:16;
    const buckets=[
      ['Requests and input checks',graph.nodes.filter(n=>['controller','validation'].includes(n.kind))],
      ['Business decisions',graph.nodes.filter(n=>['service','dto','contract'].includes(n.kind))],
      ['Records and supporting work',graph.nodes.filter(n=>!['controller','validation','service','dto','contract'].includes(n.kind))]
    ];
    let y=12;graph.groups=[];
    buckets.forEach(([title,items])=>{if(!items.length)return;
      const rows=Math.ceil(items.length/columns),height=mobile?25+rows*(h+gapY):38+rows*(h+gapY);
      graph.groups.push({title,x:mobile?4:12,y,w:mobile?370:1180,h:height});
      items.forEach((n,i)=>{n.x=(mobile?12:26)+(i%columns)*(w+gapX);n.y=y+(mobile?23:32)+Math.floor(i/columns)*(h+gapY);n.w=w;n.h=h});
      y+=height+(mobile?7:12);
    });
    graph.width=mobile?376:1200;graph.height=y+12;
    const byId=new Map(graph.nodes.map(n=>[n.id,n]));
    graph.edges.forEach(e=>{const a=byId.get(e.from),b=byId.get(e.to);if(a&&b&&Math.abs(a.y-b.y)>260)e.revealOnSelect=true});
    return graph;
  }
  if(state.view==='flow'){
    const columns=mobile?2:3,w=mobile?164:332,h=mobile?84:106,gapX=mobile?14:26,gapY=mobile?12:24;
    graph.nodes.forEach((n,i)=>{const row=Math.floor(i/columns),col=row%2?columns-1-i%columns:i%columns;
      n.x=(mobile?12:28)+col*(w+gapX);n.y=30+row*(h+gapY);n.w=w;n.h=h});
    graph.groups=[];graph.width=mobile?376:1120;graph.height=54+Math.ceil(graph.nodes.length/columns)*(h+gapY);
    return graph;
  }
  if(state.view==='component'){
    const root=graph.nodes[0],methods=graph.nodes.slice(1),columns=mobile?2:3,w=mobile?164:338,h=mobile?76:92,gapX=mobile?14:23,gapY=mobile?8:13;
    if(!root)return graph;
    root.x=mobile?12:26;root.y=34;root.w=mobile?342:1090;root.h=mobile?88:100;
    const start=root.y+root.h+40;
    methods.forEach((n,i)=>{n.x=(mobile?12:26)+(i%columns)*(w+gapX);n.y=start+Math.floor(i/columns)*(h+gapY);n.w=w;n.h=h});
    graph.groups=[
      {title:'The component',x:mobile?4:12,y:12,w:mobile?370:1180,h:root.h+50},
      {title:'Methods defined here · declaration order is not execution order',x:mobile?4:12,y:start-20,w:mobile?370:1180,h:36+Math.ceil(methods.length/columns)*(h+gapY)}
    ];
    graph.width=mobile?376:1200;graph.height=start+Math.ceil(methods.length/columns)*(h+gapY)+24;
    graph.edges.forEach(e=>{if(e.id.startsWith('defines:'))e.revealOnSelect=true});
    return graph;
  }
  return graph;
};

const compactBaseRenderOverview=renderOverview;
renderOverview=function(root,type,item,component){
  if(type==='node'&&item.source?.cluster){
    textBlock(root,'What this group contains',item.description);
    node('p','coverage-note','This compact mobile map groups related areas. Every area remains available in the navigation and complete desktop overview.',root);
    return;
  }
  compactBaseRenderOverview(root,type,item,component);
};
const compactBaseRenderConnections=renderConnections;
renderConnections=function(root,type,item,component){
  if(type==='node'&&item.source?.cluster){
    node('h3','','Explore these parts',root);
    item.source.cluster.forEach(part=>relatedButton(root,part.title,part.description||'Source-backed system part',()=>{
      if(domainById.has(part.id)){closeDetail();setView('domain',part.id)}
      else openDetail({type:'node',item:part},null,{push:true});
    }));
    return;
  }
  compactBaseRenderConnections(root,type,item,component);
};
const compactBaseRenderGraph=renderGraph;
renderGraph=function(options){
  compactBaseRenderGraph(options);
  if(state.view==='overview'&&(window.innerWidth||1440)<700)
    document.querySelectorAll('.graph-node[data-kind="overview-cluster"] .node-eyebrow').forEach(el=>el.textContent='Shared work');
};

// Manual node positions belong to the layout in which they were dragged.
// A desktop position must not displace a compact node after a mobile resize.
const compactBaseViewKey=viewKey;
viewKey=function(){return compactBaseViewKey()+'@'+((window.innerWidth||1440)<700?'compact':'wide')};

// Fit the whole active graph. Layouts above keep node text readable instead of
// relying on a minimum zoom that silently crops lower rows.
fit=function(){
  const graph=state.graph;if(!graph)return;
  const rect=$('graphViewport').getBoundingClientRect(),margin=(window.innerWidth||1440)<700?14:32;
  state.scale=Math.min(1.08,(rect.width-2*margin)/graph.width,(rect.height-2*margin)/graph.height);
  state.tx=(rect.width-graph.width*state.scale)/2;
  state.ty=margin;
  applyViewport();
};

const compactBaseInstallEvents=installEvents;
installEvents=function(){
  compactBaseInstallEvents();
  const compactLimit=()=>state.view==='architecture'?1000:700;
  let narrow=(window.innerWidth||1440)<compactLimit();
  window.addEventListener('resize',()=>{
    const next=(window.innerWidth||1440)<compactLimit();
    if(next!==narrow){narrow=next;renderGraph();return}
    fit();
  });
  // Sidebar width changes keep the user's camera and selection. Real viewport
  // resizes above still fit or reflow the graph.
};
