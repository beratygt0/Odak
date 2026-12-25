// Build only the static shell and the Cloudflare Pages runtime files.
import {transform} from 'esbuild'
import {execFileSync} from 'node:child_process'
import {readFileSync,readdirSync,writeFileSync,mkdirSync,copyFileSync,rmSync} from 'node:fs'

const root=new URL('./',import.meta.url),out=new URL('dist/',root)
const read=name=>readFileSync(new URL(name,root),'utf8')
const put=(name,content)=>writeFileSync(new URL(name,out),content)
const html=read('index.html'),worker=read('service-worker.js')
const script=/<script (?:defer )?src="\/([\w.-]+\.js)\?v=\w+"(?: defer)?><\/script>/g
const style=/<link rel="stylesheet" href="\/([\w.-]+\.css)\?v=\w+">/g
const shell=/const SHELL=\[([\s\S]*?)\]/
const assets=[...worker.match(shell)[1].matchAll(/'([^']+)'/g)].map(m=>m[1])
const statics=assets.filter(path=>!/[.](js|css)\?/.test(path))
const client=assets.filter(path=>!statics.includes(path)).map(path=>path.slice(1).split('?')[0])
const options={minify:true,charset:'utf8',legalComments:'none',sourcemap:false,target:['es2020','safari15','chrome100']}

// Existing classic scripts share lexical bindings. Retain their order and keep
// application variables in one closure instead of exposing them on window.
async function compact(pattern,loader){
 const names=[...html.matchAll(pattern)].map(m=>m[1])
 if(!names.length||names.some(name=>!client.includes(name)))throw Error('Kabuk ile HTML dosya listesi uyuşmuyor.')
 const input=names.map(read).join(loader==='js'?'\n;\n':'\n')
 const result=await transform(input,{...options,loader,...(loader==='js'?{format:'iife'}:{})})
 if(result.warnings.length)throw Error(result.warnings.map(w=>w.text).join('\n'))
 return result.code
}
const js=await compact(script,'js'),css=await compact(style,'css')
const page=html.replace(script,'').replace(style,'')
 .replace('</head>','<link rel="stylesheet" href="/odak.css"></head>')
 .replace('</body>','<script defer src="/odak.js"></script></body>')
const paths=[...statics,'/odak.css','/odak.js']
const sw=worker.replace("const OFFLINE_PAGE='/'","const OFFLINE_PAGE='/odak-shell.bin'").replace(shell,'const SHELL=[\n'+paths.map(path=>" '"+path+"'").join(',\n')+'\n]')
rmSync(out,{recursive:true,force:true})
mkdirSync(out)
for(const path of statics){
 if(path==='/')continue
 const name=path.slice(1).split('?')[0]
 if(!/^[\w-]+\.(?:svg|png|webmanifest)$/.test(name))throw Error('Beklenmeyen statik dosya: '+name)
 copyFileSync(new URL(name,root),new URL(name,out))
}
// The photographs of the groups are loaded when needed and stay out of the offline shell.
mkdirSync(new URL('galaxies/',out))
for(const name of readdirSync(new URL('galaxies/',root))){
 if(!/^[\w-]+\.webp$/.test(name))throw Error('Beklenmeyen fotoğraf: '+name)
 copyFileSync(new URL('galaxies/'+name,root),new URL('galaxies/'+name,out))
}
// Pages consumes _worker.js as server code. It is never a browser asset.
for(const name of ['_worker.js','_headers','_routes.json'])copyFileSync(new URL(name,root),new URL(name,out))
put('404.html','<!doctype html><html lang="tr"><meta charset="utf-8"><title>Sayfa bulunamadı · Odak</title><a href="/">Odak’a dön</a></html>')
put('index.html',page)
put('odak.js',js)
put('odak.css',css)
put('service-worker.js',sw)
execFileSync(process.execPath,['prepare-pwa.mjs','--dist'],{cwd:root,stdio:'inherit'})
put('odak-shell.bin',read('dist/index.html'))
put('service-worker.js',(await transform(read('dist/service-worker.js'),{...options,format:'iife'})).code)
