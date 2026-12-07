'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {start}=require('./server.cjs');
const {Client}=require('../client.cjs');
const {spawn}=require('node:child_process');
const {once}=require('node:events');
test('business web boundary: session, origin, fixed role, no hidden files, policy and persisted state',async()=>{
  const stateDir=fs.mkdtempSync(path.join(os.tmpdir(),'pale-web-boundary-'));let host;
  try{
    host=await start({app:'notes',stateDir});
    const post=(route,body,headers={})=>fetch(host.url+route,{method:'POST',headers:{Origin:host.url,'Content-Type':'application/json',...headers},body:JSON.stringify(body)});
    assert.equal((await fetch(host.url+'/api/tools')).status,401);
    assert.equal((await post('/session',{token:'wrong'})).status,403);
    const login=await post('/session',{token:new URLSearchParams(host.accessUrl.split('#')[1]).get('access')});
    assert.equal(login.status,200);const cookie=login.headers.get('set-cookie').split(';')[0],{csrf}=await login.json();
    const headers={Cookie:cookie,'X-Pale-CSRF':csrf};
    assert.equal((await post('/api/call',{name:'notes.list',arguments:{}},{Cookie:cookie})).status,403);
    assert.equal((await post('/api/call',{name:'notes.list',arguments:{}},{...headers,Origin:'https://untrusted.invalid'})).status,403);
    for(const name of ['env.snapshot','env.reset','env.load_seed','env.apply_event'])assert.equal((await post('/api/call',{name,arguments:{}},headers)).status,403);
    assert.equal((await post('/api/call',{name:'notes.list',arguments:{},role:'infra'},headers)).status,400);
    for(const route of ['/api/infra/notes','/fixtures/minimal.json','/.state/web-demo/notes.json','/src/operations.cjs'])assert.equal((await fetch(host.url+route,{headers:{Cookie:cookie}})).status,404);
    const listed=await (await post('/api/call',{name:'notes.list',arguments:{}},headers)).json();
    const args={title:'Browser boundary note',expected_version:listed.version,request_id:'web-test'};
    const written=await (await post('/api/call',{name:'notes.create',arguments:args},headers)).json();
    assert.equal(written.status,'committed');
    assert.equal((await (await post('/api/call',{name:'notes.create',arguments:args},headers)).json()).duplicate,true);
    assert.equal((await (await post('/api/call',{name:'notes.create',arguments:{...args,title:'Stale',request_id:'different'}},headers)).json()).status,'stale_version');
    await host.close();host=null;
    host=await start({app:'notes',stateDir,profile:'scenario'});
    // Restart cannot reset state or silently replace the existing profile.
    const r=await host.client.call('notes.list');
    assert.ok(r.items.some(x=>x.title==='Browser boundary note'));
    await host.close();host=null;
    host=await start({app:'notes',stateDir,run:'restricted',profile:'scenario'});
    const denied=await host.client.call('notes.create',{title:'Forbidden',expected_version:(await host.client.call('notes.list')).version,request_id:'deny'});
    assert.equal(denied.status,'permission_denied');
  }finally{await host?.close();fs.rmSync(stateDir,{recursive:true,force:true});}
});

