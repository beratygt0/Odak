// Test-only group room. Production Pages and production Durable Objects are not bound here.
import { DurableObject } from 'cloudflare:workers'
const protocol='odak-groups-v1'
const empty=(status=204)=>new Response(null,{status})
const validId=id=>typeof id==='string'&&/^[0-9a-f-]{36}$/.test(id)
export class GroupRoom extends DurableObject {
 constructor(ctx,env){
  super(ctx,env)
  this.room=ctx
  this.presence=new Map()
  try{
   this.room.storage?.sql?.exec('CREATE TABLE IF NOT EXISTS presence (member_id TEXT PRIMARY KEY, status TEXT NOT NULL, started_at INTEGER NOT NULL, elapsed INTEGER NOT NULL DEFAULT 0, lesson INTEGER, updated_at INTEGER NOT NULL, event_id TEXT NOT NULL)')
   try{this.room.storage?.sql?.exec('ALTER TABLE presence ADD COLUMN elapsed INTEGER NOT NULL DEFAULT 0')}catch{}
   for(const row of this.room.storage?.sql?.exec('SELECT member_id,status,started_at,elapsed,lesson,updated_at,event_id FROM presence')||[]){
    this.presence.set(row.member_id,{status:row.status,start:row.started_at,elapsed:row.elapsed||0,lesson:row.lesson,updatedAt:row.updated_at,eventId:row.event_id})
   }
  }catch{}
 }
 persist(member,row){
  this.presence.set(member,row)
  try{this.room.storage?.sql?.exec('INSERT OR REPLACE INTO presence(member_id,status,started_at,elapsed,lesson,updated_at,event_id) VALUES(?,?,?,?,?,?,?)',member,row.status,row.start,row.elapsed||0,row.lesson,row.updatedAt,row.eventId)}catch{}
 }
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
   return this.deliver(message.member,{type:'snapshot',...message.payload})
  }
  if(path==='/live'&&request.method==='GET'){
   return Response.json({presence:Object.fromEntries(this.presence)})
  }
  if(path==='/presence'&&request.method==='POST'){
   let message
   try{message=await request.json()}catch{return empty(400)}
   if(!validId(message?.member)||!['studying','break','idle'].includes(message.status)||!Number.isSafeInteger(message.updatedAt)||typeof message.eventId!=='string')return empty(400)
   const start=Number.isSafeInteger(message.start)?message.start:0
   const elapsed=Number.isSafeInteger(message.elapsed)&&message.elapsed>=0?message.elapsed:0
   const lesson=Number.isSafeInteger(message.lesson)?message.lesson:null
   const prev=this.presence.get(message.member)
   if(prev&&prev.eventId===message.eventId)return Response.json({presence:Object.fromEntries(this.presence),duplicate:true})
   if(prev&&prev.updatedAt>message.updatedAt)return Response.json({presence:Object.fromEntries(this.presence),stale:true})
   this.persist(message.member,{status:message.status,start,elapsed,lesson,updatedAt:message.updatedAt,eventId:message.eventId})
   return Response.json({presence:Object.fromEntries(this.presence)})
  }
  if(path==='/deliver'&&request.method==='POST'){
   let message
   try{message=await request.json()}catch{return empty(400)}
   if(!validId(message?.member)||typeof message?.payload!=='object'||!message.payload)return empty(400)
   return this.deliver(message.member,message.payload)
  }
  if(path==='/kick'&&request.method==='POST'){
   let message
   try{message=await request.json()}catch{return empty(400)}
   if(!validId(message?.member))return empty(400)
   for(const socket of this.room.getWebSockets(message.member)){try{socket.close(4003,'membership revoked')}catch{}}
   this.presence.delete(message.member)
   try{this.room.storage?.sql?.exec('DELETE FROM presence WHERE member_id=?',message.member)}catch{}
   return empty()
  }
  return empty(404)
 }
 deliver(member,payload){
  const sockets=this.room.getWebSockets(member)
  if(!sockets.length)return empty(409)
  const body=JSON.stringify(payload)
  for(const socket of sockets){
   if(!this.isCurrent(socket))continue
   try{socket.send(body)}catch{try{socket.close(1011,'deliver failed')}catch{}}
  }
  return empty()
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
