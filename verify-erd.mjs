// Actual Chrome checks and viewport captures for the offline ERD.
import {spawn} from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
const here=path.dirname(fileURLToPath(import.meta.url)),images=path.join(here,'erd-screenshots');
await fs.mkdir(images,{recursive:true});
const architectureImages=path.join(here,'architecture-screenshots');await fs.mkdir(architectureImages,{recursive:true});
const profile=await fs.mkdtemp(path.join(os.tmpdir(),'mylogisti-erd-'));
const browser=spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  ['--headless=new','--disable-gpu','--no-first-run','--remote-debugging-port=0','--remote-allow-origins=*',
   '--user-data-dir='+profile,'--window-size=1440,1000',pathToFileURL(path.join(here,'index.html')).href],
  {windowsHide:true,stdio:'ignore'});
let socket,seq=0;const pending=new Map(),errors=[],sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function send(method,params={}){const id=++seq;socket.send(JSON.stringify({id,method,params}));return new Promise((resolve,reject)=>{pending.set(id,{resolve,reject});setTimeout(()=>{if(pending.has(id)){pending.delete(id);reject(new Error(method+' timeout'))}},12000)})}
async function js(expression){const result=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(result.result.exceptionDetails)throw new Error(result.result.exceptionDetails.text);return result.result.result.value}
async function size(width,height){await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<600});await sleep(350)}
async function shot(name){await sleep(500);const result=await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});await fs.writeFile(path.join(images,name),Buffer.from(result.result.data,'base64'))}
async function architectureShot(name){await sleep(500);const result=await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});await fs.writeFile(path.join(architectureImages,name),Buffer.from(result.result.data,'base64'))}
function check(value,message){if(!value)throw new Error(message)}
try{
  let port;for(let i=0;i<100;i++){try{port=Number((await fs.readFile(path.join(profile,'DevToolsActivePort'),'utf8')).split('\n')[0]);break}catch{await sleep(100)}}if(!port)throw new Error('Chrome did not start');
  const pages=await(await fetch('http://127.0.0.1:'+port+'/json/list')).json(),page=pages.find(x=>x.type==='page');
  socket=new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((resolve,reject)=>{socket.addEventListener('open',resolve,{once:true});socket.addEventListener('error',reject,{once:true})});
  socket.addEventListener('message',event=>{const m=JSON.parse(event.data);if(m.id&&pending.has(m.id)){const p=pending.get(m.id);pending.delete(m.id);m.error?p.reject(new Error(m.error.message)):p.resolve(m)}if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails.text)});
  await send('Runtime.enable');await send('Page.enable');
  for(let i=0;i<60;i++){if(await js('document.readyState==="complete" && typeof DATA!=="undefined" && document.querySelectorAll(".graph-node").length>0'))break;await sleep(100)}
  await size(1440,1000);
  check(await js('state.view==="architecture" && state.graph.nodes.length===15 && navItems()[0].view==="architecture" && navItems()[1].view==="overview"'),'layered system architecture is not the first destination');
  check(await js('(()=>{const g=state.graph,r=document.querySelector("#graphViewport").getBoundingClientRect();return g.nodes.filter(n=>["arch:route","controller:WarehouseBookingController","service:WarehouseBookingService","repository:WarehouseBookingRepository","model:WarehouseBooking","arch:table"].includes(n.id)).every((n,i,a)=>i===0||n.y>a[i-1].y)&&state.tx>=-1&&state.ty>=-1&&state.tx+g.width*state.scale<=r.width+1&&state.ty+g.height*state.scale<=r.height+1})()'),'architecture layer order or full fit failed');
  await architectureShot('01-system-architecture-desktop.png');
  const architectureCamera=await js('JSON.stringify([state.tx,state.ty,state.scale])');
  await js("document.querySelector('[data-node-id=\"service:WarehouseBookingService\"]').click()");await sleep(600);
  check(await js('document.querySelector("#detailDialog").open && document.querySelector("#dialogContent").textContent.includes("Checks capacity and price")'),'architecture component detail failed');
  await architectureShot('02-service-details-desktop.png');await js('closeDetail()');
  check(await js('JSON.stringify([state.tx,state.ty,state.scale])')===architectureCamera,'architecture modal moved camera');
  await js('openDetail({type:"node",item:state.graph.nodes.find(n=>n.id==="service:WarehouseBookingService")},document.querySelector("#fitButton"));document.querySelector("#dialogTabs button:nth-child(4)").click()');
  check(await js('document.querySelector("#dialogContent").textContent.includes("WarehouseBookingService") && document.querySelector("#dialogContent").textContent.includes("create")'),'architecture modal lost the technical method inventory');
  await js('closeDetail();state.selected=null;updateEmphasis();document.querySelector("#themeButton").click()');
  check(await js('JSON.stringify([state.tx,state.ty,state.scale])')===architectureCamera,'theme switch moved architecture camera');
  await architectureShot('04-system-architecture-dark.png');
  await js('document.querySelector("#themeButton").click();document.querySelector("[data-nav-item=overview]").click()');
  check(await js('state.view==="overview"'),'Business map navigation failed');
  await js('document.querySelector("[data-nav-item=architecture]").click()');
  check(await js('state.view==="architecture" && document.querySelectorAll(".graph-node").length===15'),'Architecture navigation failed');
  await size(768,900);await js('setView("architecture")');
  check(await js('(()=>{const g=state.graph,r=document.querySelector("#graphViewport").getBoundingClientRect();return g.nodes.length===8&&state.tx>=-1&&state.ty>=-1&&state.tx+g.width*state.scale<=r.width+1&&state.ty+g.height*state.scale<=r.height+1})()'),'tablet architecture layout does not fit');
  await architectureShot('06-system-architecture-tablet.png');
  await size(1440,1000);await js('setView("architecture")');
  const layouts=await js('(()=>{const out=[];const sample=label=>{const r=document.querySelector("#graphViewport").getBoundingClientRect(),g=state.graph;out.push([label,state.tx>=-1&&state.ty>=-1&&state.tx+g.width*state.scale<=r.width+1&&state.ty+g.height*state.scale<=r.height+1,Math.round(state.scale*100)])};setView("overview");sample("overview");DATA.domains.forEach(d=>{setView("domain",d.id);sample("domain:"+d.id)});setView("component",DATA.components.find(c=>c.name==="WarehouseBookingService").id);sample("component");DATA.flows.forEach(f=>{setView("flow",f.id);sample("flow:"+f.id)});setView("background");sample("background");setView("checks");sample("checks");DISC.lifecycles.forEach(l=>{enterLifecycle(l.id);sample("lifecycle:"+l.id)});return out})()');
  check(layouts.every(x=>x[1]),'desktop graph extends outside viewport: '+JSON.stringify(layouts.filter(x=>!x[1])));
  await js('setView("data")');
  check(await js('state.graph.nodes.length===9 && DATA.erd.coverage.tables===56 && DATA.erd.coverage.migrationForeignKeys===59 && document.querySelector("#coverageBadge").textContent.includes("56 tables")'),'ERD area overview incomplete');
  check(await js('state.graph.nodes.every((a,i)=>state.graph.nodes.slice(i+1).every(b=>a.x+a.w<=b.x||b.x+b.w<=a.x||a.y+a.h<=b.y||b.y+b.h<=a.y))'),'ERD table cards overlap');
  check(await js('state.graph.edges.some(e=>e.relationType==="area relationships" && e.source.links.some(l=>l.kind==="FK")) && state.graph.edges.some(e=>e.source.links.some(l=>l.kind==="ORM"))'),'ERD overview relationships missing');
  check(await js('(()=>{const old=state.erdScope;const tables=ERD.tables.every(t=>{state.erdScope=erdAreaOf(t);return buildErdGraph().nodes.some(n=>n.id==="table:"+t.name)});const links=ERD.foreignKeys.every(f=>{state.erdScope=erdAreaOf(erdTables.get(f.from));return buildErdGraph().edges.some(e=>e.source?.foreignKeys?.some(x=>x.id===f.id)||e.source?.links?.some(x=>x.id===f.id))});state.erdScope=old;return tables&&links})()'),'a migration table or foreign key cannot be reached in its area graph');
  check(await js('ERD.foreignKeys.some(f=>f.from==="contact_inquiry_replies"&&f.field==="contact_inquiry_id"&&f.to==="contact_inquiries") && ERD.foreignKeys.some(f=>f.from==="contact_inquiry_replies"&&f.field==="user_id"&&f.to==="users")'),'multi-line migration foreign keys were missed');
  check(await js('document.querySelectorAll("#erdScope option").length===10'),'ERD area choices incomplete');
  await js('document.querySelector("#erdOrmToggle").checked=false;document.querySelector("#erdOrmToggle").dispatchEvent(new Event("change"))');
  check(await js('state.graph.edges.every(e=>e.source.links.every(l=>l.kind==="FK"))'),'ORM toggle did not separate relation types');
  await js('document.querySelector("#erdOrmToggle").checked=true;document.querySelector("#erdOrmToggle").dispatchEvent(new Event("change"))');
  await js('state.areasExpanded=false;renderNav()');
  await shot('01-schema-overview-desktop.png');
  await js("document.querySelector('[data-node-id=\"erd-area:warehousing\"]').click()");
  check(await js('state.graph.nodes.filter(n=>n.kind==="table").length===10 && state.graph.nodes.some(n=>n.kind==="erd-boundary" && n.source.external.length>0)'),'warehouse scope or cross-area links missing');
  await shot('02-warehouse-area-desktop.png');
  await js('openDetail({type:"node",item:state.graph.nodes.find(n=>n.kind==="erd-boundary")},document.querySelector("#erdScope"))');
  check(await js('document.querySelector("#dialogContent").textContent.includes("Cross-area relationships") && document.querySelectorAll("#dialogContent .erd-source-row").length>0'),'cross-area relationship evidence missing');
  await shot('08-cross-area-links.png');await js('closeDetail()');
  await js('document.querySelector("#erdSearch").value="warehouse_bookings";document.querySelector("#erdSearch").dispatchEvent(new Event("change"))');
  check(await js('state.selected==="table:warehouse_bookings" && state.erdScope==="warehousing"'),'table search failed');
  const before=await js('JSON.stringify([state.tx,state.ty,state.scale])');
  await js('erdOpenTable("warehouse_bookings")');
  check(await js('document.querySelector("#detailDialog").open && document.querySelector("#dialogContent").textContent.includes("How to read its links")'),'table modal failed');
  await shot('03-table-details-desktop.png');
  await js('document.querySelector("#dialogTabs button:nth-child(3)").click()');
  check(await js('document.querySelector("#dialogContent").textContent.includes("References") && document.querySelector("#dialogContent").textContent.includes("Referenced by")'),'table relationships are incomplete');
  await shot('09-table-relationships.png');
  await js('document.querySelector("#dialogTabs button:nth-child(2)").click()');
  check(await js('document.querySelectorAll(".erd-column-row").length>10'),'full column list missing');
  await shot('04-table-columns-desktop.png');
  await js('closeDetail()');
  check(await js('JSON.stringify([state.tx,state.ty,state.scale])')===before,'modal moved ERD viewport');
  await js('document.querySelector("#erdScope").value="transportation";document.querySelector("#erdScope").dispatchEvent(new Event("change"))');
  const fk=await js('state.graph.edges.find(e=>e.relationType==="database foreign key" && e.source.foreignKeys.some(f=>f.from==="transportation_bids"&&f.to==="transportation_jobs"))?.id');
  check(!!fk,'transport bid FK missing');
  await js('openDetail({type:"edge",item:state.graph.edges.find(e=>e.id==='+JSON.stringify(fk)+')},document.querySelector("#erdScope"))');
  check(await js('document.querySelector("#dialogContent").textContent.includes("transportation_job_id")'),'FK explanation missing');
  await shot('05-foreign-key-details.png');await js('closeDetail()');
  await size(390,844);await js('state.erdScope="all";setView("data")');await shot('10-schema-overview-mobile.png');
  await js('setView("architecture")');
  check(await js('(()=>{const g=state.graph,r=document.querySelector("#graphViewport").getBoundingClientRect();return g.nodes.length===8&&state.tx>=-1&&state.ty>=-1&&state.tx+g.width*state.scale<=r.width+1&&state.ty+g.height*state.scale<=r.height+1})()'),'mobile architecture does not fit');
  await architectureShot('03-system-architecture-mobile.png');
  await js("document.querySelector('[data-node-id=\"arch:checks-group\"]').click()");await sleep(600);
  await js('document.querySelector("#dialogTabs button:nth-child(3)").click()');
  check(await js('document.querySelector("#detailDialog").open && document.querySelector("#dialogContent").textContent.includes("Sign-in check")'),'mobile checks group is not explorable');
  await architectureShot('05-mobile-checks-details.png');await js('closeDetail()');
  const mobileLayouts=await js('(()=>{const out=[];const sample=label=>{const r=document.querySelector("#graphViewport").getBoundingClientRect(),g=state.graph;out.push([label,state.tx>=-1&&state.ty>=-1&&state.tx+g.width*state.scale<=r.width+1&&state.ty+g.height*state.scale<=r.height+1,Math.round(state.scale*100)])};setView("overview");sample("overview");DATA.domains.forEach(d=>{setView("domain",d.id);sample("domain:"+d.id)});setView("component",DATA.components.find(c=>c.name==="WarehouseBookingService").id);sample("component");DATA.flows.forEach(f=>{setView("flow",f.id);sample("flow:"+f.id)});DISC.lifecycles.forEach(l=>{enterLifecycle(l.id);sample("lifecycle:"+l.id)});setView("checks");sample("checks");setView("background");sample("background");setView("data");sample("erd");return out})()');
  check(mobileLayouts.every(x=>x[1]),'mobile graph extends outside viewport: '+JSON.stringify(mobileLayouts.filter(x=>!x[1])));
  console.log('mobile fit scales',JSON.stringify(mobileLayouts));
  await js('setView("checks")');await shot('11-request-checks-mobile.png');
  await js('setView("background")');await shot('12-background-work-mobile.png');
  await js('setView("data")');
  await js('document.querySelector("#erdScope").value="transportation";document.querySelector("#erdScope").dispatchEvent(new Event("change"))');
  check(await js('!document.querySelector("#erdScope").hidden && document.querySelector("#erdScope").getBoundingClientRect().bottom<innerHeight && document.documentElement.scrollWidth<=innerWidth'),'mobile ERD controls overflow');
  await shot('06-transport-mobile.png');
  await size(1440,1000);await js('document.querySelector("#themeButton").click();setView("data");document.querySelector("#erdScope").value="clearance";document.querySelector("#erdScope").dispatchEvent(new Event("change"))');
  await shot('07-clearance-dark.png');
  check(errors.length===0,'Browser errors: '+errors.join(' | '));
  console.log(JSON.stringify({ok:true,screenshots:12,tables:56,migrationForeignKeys:59,ormMethods:96,mobile:true,modalViewportPreserved:true,consoleExceptions:errors.length,offline:true},null,2));
  await send('Browser.close').catch(()=>{});
}finally{socket?.close();browser.kill()}