test('interrupted initializer restarts without a web lock or policy reset', {timeout:15000}, async()=>{
  const stateDir=fs.mkdtempSync(path.join(os.tmpdir(),'pale-web-interrupted-'));
  const options={app:'notes',run:'interrupted',stateDir,profile:'scenario'};
  let child,host;
  try{
    // Stop after Core has initialized, before the Web Host finishes startup.
    // The old Host left its web-init directory behind at this exact point.
    const script=`
      const {Client}=require(${JSON.stringify(require.resolve('../client.cjs'))});
      const initialize=Client.prototype.initialize;
      Client.prototype.initialize=async function(){
        const result=await initialize.call(this);
        if(this.clientName==='pale-web-initializer'){
          process.send('initialized');
          await new Promise(()=>{});
        }
        return result;
      };
      require(${JSON.stringify(require.resolve('./server.cjs'))}).start(${JSON.stringify(options)}).catch(e=>{console.error(e);process.exit(1);});
    `;
    child=spawn(process.execPath,['-e',script],{stdio:['ignore','ignore','pipe','ipc']});
    const initialized=await Promise.race([
      once(child,'message',{signal:AbortSignal.timeout(5000)}),
      once(child,'exit').then(([code,signal])=>{throw Error('Initializer exited early: '+code+' '+signal);})
    ]);
    assert.equal(initialized[0],'initialized');
    const exited=once(child,'exit');child.kill('SIGKILL');await exited;
    const stateFile=path.join(stateDir,options.run,'notes.json');
    const before=fs.readFileSync(stateFile,'utf8');
    assert.equal(JSON.parse(before).profile,'scenario');
    host=await start({...options,profile:'sandbox'});
    assert.equal(fs.readFileSync(stateFile,'utf8'),before);
    assert.equal((await host.client.call('notes.create',{title:'Denied',request_id:'no-escalation',expected_version:{epoch:1,revision:0}})).status,'permission_denied');
    assert.equal(fs.existsSync(path.join(stateDir,options.run,'notes.web-init')),false);
  }finally{
    if(child && child.exitCode===null && child.signalCode===null){const exited=once(child,'exit');child.kill('SIGKILL');await exited;}
    await host?.close();fs.rmSync(stateDir,{recursive:true,force:true});
  }
});

test('concurrent Hosts initialize once and ignore obsolete web-init directories',async()=>{
  const stateDir=fs.mkdtempSync(path.join(os.tmpdir(),'pale-web-concurrent-'));
  const options={app:'notes',run:'concurrent',stateDir};
  const obsolete=path.join(stateDir,options.run,'notes.web-init');
  fs.mkdirSync(obsolete,{recursive:true});
  let hosts=[];
  try{
    const results=await Promise.allSettled(['sandbox','scenario'].map(profile=>start({...options,profile})));
    hosts=results.filter(r=>r.status==='fulfilled').map(r=>r.value);
    for(const result of results)assert.equal(result.status,'fulfilled',result.reason?.stack);
    const state=JSON.parse(fs.readFileSync(path.join(stateDir,options.run,'notes.json')));
    assert.equal(state.epoch,1);assert.equal(state.revision,0);
    assert.ok(['sandbox','scenario'].includes(state.profile));
    assert.equal(state.audit.some(row=>row.tool==='env.reset'),false);
    const lists=await Promise.all(hosts.map(h=>h.client.request('tools/list')));
    assert.deepEqual(lists[0].result,lists[1].result);
    assert.equal(fs.existsSync(obsolete),true,'Do not delete unknown existing lock directories');
  }finally{await Promise.all(hosts.map(h=>h.close()));fs.rmSync(stateDir,{recursive:true,force:true});}
});

test('initial-profile remains a trusted Infra-only startup option',async()=>{
  const stateDir=fs.mkdtempSync(path.join(os.tmpdir(),'pale-web-profile-'));
  try{
    for(const [role,initialProfile] of [['agent','sandbox'],['infra','unknown']]){
      const client=new Client('mail',role,'invalid-profile',stateDir,'invalid-profile-test',{initialProfile});
      try{await assert.rejects(client.initialize(),/Initial profile requires Infra/);}
      finally{await client.close();}
    }
    assert.equal(fs.existsSync(path.join(stateDir,'invalid-profile','mail.json')),false);
  }finally{fs.rmSync(stateDir,{recursive:true,force:true});}
});

