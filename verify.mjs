// Optional local browser check. The page itself runs from file:// with no app server.
import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const here=path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/,'$1'));
const chrome='C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const profile=await fs.mkdtemp(path.join(os.tmpdir(),'mylogisti-arch-'));
const browser=spawn(chrome,['--headless=new','--disable-gpu','--no-first-run','--remote-debugging-port=0','--remote-allow-origins=*',`--user-data-dir=${profile}`,'--window-size=1440,900',pathToFileURL(path.join(here,'index.html')).href],{windowsHide:true,stdio:'ignore'});
let ws,seq=0,pending=new Map(),errors=[];
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function send(method,params={}){let id=++seq;ws.send(JSON.stringify({id,method,params}));return new Promise((resolve,reject)=>{pending.set(id,{resolve,reject});setTimeout(()=>{if(pending.has(id)){pending.delete(id);reject(new Error(method+' timeout'))}},10000)})}
async function evalJS(expression){let r=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw new Error(r.exceptionDetails.text);return r.result.result.value}
try{
  let port;
  for(let i=0;i<100;i++){try{let t=(await fs.readFile(path.join(profile,'DevToolsActivePort'),'utf8')).split('\n');port=Number(t[0]);break}catch{await sleep(100)}}
  if(!port)throw new Error('Chrome did not start');
  let pages=await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  let page=pages.find(x=>x.type==='page');if(!page)throw new Error('No browser page');
  ws=new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((r,j)=>{ws.addEventListener('open',r,{once:true});ws.addEventListener('error',j,{once:true})});
  ws.addEventListener('message',ev=>{let m=JSON.parse(ev.data);if(m.id&&pending.has(m.id)){let p=pending.get(m.id);pending.delete(m.id);m.error?p.reject(new Error(m.error.message)):p.resolve(m)}if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails.text)});
  await send('Runtime.enable');await send('Page.enable');
  for(let i=0;i<60;i++){if(await evalJS('document.readyState === "complete" && document.querySelectorAll(".graph-node").length > 0'))break;await sleep(100)}
  const results={};
  const size=async(width,height)=>{await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<600});await sleep(220)};
  const screenshot=async name=>{let shot=await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});await fs.writeFile(path.join(here,name),Buffer.from(shot.result.data,'base64'))};
  await size(1920,1080);results.architectureInitial=await evalJS('state.view==="architecture" && document.querySelectorAll(".graph-node").length===15');await evalJS('setView("overview")');results.overviewNodes=await evalJS('document.querySelectorAll(".graph-node").length');await screenshot('overview-1920.png');
  await size(1440,900);await evalJS('setView("domain","warehousing")');results.domainNodes=await evalJS('document.querySelectorAll(".graph-node").length');
  results.viewportBefore=await evalJS('JSON.stringify([state.tx,state.ty,state.scale])');
  await evalJS('document.querySelector(".graph-node").click()');await sleep(560);results.modalOpen=await evalJS('document.querySelector("#detailDialog").open');
  results.viewportDuring=await evalJS('JSON.stringify([state.tx,state.ty,state.scale])');await screenshot('component-modal-1440.png');
  await evalJS('closeDetail()');results.viewportAfter=await evalJS('JSON.stringify([state.tx,state.ty,state.scale])');
  await size(1280,800);await evalJS('setView("flow","warehouse-booking");setStep(5)');results.flowSteps=await evalJS('document.querySelectorAll(".graph-node").length');await screenshot('journey-1280.png');
  await evalJS('document.querySelector("#branchSelect").value="capacity";document.querySelector("#branchSelect").dispatchEvent(new Event("change"))');results.failureBranch=await evalJS('state.graph.nodes.some(n=>n.id==="branch:capacity")');
  await size(768,900);await evalJS('setView("overview")');results.tabletOverflow=await evalJS('document.documentElement.scrollWidth > innerWidth');await screenshot('overview-768.png');
  await size(390,844);results.mobileOverflow=await evalJS('document.documentElement.scrollWidth > innerWidth');await screenshot('overview-390.png');
  await evalJS('document.querySelector(".graph-node").click()');await sleep(560);results.mobileModal=await evalJS('document.querySelector("#detailDialog").open');await screenshot('component-modal-390.png');
  await evalJS('closeDetail();document.querySelector("#searchInput").value="Moyasar";renderSearch()');results.searchResults=await evalJS('document.querySelectorAll("#searchResults button").length');
  await evalJS('document.querySelector("#themeButton").click()');results.dark=await evalJS('document.body.classList.contains("theme-dark")');
  await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});results.reducedMotion=await evalJS('matchMedia("(prefers-reduced-motion: reduce)").matches');
  results.ltr=await evalJS('document.documentElement.dir === "ltr"');results.noSidebar=await evalJS('!document.querySelector("aside")');
  if(errors.length)throw new Error('Browser exceptions: '+errors.join(' | '));
  if(!results.architectureInitial||results.overviewNodes<11||results.domainNodes<5||results.flowSteps!==5||!results.modalOpen||results.viewportBefore!==results.viewportDuring||results.viewportBefore!==results.viewportAfter||!results.failureBranch||results.searchResults<1||!results.dark||!results.reducedMotion||!results.ltr||!results.noSidebar||results.tabletOverflow||results.mobileOverflow||!results.mobileModal)throw new Error('Smoke assertion failed '+JSON.stringify(results));
  console.log(JSON.stringify({ok:true,results,exceptions:errors.length},null,2));
  await send('Browser.close').catch(()=>{});
}finally{
  ws?.close();browser.kill();
  await sleep(300);await fs.rm(profile,{recursive:true,force:true}).catch(()=>{});
}
