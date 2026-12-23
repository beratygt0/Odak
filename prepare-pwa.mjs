// Generate asset URL fingerprints, page/worker release ID and precache integrity together.
import {readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
const root=process.argv.includes('--dist')?new URL('./dist/',import.meta.url):import.meta.url
const file=new URL('./service-worker.js',root),indexFile=new URL('./index.html',root)
const source=readFileSync(file,'utf8'),html=readFileSync(indexFile,'utf8')
const marker=/<meta name="odak-release" content="[^"]*">/
if(!marker.test(html))throw Error('index.html: odak-release meta etiketi eksik.')
const digest=data=>'sha256-'+createHash('sha256').update(data).digest('base64')
const assetFile=path=>readFileSync(new URL('./'+path.slice(1).split('?')[0],root))
// A changed JS/CSS URL must bypass the previous worker's cache even when
// the new page arrives before the new worker has finished installing.
const versionPath=path=>{
 const name=path.split('?')[0]
 return name+'?v='+createHash('sha256').update(assetFile(name)).digest('hex').slice(0,16)
}
const shell=source.match(/const SHELL=\[([\s\S]*?)\]/)[0]
const updatedShell=shell.replace(/'(\/[\w.-]+\.(?:js|css))(?:\?v=[^']*)?'/g,(_match,path)=>"'"+versionPath(path)+"'")
const versionedSource=source.replace(shell,updatedShell)
const stableHtml=html.replace(marker,'<meta name="odak-release" content="">')
 .replace(/(src|href)="(\/[\w.-]+\.(?:js|css))(?:\?v=[^"]*)?"/g,(_match,attr,path)=>attr+'="'+versionPath(path)+'"')
const paths=[...updatedShell.matchAll(/'([^']+)'/g)].map(m=>m[1])
for(const [,path] of stableHtml.matchAll(/(?:src|href)="(\/[\w.-]+\.(?:js|css)\?v=[^"]+)"/g)){
 if(!paths.includes(path))throw Error('PWA önbellek listesinde eksik varlık: '+path)
}
const assets=Object.fromEntries(paths.filter(path=>path!=='/').map(path=>[path,digest(assetFile(path))]))
const signature=createHash('sha256').update(JSON.stringify(assets)).update(stableHtml).update(versionedSource.replace(/^const (CACHE|INTEGRITY)=.*$/gm,'')).digest('hex').slice(0,16)
const release='odak-shell-'+signature
const updatedHtml=stableHtml.replace(marker,'<meta name="odak-release" content="'+release+'">')
const integrity=Object.fromEntries(paths.map(path=>[path,path==='/'?digest(updatedHtml):assets[path]]))
const updated=versionedSource.replace(/^const CACHE=.*$/m,"const CACHE='"+release+"'").replace(/^const INTEGRITY=.*$/m,'const INTEGRITY='+JSON.stringify(integrity))
if(process.argv.includes('--check')){
 if(updated!==source||updatedHtml!==html){console.error('PWA sürümü güncel değil. node prepare-pwa.mjs çalıştır.');process.exitCode=1}
}else{
 if(updatedHtml!==html)writeFileSync(indexFile,updatedHtml)
 if(updated!==source)writeFileSync(file,updated)
}
