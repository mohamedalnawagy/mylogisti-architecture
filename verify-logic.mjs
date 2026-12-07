// Logic smoke test with a small DOM stub. It does not replace visual browser testing.
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here=path.dirname(fileURLToPath(import.meta.url));
const html=fs.readFileSync(path.join(here,'index.html'),'utf8');
const script=html.match(/<script>([\s\S]*?)<\/script>/)?.[1];
if(!script)throw new Error('Embedded script missing');
if(html.includes('class="workspace-head"'))throw new Error('Old page introduction is still present');
if(!(html.indexOf('id="graphToolbar"')<html.indexOf('id="graphStage"')))throw new Error('Graph toolbar must sit directly before the canvas');
if(!html.includes('class="brand-logo"')||!html.includes('id="i-warehouse"')||!html.includes('id="i-truck"'))throw new Error('Visual role symbols missing');
const ids=new Map(),all=[];let viewportWidth=1120,viewportHeight=650;
class Element {
  constructor(tag='div'){this.tagName=tag.toUpperCase();this.children=[];this.dataset={};this.style={};this.attrs={};this.value='';this.hidden=false;this.open=false;this.scrollTop=0;this._text='';this._classes=new Set();this.events={};all.push(this);this.classList={add:x=>this._classes.add(x),remove:x=>this._classes.delete(x),contains:x=>this._classes.has(x),toggle:(x,force)=>{const on=force??!this._classes.has(x);on?this._classes.add(x):this._classes.delete(x);return on}}}
  set className(s){this._classes=new Set(String(s).split(/\s+/).filter(Boolean))}get className(){return [...this._classes].join(' ')}
  set textContent(s){this.children=[];this._text=String(s)}get textContent(){return this._text+this.children.map(c=>c.textContent||'').join('')}
  append(...x){this.children.push(...x)}prepend(...x){this.children.unshift(...x)}replaceChildren(...x){this.children=[...x];this._text=''}
  setAttribute(k,v){this.attrs[k]=String(v);if(k==='class')this.className=v}getAttribute(k){return this.attrs[k]}
  addEventListener(k,fn){(this.events[k]??=[]).push(fn)}focus(){document.activeElement=this}getClientRects(){return [1]}
  getBoundingClientRect(){return this===ids.get('graphViewport')?{width:viewportWidth,height:viewportHeight,left:0,top:0}:{width:900,height:600,left:0,top:0}}
  setPointerCapture(){this.captureCount=(this.captureCount||0)+1}closest(){return null}showModal(){this.open=true}close(){this.open=false;(this.events.close||[]).forEach(fn=>fn())}
  querySelector(sel){if(sel==='button')return this.children.find(c=>c.tagName==='BUTTON')||null;return null}
  querySelectorAll(){return this.children.filter(c=>c.tagName==='BUTTON')}
  click(){this.onclick?.();(this.events.click||[]).forEach(fn=>fn({target:this,stopPropagation(){}}))}
}
const document={activeElement:null,body:new Element('body'),createElement:tag=>new Element(tag),createElementNS:(_,tag)=>new Element(tag),createTextNode:s=>({textContent:String(s)}),getElementById:id=>{if(!ids.has(id))ids.set(id,new Element(id==='detailDialog'?'dialog':'div'));return ids.get(id)},querySelectorAll:sel=>sel==='.graph-node'?all.filter(e=>e.classList.contains('graph-node')):[],querySelector:sel=>{const id=sel.match(/^\[data-node-id="(.*)"\]$/);return id?all.find(x=>x.dataset.nodeId===id[1]):null},addEventListener(){}};
const needed=['appShell','menuButton','railToggle','railItems','versionBadge','navFlyout','flyoutList','flyoutTitle','closeFlyout','searchInput','searchResults','inventoryButton','themeButton','canvasButton','workspace','breadcrumbs','pageTitle','pageDescription','entryActions','exploreButton','journeyButton','freeButton','journeySelect','helpButton','keyButton','infoPanel','infoTitle','infoCopy','glossaryContent','closeInfo','graphLegend','legendTitle','legendContent','closeKey','viewLabel','typeFilter','clearButton','zoomOutButton','zoomLevel','zoomInButton','fitButton','resetButton','graphStage','graphViewport','graphWorld','groupLayer','edgeLayer','edgeGroup','nodeLayer','graphEmpty','emptyReset','graphHint','overviewShortcuts','shortcutList','systemStory','storyCounter','storyIcon','storyProgress','storyTitle','storyCopy','storyLinks','storyPrevious','storyNext','storyExit','storyCollapse','journeyDock','journeyGoal','journeyDecision','journeyTrace','journeyTraceContent','exitJourney','journeyCollapse','journeyCounter','journeyMode','journeyStepTitle','journeyComponent','journeyStepCopy','journeyContext','journeyStepDetails','previousButton','playButton','nextButton','restartButton','progressFill','speedSelect','branchSelect','detailDialog','dialogKicker','dialogTitle','dialogSubtitle','dialogBack','dialogClose','dialogTabs','dialogContent','dialogStatus','exploreInside'];needed.forEach(x=>document.getElementById(x));ids.get('speedSelect').value='1100';
for(const id of ['infoPanel','graphLegend','systemStory','journeyDock','overviewShortcuts'])ids.get(id).hidden=true;
const storage=new Map(),context=vm.createContext({document,window:{addEventListener(){}},localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},CSS:{escape:x=>x},requestAnimationFrame:fn=>fn(),setTimeout,clearTimeout,console});
vm.runInContext(script,context,{timeout:30000});const run=code=>vm.runInContext(code,context,{timeout:30000});const check=(x,message)=>{if(!x)throw new Error(message)};
check(run('state.view')==='architecture'&&run('state.graph.nodes.length')===15,'system architecture is the initial map');
check(run('navItems()[0].view')==='architecture'&&run('navItems()[1].view')==='overview','architecture and business map have distinct navigation');
check(run('state.graph.edges.filter(e=>e.id.startsWith("arch:")).length')>=15,'architecture relationships retain source references');
run('showSystemChapter(0)');
check(run('state.graph.nodes.length')>=11,'three pillars, shared areas, and system boundaries');
check(run('state.graph.nodes.find(n=>n.id==="warehousing").icon')==='warehouse','warehouse has a meaningful icon');
check(ids.get('pageTitle').textContent==='Understand the system','English overview');
check(run('state.guideMode')==='system'&&!ids.get('systemStory').hidden,'guided introduction starts');
check(ids.get('storyTitle').textContent==='People start and receive work','first chapter explains users');
check(ids.get('storyProgress').children.length===6,'guide progress shows six chapters');
ids.get('storyProgress').children[1].onclick();check(run('state.storyIndex')===1,'chapter progress navigates');
ids.get('storyCollapse').onclick();check(ids.get('systemStory').classList.contains('collapsed'),'system story collapses');ids.get('storyCollapse').onclick();
ids.get('helpButton').onclick();check(!ids.get('infoPanel').hidden&&ids.get('glossaryContent').textContent.includes('Middleware'),'context help and glossary');ids.get('closeInfo').onclick();
run('showSystemChapter(2)');check(run('state.view')==='checks'&&ids.get('storyTitle').textContent==='Requests meet their checks','checks chapter and graph stay together');
run('showSystemChapter(3)');check(run('state.view')==='overview'&&run('state.storyTargets.includes("transportation")&&state.storyTargets.includes("clearance")&&state.storyTargets.includes("warehousing")'),'handoff chapter highlights all three pillars');
run('showSystemChapter(4)');check(run('state.view')==='data'&&run('state.storyTargets.includes("erd-area:warehousing")'),'record chapter highlights stored data');
run('enterRequestGuide("warehouse-booking")');check(run('state.view')==='flow'&&ids.get('journeyGoal').textContent.includes('Reserve warehouse space')&&run('state.storyLevel')==='business','journey begins with an actor and goal');
run('state.branch="capacity";setStep(5)');check(ids.get('journeyDecision').textContent.includes('Can this warehouse supply the requested space?'),'failure decision has a question');
check(ids.get('journeyTraceContent').textContent.includes('WarehouseBookingService.php'),'technical trace links to reviewed source');
run('setStep(6)');check(ids.get('journeyContext').textContent.includes('No booking or payment record is committed'),'selected failure has its own terminal result');
run('exitGuide();setView("overview")');check(ids.get('systemStory').hidden&&ids.get('journeyDock').hidden,'guide exits without overlay');
const areaButton=document.querySelector('[data-node-id="warehousing"]');
areaButton.events.click[0]({detail:1,stopPropagation(){}});
areaButton.events.click[0]({detail:2,stopPropagation(){}});
check(ids.get('detailDialog').open&&run('state.activeTab')==='how-it-works'&&run('state.view')==='overview','overview double-click opens detail modal');
run('state.activeTab="overview";renderModalContent()');check(ids.get('dialogContent').textContent.includes('A client requests space for a quantity and period'),'business area explains real user work');
run('state.activeTab="technical-details";renderModalContent()');check(ids.get('dialogContent').textContent.includes('Representative routes')&&ids.get('dialogContent').textContent.includes('warehouse_bookings'),'business area exposes indexed technical evidence');
run('closeDetail()');
run('setView("domain","warehousing")');check(run('state.graph.nodes.length')>=8,'area nodes');
check(run('state.graph.edges.some(e=>e.id.startsWith("form-request:")&&e.confidence==="Inferred")'),'signature-backed input check');
const before=run('({tx:state.tx,ty:state.ty,scale:state.scale})');
run('openDetail({type:"component",item:componentByName.get("WarehouseBookingService")},document.getElementById("inventoryButton"))');
check(ids.get('detailDialog').open,'modal opens');check(ids.get('dialogTitle').textContent==='Booking decisions','friendly modal title');
check(ids.get('dialogSubtitle').textContent==='In Warehousing & Storage'&&ids.get('dialogContent').textContent.includes('Checks capacity and price'),'business purpose comes before implementation');
check(run('state.tx')===before.tx&&run('state.ty')===before.ty&&run('state.scale')===before.scale,'modal preserved viewport');
run('state.activeTab="technical-details";renderModalContent()');check(ids.get('dialogContent').textContent.includes('WarehouseBookingService'),'technical details');
run('state.activeTab="how-it-works";renderModalContent()');check(ids.get('dialogContent').textContent.includes('What this part can do'),'component processing section');
run('closeDetail()');check(!ids.get('detailDialog').open,'modal closes');
check(run('new Set(DATA.components.map(c=>c.summary)).size')>350,'component-specific source summaries');
const serviceButton=document.querySelector('[data-node-id="service:WarehouseBookingService"]');
serviceButton.events.click[0]({detail:1,stopPropagation(){}});
serviceButton.events.click[0]({detail:2,stopPropagation(){}});
check(ids.get('detailDialog').open&&run('state.activeTab')==='how-it-works','two clicks open the deep modal');
serviceButton.events.dblclick[0]({preventDefault(){},stopPropagation(){}});
check(ids.get('detailDialog').open&&run('state.activeTab')==='how-it-works','native double-click leaves deep modal open');
run('closeDetail()');
run('openNodeDeep(state.graph.nodes.find(n=>n.source?.name==="WarehouseBookingService"),document.getElementById("inventoryButton"))');
check(ids.get('detailDialog').open&&run('state.activeTab')==='how-it-works','double-click opens deeper details');
check(run('state.tx')===before.tx&&run('state.ty')===before.ty&&run('state.scale')===before.scale,'deep modal preserves viewport');
run('closeDetail()');
const viewport=ids.get('graphViewport'),captureBefore=viewport.captureCount||0;
viewport.events.pointerdown[0]({button:0,pointerId:7,clientX:100,clientY:100,target:{closest:()=>serviceButton}});
check((viewport.captureCount||0)===captureBefore,'press does not steal node clicks');
viewport.events.pointermove[0]({pointerId:7,clientX:108,clientY:100});
check(viewport.captureCount===captureBefore+1,'drag captures pointer after movement');
viewport.events.pointerup[0]({pointerId:7});
run('queueNodeDetail(state.graph.nodes.find(n=>n.source?.name==="WarehouseBookingService"),document.getElementById("inventoryButton"))');
await new Promise(resolve=>setTimeout(resolve,560));
check(ids.get('detailDialog').open&&run('state.activeTab')==='overview','single click opens overview');
run('closeDetail()');
run('setView("component","service:WarehouseBookingService")');check(run('state.graph.nodes.length')>2,'internal graph');
run('setView("flow","warehouse-booking")');check(run('state.graph.nodes.length')===5,'business chapter graph');run('setStep(5)');check(ids.get('journeyCounter').textContent==='Chapter 3 of 5','chapter control');
const flowViewport=run('({tx:state.tx,ty:state.ty,scale:state.scale,step:state.step})');
run('openDetail({type:"node",item:state.graph.nodes.find(n=>n.id==="chapter:2")},document.getElementById("journeyStepDetails"))');
check(ids.get('detailDialog').open,'journey component detail opens');run('closeDetail()');
check(run('state.step')===flowViewport.step&&run('state.tx')===flowViewport.tx&&run('state.ty')===flowViewport.ty&&run('state.scale')===flowViewport.scale,'journey modal preserves step and viewport');
check(run('state.graph.nodes[3].x===state.graph.nodes[2].x'),'chapter path reads vertically');
run('state.branch="capacity";renderGraph({fitView:false})');check(run('state.graph.nodes.some(n=>n.id==="branch:capacity")&&!state.graph.nodes.some(n=>n.id==="chapter:4")'),'terminal failure removes later chapters');
ids.get('searchInput').value='Moyasar';run('renderSearch()');check(ids.get('searchResults').children.length>0,'search');
run('setView("data")');check(run('state.graph.nodes.length')===9&&run('DATA.erd.tables.length')===56,'complete ERD area overview');check(run('state.graph.edges.some(e=>e.relationType==="area relationships"&&e.source.links.some(l=>l.kind==="FK"))'),'ERD overview retains verified links');check(ids.get('legendContent').textContent.includes('migration foreign key'),'ERD has its own legend');run('setView("background")');check(run('state.graph.edges.length')>0&&run('state.graph.groups.length')===3,'grouped background links');
for(const [screen,graphWidth,graphHeight] of [[1920,1800,720],[1440,1320,620],[1280,1160,570],[768,680,540],[390,372,500]]){
  viewportWidth=graphWidth;viewportHeight=graphHeight;context.window.innerWidth=screen;run('setView("architecture")');
  check(run('state.tx>=-1&&state.ty>=-1&&state.tx+state.graph.width*state.scale<='+viewportWidth+'+1&&state.ty+state.graph.height*state.scale<='+viewportHeight+'+1'),`architecture fit at ${screen}`);
  run('setView("overview")');
  check(run('state.tx>=-1&&state.ty>=-1&&state.tx+state.graph.width*state.scale<='+viewportWidth+'+1&&state.ty+state.graph.height*state.scale<='+viewportHeight+'+1'),`full graph fit at ${screen}`);
  const layout=run('state.graph.nodes.map(n=>({id:n.id,x:n.x,y:n.y,w:n.w,h:n.h}))');
  for(let i=0;i<layout.length;i++)for(let j=i+1;j<layout.length;j++){
    const a=layout[i],b=layout[j],overlap=a.x<b.x+b.w&&a.x+a.w>b.x&&a.y<b.y+b.h&&a.y+a.h>b.y;
    check(!overlap,`overlapping nodes ${a.id}, ${b.id} at ${screen}`);
  }
}
run('state.positions.clear()');
for(const [view,id] of [['architecture',null],['domain','warehousing'],['domain','clearance'],['flow','warehouse-booking'],['component','service:WarehouseBookingService'],['data',null],['background',null]]){
  run(id?`setView("${view}","${id}")`:`setView("${view}")`);
  const layout=run('state.graph.nodes.map(n=>({id:n.id,x:n.x,y:n.y,w:n.w,h:n.h}))');
  for(let i=0;i<layout.length;i++)for(let j=i+1;j<layout.length;j++){
    const a=layout[i],b=layout[j];
    check(!(a.x<b.x+b.w&&a.x+a.w>b.x&&a.y<b.y+b.h&&a.y+a.h>b.y),`overlapping ${view} nodes ${a.id} (${a.x},${a.y},${a.w},${a.h}), ${b.id} (${b.x},${b.y},${b.w},${b.h})`);
  }
}
console.log('Architecture Explorer logic passed: content depth, source trace, compact structure, system chapters, guided request, modal viewport, search, and five viewport geometries');
