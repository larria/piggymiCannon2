import {lstatSync,readdirSync,readFileSync,writeFileSync} from 'node:fs';
import {resolve,relative} from 'node:path';import {createHash} from 'node:crypto';

/**
 * On macOS a file copied by the bundler can keep up to a megabyte of unused
 * disk blocks. Rewriting its already-read bytes releases the excess. Restrict
 * this to regular, unshared build outputs. Neither source assets nor the size
 * checker need any special cases.
 */
function compactOutput(path, data) {
  if (process.platform !== 'darwin') return;
  const stat = lstatSync(path);
  if (stat.isFile() && stat.nlink === 1 && stat.blocks * 512 - data.length >= stat.blksize) {
    writeFileSync(path, data);
  }
}

export function assetIntegrityPlugin(version){return {name:'asset-integrity-manifest',writeBundle(options){
 const root=resolve(options.dir??'dist');const walk=dir=>readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(resolve(dir,e.name)):[resolve(dir,e.name)]);
 const files=walk(root).filter(p=>/\.(js|css|html|png|webp|svg|mp3|ttf|webmanifest)$/.test(p)||p.endsWith('/release-notes.json')).map(path=>{
  const url=relative(root,path).replaceAll('\\','/'),data=readFileSync(path);
  compactOutput(path, data);
  return {url,bytes:data.length,sha256:createHash('sha256').update(data).digest('hex'),revision:url.startsWith('assets/')?null:createHash('md5').update(data).digest('hex')};
 }).sort((a,b)=>a.url.localeCompare(b.url));
 writeFileSync(resolve(root,'asset-integrity.json'),JSON.stringify({formatVersion:1,gameVersion:version,files}));
}};}
