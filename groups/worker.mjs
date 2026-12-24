// Test-only group room. Production Pages and production Durable Objects are not bound here.
import { DurableObject } from 'cloudflare:workers'
const protocol='odak-groups-v1'
const empty=(status=204)=>new Response(null,{status})
const validId=id=>typeof id==='string'&&/^[0-9a-f-]{36}$/.test(id)
export class GroupRoom extends DurableObject {
 constructor(ctx,env){super(ctx,env);this.room=ctx}
 async fetch(request){
  const path=new URL(request.url).pathname
  if(path==='/health'&&request.method==='GET')return new Response(protocol)
  if(path==='/subscribe'&&request.method==='GET'){
   const member=request.headers.get('x-odak-member'),expires=Number(request.headers.get('x-odak-expires'))
   if(request.headers.get('upgrade')?.toLowerCase()!=='websocket'||!validId(member)||!Number.isSafeInteger(expires)||expires<=Date.now()/1000)return empty(403)
   const pair=new WebSocketPair(),client=pair[0],server=pair[1]
   this.room.acceptWebSocket(server,[member])
   server.serializeAttachment({member,expires})
   return new Response(null,{status:101,webSocket:client,headers:{'Sec-WebSocket-Protocol':protocol}})
  }
  if(path==='/snapshot'&&request.method==='POST'){
   let message
   try{message=await request.json()}catch{return empty(400)}
   if(!validId(message?.member)||typeof message?.payload!=='object'||!message.payload)return empty(400)
   const sockets=this.room.getWebSockets(message.member)
   if(!sockets.length)return empty(409)
   const payload=JSON.stringify({type:'snapshot',...message.payload})
   for(const socket of sockets){
    if(!this.isCurrent(socket))continue
    try{socket.send(payload)}catch{try{socket.close(1011,'snapshot failed')}catch{}}
   }
   return empty()
  }
  return empty(404)
 }
 isCurrent(socket){
  if(socket.deserializeAttachment()?.expires>Date.now()/1000)return true
  try{socket.close(4001,'session expired')}catch{}
  return false
 }
 async webSocketMessage(socket,message){
  if(!this.isCurrent(socket))return
  if(message==='ping'){try{socket.send('pong')}catch{};return}
  try{socket.close(1008,'read only')}catch{}
 }
 async webSocketClose(socket,code,reason){try{socket.close(code,reason)}catch{}}
 async webSocketError(socket){try{socket.close(1011,'connection failed')}catch{}}
}
export default {
 async fetch(request,env){
  const url=new URL(request.url)
  if(url.pathname==='/health'&&request.method==='GET'){
   try{
    const response=await env.ROOMS.get(env.ROOMS.idFromName('health-v1')).fetch('https://odak.internal/health')
    return new Response(await response.text(),{status:response.status})
   }catch{return empty(503)}
  }
  return empty(404)
 }
}