test('declared static root, public files and SPA fallback stay inside those trees',async()=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'pale-web-static-'));
  const appDir=path.join(dir,'notes');
  fs.cpSync(path.join(__dirname,'../../apps/notes'),appDir,{recursive:true});
  const guiPath=path.join(appDir,'contribution/gui.json');
  const gui=JSON.parse(fs.readFileSync(guiPath,'utf8'));
  const web=gui.extensions.find(e=>e.namespace==='pale.web').data;
  Object.assign(web,{style:'gui/extra.css',icon:'public/favicon.svg',root:'dist',public:'public',spa:true});
  fs.writeFileSync(guiPath,JSON.stringify(gui,null,2)+'\n');
  fs.mkdirSync(path.join(appDir,'dist/assets'),{recursive:true});
  fs.mkdirSync(path.join(appDir,'public'),{recursive:true});
  fs.writeFileSync(path.join(appDir,'dist/index.html'),'<!doctype html><title>built</title>');
  fs.writeFileSync(path.join(appDir,'dist/assets/app.js'),'built-script');
  fs.writeFileSync(path.join(appDir,'dist/download'),'opaque-static-file');
  fs.writeFileSync(path.join(appDir,'public/poster.txt'),'poster');
  fs.writeFileSync(path.join(appDir,'public/favicon.svg'),'<svg xmlns="http://www.w3.org/2000/svg"></svg>');
  fs.writeFileSync(path.join(appDir,'gui/extra.css'),'body{color:black}');
  fs.writeFileSync(path.join(appDir,'secret.txt'),'secret');
  fs.writeFileSync(path.join(appDir,'secret.html'),'private-html-secret');
  fs.writeFileSync(path.join(dir,'outside-app.html'),'outside-html-secret');
  fs.symlinkSync(path.join(appDir,'secret.html'),path.join(appDir,'dist/leak.html'));
  fs.writeFileSync(path.join(dir,'outside-app.txt'),'outside-app-secret');
  fs.symlinkSync(path.join(appDir,'secret.txt'),path.join(appDir,'dist/leak.txt'));
  fs.symlinkSync(path.join(dir,'outside-app.txt'),path.join(appDir,'public/outside.txt'));
  fs.symlinkSync(dir,path.join(appDir,'dist/escape'));
  fs.symlinkSync(path.join(appDir,'dist/assets/app.js'),path.join(appDir,'dist/assets/alias.js'));
  fs.mkdirSync(path.join(appDir,'dist/api'),{recursive:true});
  fs.writeFileSync(path.join(appDir,'dist/api/tools'),'must-not-shadow-api');
  for(const name of ['session','shared']){
    fs.mkdirSync(path.join(appDir,'public',name),{recursive:true});
    fs.writeFileSync(path.join(appDir,'public',name,'unknown'),'must-not-shadow-host');
  }
  fs.writeFileSync(path.join(dir,'registry.json'),JSON.stringify({schema_version:1,initial_time:'2026-11-18T09:00:00-08:00',apps:[{app_id:'notes',version:'1.0.0',path:'notes'}]},null,2)+'\n');
  const stateDir=path.join(dir,'state');
  let host;
  try{
    host=await start({app:'notes',registry:path.join(dir,'registry.json'),run:'static-root',stateDir});
    const get=route=>fetch(host.url+route);
    const script=await get('/assets/app.js');
    assert.equal(script.status,200);
    assert.match(script.headers.get('content-type'),/^text\/javascript/);
    assert.equal(await script.text(),'built-script');
    assert.equal(await (await get('/assets/alias.js')).text(),'built-script');
    const poster=await get('/poster.txt');
    assert.equal(poster.status,200);
    assert.equal(await poster.text(),'poster');
    const route=await get('/showtimes/evening');
    assert.equal(route.status,200);
    assert.match(route.headers.get('content-type'),/^text\/html/);
    assert.equal(await route.text(),'<!doctype html><title>built</title>');
    // Reloading an App date/filter route serves the document without interpreting its query.
    for(const route of ['/showtimes/evening?date=2026-12-03','/index.html?date=2026-12-03']){
      const response=await get(route);assert.equal(response.status,200,route);
      assert.match(response.headers.get('content-type'),/^text\/html/);
      assert.equal(await response.text(),'<!doctype html><title>built</title>');
    }
    assert.equal((await get('/?date=2026-12-03')).status,200);
    // Allowing document queries must still apply the same publication/confinement checks.
    for(const route of ['/leak.html?date=x','/escape/outside-app.html?date=x','/%2e%2e%2fsecret.html?date=x']){
      const response=await get(route);assert.notEqual(response.status,200,route);
      assert.doesNotMatch(await response.text(),/private-html-secret|outside-html-secret/,route);
    }
    for(const route of ['/assets/app.js?v=1','/assets/app%2ejs?v=1','/download?v=1','/poster.txt?v=1','/app.js?v=1','/style.css?v=1','/favicon.svg?v=1'])assert.equal((await get(route)).status,403,route);
    assert.equal((await fetch(host.url+'/showtimes/evening?date=2026-12-03',{headers:{Origin:'https://untrusted.invalid'}})).status,403);
    assert.equal((await fetch(host.url+'/showtimes/evening?date=2026-12-03',{method:'POST',headers:{Origin:host.url,'Content-Type':'application/json'},body:'{}'})).status,403);
    assert.equal((await get('/missing.js')).status,401);
    const escaped=await get('/%2e%2e/secret.txt');
    assert.notEqual(escaped.status,200);
    assert.notEqual(await escaped.text(),'secret');
    for(const route of ['/leak.txt','/outside.txt','/escape/outside-app.txt']){
      const response=await get(route);
      assert.notEqual(response.status,200,route);
      assert.doesNotMatch(await response.text(),/secret/,route);
    }
    // Static files and SPA fallback must not intercept authenticated Host APIs.
    assert.equal((await get('/api/tools')).status,401);
    const login=await fetch(host.url+'/session',{method:'POST',headers:{Origin:host.url,'Content-Type':'application/json'},body:JSON.stringify({token:new URLSearchParams(host.accessUrl.split('#')[1]).get('access')})});
    assert.equal(login.status,200);
    const cookie=login.headers.get('set-cookie').split(';')[0];
    const tools=await fetch(host.url+'/api/tools',{headers:{Cookie:cookie}});
    assert.equal(tools.status,200);
    assert.match(tools.headers.get('content-type'),/^application\/json/);
    assert.ok((await tools.json()).tools.some(tool=>tool.name==='notes.list'));
    for(const route of ['/api/tools?date=x','/api/call?date=x','/session?date=x','/session/unknown?date=x','/shared/client.js?date=x','/a%70i/tools?date=x','/api%2ftools?date=x']){
      assert.equal((await get(route)).status,403,route);
      assert.equal((await fetch(host.url+route,{headers:{Cookie:cookie}})).status,403,route);
    }
    assert.equal((await fetch(host.url+'/session?date=x',{method:'POST',headers:{Origin:host.url,'Content-Type':'application/json'},body:JSON.stringify({token:new URLSearchParams(host.accessUrl.split('#')[1]).get('access')})})).status,403);
    assert.equal((await fetch(host.url+'/api/call?date=x',{method:'POST',headers:{Origin:host.url,'Content-Type':'application/json',Cookie:cookie,'X-Pale-CSRF':(await login.json()).csrf},body:JSON.stringify({name:'notes.list',arguments:{}})})).status,403);
    for(const route of ['/api/unknown','/session/unknown','/shared/unknown','/a%70i/tools','/api%2ftools']){
      assert.equal((await get(route)).status,401,route);
      assert.equal((await fetch(host.url+route,{headers:{Cookie:cookie}})).status,404,route);
    }
    assert.equal(await (await get('/style.css')).text(),'body{color:black}');
    assert.match(await (await get('/favicon.svg')).text(),/<svg/);
    const home=await get('/');
    assert.equal(home.status,200);
    assert.match(await home.text(),/Notes/);
  }finally{await host?.close();fs.rmSync(dir,{recursive:true,force:true});}
});
