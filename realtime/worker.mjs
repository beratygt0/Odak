// A private, account-scoped notification relay; no study data or persistent storage.
import { DurableObject } from 'cloudflare:workers'
const protocol='odak-sync-v1'
const empty=(status=204)=>new Response(null,{status})
const validRevision=n=>typeof n==='number'&&Number.isSafeInteger(n)&&n>=0
const validConnection=id=>typeof id==='string'&&/^[0-9a-f-]{36}$/.test(id)
export class SyncRoom extends DurableObject {
 constructor(ctx,env){super(ctx,env);this.room=ctx}
 async fetch(request){
  const path=new URL(request.url).pathname
  if(path==='/health'&&request.method==='GET')return new Response('odak-sync-v1')
  if(path==='/subscribe'&&request.method==='GET'){
   const id=request.headers.get('x-odak-connection'),expires=Number(request.headers.get('x-odak-expires'))
   if(request.headers.get('upgrade')?.toLowerCase()!=='websocket'||!validConnection(id)||!Number.isSafeInteger(expires)||expires<=Date.now()/1000)return empty(403)
   // Expired clients are closed before we admit another connection.
   const active=this.room.getWebSockets().filter(socket=>this.isCurrent(socket))
   if(active.length>=12)return empty(429)
   const pair=new WebSocketPair(),client=pair[0],server=pair[1]
   this.room.acceptWebSocket(server,[id])
   server.serializeAttachment({expires})
   return new Response(null,{status:101,webSocket:client,headers:{'Sec-WebSocket-Protocol':protocol}})
  }
  if(request.method!=='POST'||!['/initial','/changed'].includes(path))return empty(404)
  let message
  try{message=await request.json()}catch{return empty(400)}
  if(!validRevision(message?.revision))return empty(400)
  const initial=path==='/initial'
  if(initial&&!validConnection(message.id))return empty(400)
  const sockets=initial?this.room.getWebSockets(message.id):this.room.getWebSockets()
  if(initial&&!sockets.length)return empty(409)
  const payload=JSON.stringify({type:initial?'ready':'change',revision:message.revision})
  for(const socket of sockets){
   if(!this.isCurrent(socket))continue
   try{socket.send(payload)}catch{try{socket.close(1011,'notification failed')}catch{}}
  }
  return empty()
 }
 isCurrent(socket){
  if(socket.deserializeAttachment()?.expires>Date.now()/1000)return true
  try{socket.close(4001,'session expired')}catch{}
  return false
 }
 // No client payloads, heartbeats, timers, alarms, or durable storage.
 async webSocketMessage(socket){try{socket.close(1008,'read only')}catch{}}
 async webSocketClose(socket,code,reason){try{socket.close(code,reason)}catch{}}
 async webSocketError(socket){try{socket.close(1011,'connection failed')}catch{}}
}
// The Worker has no public functionality, even if someone enables its URL.
export default {fetch(){return empty(404)}}
