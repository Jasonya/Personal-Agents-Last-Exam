import { build } from 'vite';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
process.chdir(root);
await build({configFile:false, publicDir:false, build:{outDir:'domain',emptyOutDir:false,minify:false,lib:{entry:'src/business.ts',formats:['cjs'],fileName:()=> 'catalog.cjs'}}});
await build();
const files=[];
function visit(dir){for(const entry of fs.readdirSync(dir,{withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name))){const file=path.join(dir,entry.name);if(entry.isDirectory())visit(file);else files.push(file);}}
visit('src');visit('scripts');
files.push('package.json','package-lock.json','vite.config.ts','tsconfig.app.json','tsconfig.node.json','tsconfig.json','index.html');
const hash=files.sort().map(file=>({path:file,sha256:createHash('sha256').update(fs.readFileSync(file)).digest('hex')}));
fs.writeFileSync('build-manifest.json',JSON.stringify({schema:1,inputs:hash},null,2)+'\n');
