// Read-only AMC reference capture: navigate + screenshot only. No clicks, no forms.
const fs=await import('fs');const w=ms=>new Promise(r=>setTimeout(r,ms));
const list=await (await fetch('http://127.0.0.1:9334/json/list')).json();
const tab=list.find(t=>t.type==='page'&&t.url.includes('amctheatres'))||list.find(t=>t.type==='page');
const ws=new WebSocket(tab.webSocketDebuggerUrl);let id=0;const p={};
ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id&&p[m.id]){p[m.id](m.result||{error:m.error});delete p[m.id];}};
await new Promise(r=>ws.onopen=r);
const s=(method,params={})=>Promise.race([new Promise(r=>{const i=++id;p[i]=r;ws.send(JSON.stringify({id:i,method,params}));}),w(30000).then(()=>({timeout:true}))]);
const ev=async x=>(await s('Runtime.evaluate',{expression:x,returnByValue:true})).result?.value;
await s('Emulation.setDeviceMetricsOverride',{width:1280,height:900,deviceScaleFactor:1,mobile:false});
const steps=JSON.parse(process.argv[2]);const out=[];
for(const [name,urlIn] of steps){
  let url=urlIn;
  if(url==='FIRST_SHOWTIME'){url=await ev(`(()=>{const a=[...document.querySelectorAll('a[href*="/showtimes/"]')].map(a=>a.href).find(h=>/\\/showtimes\\/\\d+/.test(h));return a||''})()`);if(!url){out.push({name,error:'no showtime link'});continue;}}
  await s('Page.navigate',{url});await w(12000);
  await s('Runtime.evaluate',{expression:'window.scrollTo(0,1200)'});await w(2500);await s('Runtime.evaluate',{expression:'window.scrollTo(0,0)'});await w(3000);
  if(name==='amc-signin'){await ev(`[...document.querySelectorAll('button')].find(b=>/^sign in$/i.test(b.innerText.trim()))?.click()`);await w(5000);}
  
  const info=await ev(`JSON.stringify({title:document.title,url:location.href,text:document.body.innerText.slice(0,300).replace(/\\s+/g,' ')})`);
  const j=JSON.parse(info||'{}');const challenged=/just a moment|verify you are human|attention required|access denied|queue-it/i.test(j.title+' '+j.text);
  const sh=await s('Page.captureScreenshot',{format:'jpeg',quality:70});
  if(sh.data)fs.writeFileSync(`evid/ref/${name}.jpg`,Buffer.from(sh.data,'base64'));
  // the page itself at the same moment as the screenshot, so its layout can be measured (pale-env:gui-layout-compare)
  const mh=await s('Page.captureSnapshot',{format:'mhtml'});
  if(mh.data)fs.writeFileSync(`evid/ref/${name}.mhtml`,mh.data);
  const rec={name,requested:url,final:j.url,title:j.title,captured_at:new Date().toISOString(),challenged,text:j.text};out.push(rec);console.log(JSON.stringify(rec));
  await w(4000);
}
fs.writeFileSync('evid/ref/log-'+Date.now()+'.json',JSON.stringify(out,null,1));process.exit(0);
