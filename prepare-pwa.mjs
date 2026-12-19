// Regenerate precache fingerprints whenever a static application file changes.
import {readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
const file=new URL('./service-worker.js',import.meta.url)
const source=readFileSync(file,'utf8')
const paths=[...source.match(/const SHELL=\[([\s\S]*?)\]/)[1].matchAll(/'([^']+)'/g)].map(m=>m[1])
const integrity=Object.fromEntries(paths.map(path=>{
 const name=path==='/'?'index.html':path.slice(1).split('?')[0]
 return [path,'sha256-'+createHash('sha256').update(readFileSync(new URL('./'+name,import.meta.url))).digest('base64')]
}))
const signature=createHash('sha256').update(JSON.stringify(integrity)).update(source.replace(/^const (CACHE|INTEGRITY)=.*$/gm,'')).digest('hex').slice(0,16)
const updated=source.replace(/^const CACHE=.*$/m,"const CACHE='odak-shell-"+signature+"'").replace(/^const INTEGRITY=.*$/m,'const INTEGRITY='+JSON.stringify(integrity))
if(process.argv.includes('--check')){
 if(updated!==source){console.error('PWA önbelleği güncel değil. node prepare-pwa.mjs çalıştır.');process.exitCode=1}
}else writeFileSync(file,updated)
