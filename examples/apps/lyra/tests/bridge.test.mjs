import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { build } from 'vite';
const bundle = await build({configFile:false,publicDir:false,logLevel:'silent',build:{write:false,minify:false,lib:{entry:new URL('../src/lib/bridge.ts',import.meta.url).pathname,formats:['cjs']}}});
const code=(Array.isArray(bundle)?bundle[0]:bundle).output.find(output=>output.type==='chunk').code;
function makeBridge(fetch) {
 const module={exports:{}};let request=0;
 vm.runInNewContext(code,{module,exports:module.exports,fetch,location:{hash:''},URLSearchParams,crypto:{randomUUID:()=>`test-${++request}`}});
 return module.exports;
}
const reply=value=>({ok:true,json:async()=>value});
const tick=()=>new Promise(resolve=>setImmediate(resolve));
test('a delayed read cannot roll back the next write version',async()=>{
 let reads=0,releaseRead;const writes=[];
 const bridge=makeBridge(async(url,options)=>{
  if(url==='/session')return reply({csrf:'test'});
  const {name,arguments:args}=JSON.parse(options.body);
  if(name==='lyra.shopping.get'){
   if(++reads===1)return reply({status:'ok',version:{epoch:1,revision:0}});
   return new Promise(resolve=>{releaseRead=()=>resolve(reply({status:'ok',version:{epoch:1,revision:0}}));});
  }
  writes.push(args);return reply({status:'committed',version:{epoch:1,revision:writes.length}});
 });
 await bridge.connect();const read=bridge.refresh();await tick();
 const write=bridge.write('lyra.shopping.update',{patch:{promoDismissed:true}});await tick();
 releaseRead();await Promise.all([read,write]);
 await bridge.write('lyra.shopping.update',{patch:{cookieDismissed:true}});
 assert.deepEqual(writes[1].expected_version,{epoch:1,revision:1});
});
for(const reset of [false,true])test(`refresh recovers an unconfirmed write ${reset?'across reset':'after its button disappears'}`,async()=>{
 let epoch=1,lost=2;const mutations=[];
 const bridge=makeBridge(async(url,options)=>{
  if(url==='/session')return reply({csrf:'test'});
  const {name,arguments:args}=JSON.parse(options.body);
  if(name==='lyra.shopping.get')return reply({status:'ok',version:{epoch,revision:0}});
  mutations.push({name,args});
  if(lost-->0)throw Error('lost response');
  if(args.expected_version.epoch!==epoch)return reply({status:'stale_version',version:{epoch,revision:0}});
  return reply({status:'committed',duplicate:mutations.length===3,version:{epoch,revision:1}});
 });
 await bridge.connect();await assert.rejects(bridge.write('lyra.shopping.update',{patch:{promoDismissed:true}}),/lost response/);
 if(reset)epoch=2;
 await bridge.refresh();assert.deepEqual(mutations[1],mutations[0]);assert.deepEqual(mutations[2],mutations[0]);
 const result=await bridge.write('lyra.shopping.update',{patch:{cookieDismissed:true}});assert.equal(result.status,'committed');
});
