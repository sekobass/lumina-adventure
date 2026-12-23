import {build} from 'esbuild';
import {readFile,writeFile,mkdir,readdir,cp,rm} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const out=path.join(root,'dist','offline');
const mime={'.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.gif':'image/gif','.avif':'image/avif'};
async function walk(dir){const a=[];for(const e of await readdir(dir,{withFileTypes:true})){const p=path.join(dir,e.name);if(e.isDirectory())a.push(...await walk(p));else if(e.isFile())a.push(p);}return a;}
const assets=Object.create(null);
for(const p of await walk(path.join(root,'lumina_assets'))){
 const type=mime[path.extname(p).toLowerCase()];if(!type)continue;
 const key=path.relative(path.join(root,'lumina_assets'),p).split(path.sep).join('/');
 assets[key]='data:'+type+';base64,'+(await readFile(p)).toString('base64');
}
const result=await build({absWorkingDir:root,entryPoints:['src/app.js'],bundle:true,write:false,format:'iife',platform:'browser',target:'chrome110',minify:true,
 plugins:[{name:'offline-assets',setup(b){
 b.onResolve({filter:/^\.{1,2}\//},a=>{
  if(!a.path.includes('?'))return;
  return {path:path.resolve(a.resolveDir,a.path.split('?')[0])};
 });
 b.onLoad({filter:/[\\/]src[\\/]game\.js$/},async a=>{
  const source=await readFile(a.path,'utf8');
  const old="export const art = path => './lumina_assets/' + path;";
  if(!source.includes(old))throw Error('art resolver changed; update offline builder');
  return {contents:source.replace(old,"export const art = path => {const uri=globalThis.__LUMINA_ART__[path]; if(!uri)throw Error('Missing offline art: '+path);return uri;}"),loader:'js',resolveDir:path.dirname(a.path)};
 });
 }}]});
const css=await readFile(path.join(root,'style.css'),'utf8');
if(/url\(\s*['"]?(?!data:|#)[^)]/i.test(css)&&/url\(/i.test(css))throw Error('CSS URL requires offline review');
const original=await readFile(path.join(root,'index.html'),'utf8');
let html=original.replace(/<link\s+rel="stylesheet"[^>]*>/i,()=>'<style>'+css.replace(/<\/style/gi,'<\\/style')+'</style>').replace(/<script\s+type="module"[^>]*><\/script>/i,'');
if(html===original)throw Error('entry HTML changed');
const script='globalThis.__LUMINA_ART__='+JSON.stringify(assets)+';\n'+result.outputFiles[0].text;
html=html.replace('</body>',()=>'<script>'+script.replace(/<\/script/gi,'<\\/script')+'</script>\n</body>');
await rm(out,{recursive:true,force:true});await mkdir(out,{recursive:true});
await writeFile(path.join(out,'Lumina_Adventure.html'),html);
const local=path.join(out,'local-server');await mkdir(local);
for(const name of ['index.html','style.css','src','lumina_assets','design'])await cp(path.join(root,name),path.join(local,name),{recursive:true});
for(const name of ['start-local.py','起動.bat','README.md'])await cp(path.join(root,'offline',name),path.join(local,name));
console.log('Single HTML:',Buffer.byteLength(html),'bytes; images:',Object.keys(assets).length);
