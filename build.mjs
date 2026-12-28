// Build only the static shell and the Cloudflare Pages runtime files.
import {transform} from 'esbuild'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {readFileSync,writeFileSync,mkdirSync,copyFileSync,rmSync} from 'node:fs'
import {pages,renderPage,sitemap} from './pages.mjs'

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
// The sheet follows the opening screen: on a slow connection that screen shows
// at once instead of an empty page.
const page=html.replace(script,'').replace(style,'')
 .replace('<div id="sky"','<link rel="stylesheet" href="/odak.css"><div id="sky"')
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
// Search engines and link previews read these; the app never does, so they stay
// out of the offline cache.
for(const name of ['gizlilik.html','robots.txt','paylas.jpg','gece.webp'])copyFileSync(new URL(name,root),new URL(name,out))
put('sitemap.xml',sitemap())
// Each public page carries its style, so it shows with the first response. They
// share one script; galaxy.js draws their Moon.
const pageCss=(await transform(read('pages.css'),{...options,loader:'css'})).code
const pageJs=(await transform(read('galaxy.js')+'\n;\n'+read('pages.js'),{...options,loader:'js',format:'iife',treeShaking:true})).code
const version=text=>createHash('sha256').update(text).digest('hex').slice(0,16)
put('pages.js',pageJs)
for(const page of pages)put(page.path+'.html',renderPage(page,pageCss,version(pageJs)))
// Pages consumes _worker.js as server code. It is never a browser asset.
for(const name of ['_worker.js','_headers','_routes.json'])copyFileSync(new URL(name,root),new URL(name,out))
put('404.html','<!doctype html><html lang="tr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Sayfa bulunamadı · Hubble</title><a href="/">Hubble’a dön</a></html>')
put('index.html',page)
put('odak.js',js)
put('odak.css',css)
put('service-worker.js',sw)
execFileSync(process.execPath,['prepare-pwa.mjs','--dist'],{cwd:root,stdio:'inherit'})
put('odak-shell.bin',read('dist/index.html'))
put('service-worker.js',(await transform(read('dist/service-worker.js'),{...options,format:'iife'})).code)
