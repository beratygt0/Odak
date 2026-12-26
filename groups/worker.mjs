// One room per group: who is studying now, live changes for open screens and a
// ranking that is ready to read. D1 stays the source; anything here can be rebuilt.
import { DurableObject } from 'cloudflare:workers'
const protocol='odak-groups-v1'
const dayMs=86400000,maxOpenPerMember=8,maxRefreshedScreens=50,roundWaitMs=1800000,cheerMs=60000
const empty=(status=204)=>new Response(null,{status})
const validId=id=>typeof id==='string'&&/^[0-9a-f-]{36}$/.test(id)
export class GroupRoom extends DurableObject {
 constructor(ctx,env){
  super(ctx,env)
  this.room=ctx
  this.sql=ctx.storage.sql
  this.sql.exec('CREATE TABLE IF NOT EXISTS live (member_id TEXT PRIMARY KEY, body TEXT NOT NULL) WITHOUT ROWID')
  this.sql.exec('CREATE TABLE IF NOT EXISTS board (id INTEGER PRIMARY KEY, body TEXT NOT NULL)')
  // Only running and paused timers are stored, so waking up reads few rows.
  this.live=new Map([...this.sql.exec('SELECT member_id,body FROM live')].map(row=>[row.member_id,JSON.parse(row.body)]))
  for(const [member,row] of this.live)if(row.updatedAt<Date.now()-dayMs)this.forget(member)
  this.cheered=new Map()
  this.board=null
  this.round=null
  for(const row of this.sql.exec('SELECT id,body FROM board'))this[row.id===1?'board':'round']=JSON.parse(row.body)
  // Changes with the room, so an answer that was read before a change is noticed.
  this.version=crypto.randomUUID()
 }
 async fetch(request){
  const url=new URL(request.url),path=url.pathname
  if(request.method==='GET'){
   if(path==='/health')return new Response(protocol)
   if(path==='/subscribe')return this.subscribe(request)
   if(path==='/live')return Response.json({
    presence:Object.fromEntries([...this.live].filter(([,row])=>row.status!=='idle')),
    ...(url.searchParams.has('board')?{board:this.board,round:this.openRound(),version:this.version}:{})
   })
   return empty(404)
  }
  if(request.method!=='POST')return empty(404)
  let message
  try{message=await request.json()}catch{return empty(400)}
  const {member}=message
  if(['/presence','/member','/kick','/cheer','/round'].includes(path)&&!validId(member))return empty(400)
  if(path==='/presence')this.setPresence(message)
  else if(path==='/member'){this.patchBoard(message);this.changed(message.by)}
  else if(path==='/kick'){
   this.closeSockets(member,4003,'membership ended',{type:'left'})
   this.forget(member)
   this.version=crypto.randomUUID()
   if(this.board?.members[member]){delete this.board.members[member];this.saveBoard()}
   if(this.round?.members.includes(member))this.setRound(member,0)
   this.changed()
  }
  else if(path==='/board'){
   if(message.version!==this.version)return empty(409)
   this.board={starts:message.starts,members:message.members}
   this.saveBoard()
  }
  else if(path==='/cheer'){
   // Only for whoever studies or rests now, and once a minute. The sender's open
   // connection remembers it while the room sleeps, so nothing is written.
   const now=Date.now(),own=this.room.getWebSockets(member),last=Math.max(this.cheered.get(member)||0,...own.map(socket=>socket.deserializeAttachment()?.cheered||0))
   if(!this.live.has(message.to)||now-last<cheerMs)return empty(429)
   this.cheered.set(member,now)
   for(const socket of own)socket.serializeAttachment({...socket.deserializeAttachment(),cheered:now})
   for(const socket of this.room.getWebSockets()){
    const hidden=socket.deserializeAttachment()?.hidden||[]
    if(!hidden.includes(member)&&!hidden.includes(message.to))this.send(socket,{type:'cheer',from:member,to:message.to,kind:message.kind})
   }
  }
  else if(path==='/round'){this.setRound(member,message.minutes,message.start);return Response.json({round:this.openRound()})}
  else if(path==='/changed')this.changed(message.by)
  else if(path==='/reconnect')for(const id of message.members||[])this.closeSockets(id,4002,'reconnect')
  else if(path==='/close'){
   this.closeSockets(undefined,4003,'group closed',{type:'left'})
   this.live.clear();this.board=this.round=null
   await this.room.storage.deleteAll()
  }
  else return empty(404)
  return empty()
 }
 subscribe(request){
  const member=request.headers.get('x-odak-member'),expires=Number(request.headers.get('x-odak-expires'))
  if(request.headers.get('upgrade')?.toLowerCase()!=='websocket'||!validId(member)||!Number.isSafeInteger(expires)||expires<=Date.now()/1000)return empty(403)
  if(this.room.getWebSockets(member).filter(socket=>this.isCurrent(socket)).length>=maxOpenPerMember)return empty(429)
  const pair=new WebSocketPair(),client=pair[0],server=pair[1]
  this.room.acceptWebSocket(server,[member])
  server.serializeAttachment({member,expires,hidden:(request.headers.get('x-odak-hidden')||'').split(',').filter(validId)})
  this.send(server,{type:'version',version:this.version})
  return new Response(null,{status:101,webSocket:client,headers:{'Sec-WebSocket-Protocol':protocol}})
 }
 setPresence(message){
  const {member,status,elapsed,lesson,updatedAt}=message
  if(this.live.get(member)?.updatedAt>updatedAt)return
  if(status==='idle')this.forget(member)
  else this.sql.exec('INSERT OR REPLACE INTO live(member_id,body) VALUES(?,?)',member,JSON.stringify({status,elapsed,lesson,updatedAt}))
  // The idle entry stays in memory to turn away an older event that arrives late.
  this.live.set(member,{status,elapsed,lesson,updatedAt})
  this.version=crypto.randomUUID()
  if(message.totals)this.patchBoard(message)
  // A screen shows only the beginning of a large ranking; the row introduces the others.
  const who=this.board?.members[member]
  for(const socket of this.room.getWebSockets())if(!socket.deserializeAttachment()?.hidden?.includes(member))this.send(socket,{type:'presence',...message,...(who?{who}:{})})
 }
 // One shared round at a time. Clocks differ between devices, so screens hear how
 // much of it is left. It ends by itself or when the last one leaves.
 openRound(){
  if(!this.round)return null
  const {by,ms,members,at,opened}=this.round,left=(at?at+ms:opened+roundWaitMs)-Date.now()
  return left>0?{by,ms,left,members,...(at?{}:{waiting:true})}:null
 }
 // It waits for the others until the one who opened it starts it. If that member
 // leaves, the next in line can start it.
 setRound(member,minutes,start){
  const open=this.openRound(),members=open?.members.filter(id=>id!==member)||[]
  if(!open&&!minutes)return
  if(minutes)members.push(member)
  const by=members.includes(open?.by)?open.by:members[0]
  this.round=!members.length?null:open?{...this.round,by,members}:{by,at:0,opened:Date.now(),ms:minutes*60000,members}
  if(start&&open?.waiting&&minutes&&by===member)this.round.at=Date.now()
  if(this.round)this.sql.exec('INSERT OR REPLACE INTO board(id,body) VALUES(2,?)',JSON.stringify(this.round))
  else this.sql.exec('DELETE FROM board WHERE id=2')
  this.version=crypto.randomUUID()
  for(const socket of this.room.getWebSockets())this.send(socket,{type:'round',round:this.openRound()})
 }
 forget(member){
  this.live.delete(member)
  this.sql.exec('DELETE FROM live WHERE member_id=?',member)
 }
 // Row: [nickname, role, today, 7 days, 30 days, companion]. The first change of a new day
 // drops yesterday's ranking; the next visitor reads it from D1 once.
 patchBoard({member,nickname,role,companion,starts,totals}){
  this.version=crypto.randomUUID()
  if(totals&&this.board&&this.board.starts.join()!==starts.join()){this.board=null;this.saveBoard();return}
  const members=this.board?.members
  if(!members||!members[member]&&!nickname)return
  const row=members[member]??=['','member',0,0,0,'moon']
  if(nickname)row[0]=nickname
  if(role)row[1]=role
  if(companion)row[5]=companion
  if(totals)row.splice(2,3,...totals)
  this.saveBoard()
 }
 // A ranking too large for one row is simply not kept.
 saveBoard(){
  try{if(this.board)return this.sql.exec('INSERT OR REPLACE INTO board(id,body) VALUES(1,?)',JSON.stringify(this.board))}
  catch{this.board=null}
  this.sql.exec('DELETE FROM board WHERE id=1')
 }
 // Open screens fetch the room again. In a crowded room they do so when reopened,
 // so one join cannot cause hundreds of requests.
 changed(by){
  const sockets=this.room.getWebSockets()
  if(sockets.length<=maxRefreshedScreens)for(const socket of sockets)if(!by||socket.deserializeAttachment()?.member!==by)this.send(socket,{type:'changed'})
 }
 send(socket,message){
  if(!this.isCurrent(socket))return
  try{socket.send(JSON.stringify(message))}catch{try{socket.close(1011,'delivery failed')}catch{}}
 }
 // Browsers report a close only seconds later, so what it means is said first.
 closeSockets(member,code,reason,message){
  for(const socket of this.room.getWebSockets(member)){
   if(message)this.send(socket,message)
   try{socket.close(code,reason)}catch{}
  }
 }
 isCurrent(socket){
  if(socket.deserializeAttachment()?.expires>Date.now()/1000)return true
  try{socket.close(4001,'session expired')}catch{}
  return false
 }
 // Screens only listen: no client messages, heartbeats, timers or alarms.
 async webSocketMessage(socket){try{socket.close(1008,'read only')}catch{}}
 async webSocketClose(socket,code,reason){try{socket.close(code,reason)}catch{}}
 async webSocketError(socket){try{socket.close(1011,'connection failed')}catch{}}
}
export default {
 async fetch(request,env){
  if(request.method!=='GET'||new URL(request.url).pathname!=='/health')return empty(404)
  try{
   const response=await env.ROOMS.get(env.ROOMS.idFromName('health-v1')).fetch('https://odak.internal/health')
   return new Response(await response.text(),{status:response.status})
  }catch{return empty(503)}
 }
}
