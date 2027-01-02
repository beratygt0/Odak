'use strict'
const gate=$('#gate'),inside=$('#inside'),utf=new TextEncoder()
let revision=0,writing=false,dirty=false,conflict=false,reading=false,deleting=false,sessionId=0,apiRetryUntil=0
let authView='signin',fbBooted=false,authStartupPending=true,startupStarted=false
// Pending changes use the same compact, versioned binary format as cloud snapshots.
let workspaceUid='',draftPrefix='',draftKey='',draftTail=Promise.resolve(),draftVersion=0,durableVersion=-1,baseSnapshot=null,opening=null,recoveryKeys=[],retryTimer=null,syncProblem='',pendingWriteId='',writeFailures=0
const cloneState=value=>JSON.parse(JSON.stringify(value))
const sameState=(a,b)=>{
 const stable=v=>Array.isArray(v)?v.map(stable):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,stable(v[k])])):v
 return JSON.stringify(stable(a))===JSON.stringify(stable(b))
}
const sessionCurrent=(sid,uid)=>sid===sessionId&&(!uid||(
 offlineOnly?offlineAccessMatches(uid)&&(!currentFirebaseUser()||currentFirebaseUser()?.uid===uid):currentFirebaseUser()?.uid===uid))
const offlineNow=()=>offlineOnly||networkOffline()
// Plain text to the developer. It leaves the device only when the student sends it.
function feedbackSheet(){
 groupSheet('Geri bildir','<form><label>Ne düşünüyorsun?<textarea name="text" rows="6" maxlength="1000" required placeholder="Neyi beğendin, neyi değiştirmeliyiz?"></textarea></label><p class="group-hint">Yazdığın metin yalnız bize ulaşır. Hesabını silersen o da silinir.</p><p id="error" class="red" role="alert" hidden></p><button class="primary full" type="submit">Gönder</button></form>','','Geri bildir')
 groupForm(async (f,open)=>{
  if(offlineNow())return error('İnternet bağlantısı gerekiyor.')
  const r=await fetch('/api/feedback',{method:'POST',cache:'no-store',headers:await buildHeaders(false),body:JSON.stringify({text:f.text,place:String(page||'')})})
  if(!open())return
  if(r.status===429)return error('Bugün beş geri bildirim gönderdin. Yarın yeniden dene.')
  if(!r.ok)return error('Gönderilemedi. Yeniden dene.')
  groupSheet('Teşekkürler','<p class="group-hint">Geri bildirimin bize ulaştı. Okuyup değerlendireceğiz.</p>','','Geri bildir')
 },'Gönderilemedi. Yeniden dene.')
}
async function accountDraftPrefix(uid){
 return 'odak.pending.v2.'+hex(new Uint8Array(await crypto.subtle.digest('SHA-256',utf.encode('firebase:'+uid))))+'.'
}
function resetWorkspaceOpening(uid){
 stopRealtime(true)
 const sid=++sessionId
 if(workspaceUid!==uid)apiRetryUntil=0
 workspaceUid=uid;draftKey='';draftPrefix='';draftVersion=0;durableVersion=-1;baseSnapshot=null;draftTail=Promise.resolve();recoveryKeys=[];syncProblem='';pendingWriteId='';clearRetry()
 dirty=conflict=writing=reading=false;offlineCacheReady=false;writeFailures=0
 gate.hidden=false;inside.hidden=true
 // Preserve the initial splash while restoring an existing account.
 if(!gate.querySelector('#startup'))gate.innerHTML='<p class="opening">Çalışma alanın açılıyor…</p>'
 return sid
}
function pendingKeys(){
 if(!draftPrefix)return []
 return Array.from({length:localStorage.length},(_,i)=>localStorage.key(i)).filter(k=>k?.startsWith(draftPrefix))
}
function removeDraft(key){
 if(!key)return
 localStorage.removeItem(key)
}
function scheduleDraft(){
 if(!draftPrefix||!db){durableVersion=-1;return draftTail}
 const sid=sessionId,uid=workspaceUid,prefix=draftPrefix,version=++draftVersion
 if(!pendingWriteId)pendingWriteId=crypto.randomUUID()
 const record={format:2,revision,base:baseSnapshot,local:cloneState(db),savedAt:Date.now(),writeId:pendingWriteId}
 const task=draftTail.then(async()=>{
  try{
   const packed=await packState(JSON.stringify(record),expandedLimit)
   // New immutable key first; replacing an older draft must not erase newer work in another tab.
   const next=prefix+crypto.randomUUID()
   localStorage.setItem(next,packed)
   if(!sessionCurrent(sid,uid))return // Still retain the old account's snapshot.
   const previous=draftKey
   draftKey=next;durableVersion=version
   try{removeDraft(previous)}catch{}
   if(dirty&&!writing)state(syncStatus())
  }catch{
   if(!sessionCurrent(sid,uid))return
   durableVersion=-1
   if(dirty)state('Cihaza kaydedilemedi · Tekrar dene')
  }
 })
 draftTail=task.catch(()=>{})
 return draftTail
}
async function readDraft(key){
 const packed=localStorage.getItem(key)
 if(!packed)throw Error('Bekleyen kayıt başka bir sekmede tamamlanmış olabilir. Yeniden giriş yap.')
 const record=await unpackState(packed,expandedLimit)
 if(record?.format!==2||!Number.isSafeInteger(record.revision)||record.revision<1||
    !record.local||!record.base||!Number.isFinite(record.savedAt))throw Error('Bekleyen kayıt okunamadı.')
 return {...record,local:await upgrade(record.local),base:await upgrade(record.base)}
}
function clearDraft(){
 for(const key of new Set([draftKey,...recoveryKeys])){
  try{removeDraft(key)}catch{} // A confirmed immutable draft can be replayed safely.
 }
 draftKey='';recoveryKeys=[];durableVersion=-1;pendingWriteId=''
}
const copyValue=value=>value===undefined?undefined:cloneState(value)
// Three-way merge: an untouched field follows the other device. If both changed
// the same field, the already committed cloud value wins; deletion wins edits.
function mergeValue(base,local,remote){
 if(sameState(local,base))return copyValue(remote)
 if(sameState(remote,base)||sameState(local,remote))return copyValue(local)
 return copyValue(remote)
}
function mergeObject(base,local,remote,atomicFields=[]){
 const keys=new Set([...Object.keys(base||{}),...Object.keys(local||{}),...Object.keys(remote||{})])
 const result=Object.fromEntries([...keys].filter(k=>!atomicFields.includes(k)).map(k=>[k,mergeValue(base?.[k],local?.[k],remote?.[k])]).filter(([,v])=>v!==undefined))
 const group=o=>Object.fromEntries(atomicFields.filter(k=>Object.hasOwn(o||{},k)).map(k=>[k,o[k]]))
 return {...result,...mergeValue(group(base),group(local),group(remote))}
}
function mergeRows(base,local,remote,mergeRow=mergeValue,key=r=>r.id,mergeNew=(l,r)=>copyValue(r)){
 const index=rows=>{
  if(!Array.isArray(rows)||rows.some(r=>!r||typeof key(r)!=='string'))throw Error('Bulut kayıt biçimi doğrulanamadı.')
  const map=new Map(rows.map(r=>[key(r),r]))
  if(map.size!==rows.length)throw Error('Aynı kimlikli birden fazla kayıt bulundu.')
  return map
 }
 const b=index(base),l=index(local),r=index(remote),merged=[]
 // Keep existing cloud ordering, then append local records not yet present.
 for(const id of new Set([...r.keys(),...l.keys(),...b.keys()])){
  const before=b.get(id),left=l.get(id),right=r.get(id)
  let value
  if(before!==undefined&&(left===undefined||right===undefined))continue
  if(left===undefined||right===undefined)value=copyValue(left??right)
  else if(before===undefined)value=mergeNew(left,right)
  else value=mergeRow(before,left,right)
  if(value!==undefined)merged.push(value)
 }
 return merged
}
function mergeTask(b,l,r){
 if(sameState(l,b))return copyValue(r)
 if(sameState(r,b)||sameState(l,r))return copyValue(l)
 // Never attach tests from one book to a different book or subject.
 const row=mergeObject(b,l,r,['s','bookId','src','lineId','lineLabel','picks'])
 // One schedule, even when a date and frequency change on different devices.
 if(b.routine&&l.routine&&r.routine){
  const keys=['d','repeat','monthDay','days','until']
  const schedule=t=>Object.fromEntries(keys.filter(k=>Object.hasOwn(t,k)).map(k=>[k,t[k]]))
  for(const k of keys)delete row[k]
  Object.assign(row,mergeValue(schedule(b),schedule(l),schedule(r)))
 }
 if([b,l,r].some(t=>t.description!=null)){
  const note=t=>t.description??(t.name===t.src?'':t.name)
  row.description=mergeValue(note(b),note(l),note(r))
  row.name=row.description||row.src||row.name
 }
 if([l,r].some(t=>t.bookId!==b.bookId||t.s!==b.s)){
  if(!row.description&&(row.name===l.src||row.name===r.src))row.name=row.src||row.name
  return row
 }
 row.src=mergeValue(b.src,l.src,r.src)
 if(sameState(l.picks,b.picks)&&sameState(r.picks,b.picks)&&l.done===b.done&&r.done===b.done)return row
 if(!b.picks?.length&&!l.picks?.length&&!r.picks?.length)return row
 // Per-test membership keeps concurrent additions and removals independent.
 const [base,left,right]=[b,l,r].map(t=>new Map((t.picks||[]).map(p=>[p.lineId,p])))
 row.picks=[]
 for(const key of new Set([...right.keys(),...left.keys()])){
  const [before,a,c]=[base,left,right].map(m=>new Set(m.get(key)?.marks))
  const marks=[...new Set([...c,...a])].filter(n=>!before.has(n)||(a.has(n)&&c.has(n))).sort((x,y)=>x-y)
  if(!marks.length)continue
  const pick={...copyValue(left.get(key)),...copyValue(right.get(key)),marks}
  const [prior,localChecks,remoteChecks]=[b,l,r].map((task,i)=>{
   const p=[base,left,right][i].get(key)
   return p?checkedTests(task,p):new Set()
  })
  const checked=marks.filter(n=>mergeValue(prior.has(n),localChecks.has(n),remoteChecks.has(n)))
  if(checked.length||row.done||pick.checked)pick.checked=checked
  row.picks.push(pick)
 }
 updateTaskProgress(row)
 const pick=row.picks.length===1?row.picks[0]:null
 row.lineId=pick?.lineId||''
 row.lineLabel=pick?.label||[r,l,b].find(t=>row.lineId&&t.lineId===row.lineId)?.lineLabel||''
 return row
}
function mergeTasks(base,local,remote){
 const tasks=mergeRows(base,local,remote,mergeTask,t=>t.id,(l,r)=>
  l.routineId&&l.routineId===r.routineId?mergeTask(emptyRoutineDay(r),l,r):copyValue(r))
 const known=new Set(base.map(t=>t.id)),byId=new Map(tasks.map(t=>[t.id,t]))
 const children=new Map(),skip=new Set()
 // Two offline completions can create different IDs for the same occurrence.
 // Only discard generated copies. Keep independently edited tasks intact.
 for(const t of tasks){
  if(!t.prevId||known.has(t.id)||!byId.has(t.prevId))continue
  const other=children.get(t.prevId)
  if(other){
   if(t.spawnSig===taskSig(t)){skip.add(t);continue}
   if(other.spawnSig===taskSig(other))skip.add(other)
   else{delete t.prevId;continue}
  }
  children.set(t.prevId,t)
 }
 for(const [id,child] of children){
  const parent=byId.get(id)
  parent.nextId=child.id
  if(child.spawnSig!==taskSig(child))continue
  const next=parent.done&&nextTask(parent,child.id)
  if(next)Object.assign(child,next)
  else{skip.add(child);parent.nextId=''}
 }
 // Independent per-test edits can finish a task for the first time here.
 const original=new Map(base.map(t=>[t.id,t]))
 for(const t of tasks){
  const prev=original.get(t.id)
  if(!prev||prev.done===t.done||!t.picks?.length)continue
  const child=byId.get(t.nextId)
  if(t.done&&t.repeat&&!child&&!children.has(t.id)){
   const next=nextTask(t,id())
   if(next){t.nextId=next.id;tasks.push(next)}
  }
  if(!t.done&&child&&child.spawnSig===taskSig(child)){
   skip.add(child);t.nextId=''
  }
 }
 return tasks.filter(t=>!skip.has(t))
}
function mergeTopic(b,l,r){
 if(sameState(l,b))return copyValue(r)
 if(sameState(r,b)||sameState(l,r))return copyValue(l)
 const row=mergeObject(b,l,r,['s','bookId','src','lineId','lineLabel','link','d','reviewDates','checks'])
 // Date-keyed merging means adding/removing a date never shifts a check
 // onto a different day. Legacy schedules participate by their actual dates.
 const bm=reviewMap(b),lm=reviewMap(l),rm=reviewMap(r),merged=new Map()
 for(const d of new Set([...bm.keys(),...lm.keys(),...rm.keys()])){
  if(bm.has(d)&&(!lm.has(d)||!rm.has(d)))continue
  const done=mergeValue(bm.get(d),lm.get(d),rm.get(d))
  if(done!==undefined)merged.set(d,done)
 }
 // A record must have at least one date. Concurrent complementary
 // removals keep the committed cloud schedule rather than invalid data.
 const schedule=reviewRecord(merged.size?merged:rm)
 if(!b.reviewDates&&!l.reviewDates&&!r.reviewDates&&sameState(schedule.reviewDates,legacyReviewDays.map(n=>add(row.d,n))))
  return {...row,checks:schedule.checks}
 return {...row,...schedule}
}
function combineLinkedTopics(a,b){
 const merged=reviewMap(a)
 for(const [d,done] of reviewMap(b))merged.set(d,!!merged.get(d)||done)
 return {...a,...reviewRecord(merged)}
}
function mergeOutline(b,l,r){
 const row=mergeObject(b,l,r,['chapter','name','flat','alone','single','total'])
 // Test marks are independent booleans, including unmarking. Respect the
 // chosen outline size and preserve legacy implicit progress.
 const marks=o=>new Set(o.marks||Array.from({length:o.n||0},(_,i)=>i+1))
 const bm=marks(b),lm=marks(l),rm=marks(r)
 row.marks=[...new Set([...bm,...lm,...rm])].filter(n=>Number.isSafeInteger(n)&&n>0&&n<=row.total&&mergeValue(bm.has(n),lm.has(n),rm.has(n))).sort((a,b)=>a-b)
 const [bt,lt,rt]=[b,l,r].map(x=>new Set(x.taskMarks))
 setTaskMarks(row,row.marks.filter(n=>{
  // A simultaneous manual check takes precedence over task attribution.
  if(!bm.has(n)&&((lm.has(n)&&!lt.has(n))||(rm.has(n)&&!rt.has(n))))return false
  return mergeValue(bt.has(n),lt.has(n),rt.has(n))
 }))
 row.n=row.marks.length
 return row
}
function mergeBook(b,l,r){
 if(sameState(l,b))return copyValue(r)
 if(sameState(r,b)||sameState(l,r))return copyValue(l)
 const book=mergeObject(b,l,r)
 book.outline=mergeRows(b.outline||[],l.outline||[],r.outline||[],mergeOutline)
 if(!book.outline.length)book.outline=cloneState(r.outline) // Preserve a valid nonempty outline in this rare conflict.
 recalc(book)
 return book
}
function mergeTest(b,l,r){
 // Exam kind, language, scores and the topics marked for them are one
 // consistent unit. Different tests can always merge, but two incompatible
 // score edits choose cloud.
 const result=mergeObject(b,l,r,['type','lang','rows','part','own','miss'])
 if([b,l,r].some(t=>t.bookId)){
  const source=t=>({bookId:t.bookId||'',src:t.src||''})
  Object.assign(result,mergeValue(source(b),source(l),source(r)))
 }
 return result
}
function timerIdentity(t){
 const started=t?.parts?.[0]?.[0]||t?.start||0
 return started?'timer:'+started:''
}
function mergeTimer(b,l,r,sessions){
 const identity=timerIdentity
 // A completed run cannot be resurrected by a stale pause/resume.
 const completed=new Set(sessions.map(x=>x.timerRun).filter(Boolean))
 let timer=mergeValue(b,l,r)
 // If only one side has a new independent run, retain it even when the
 // previous run was completed on the other device.
 if(identity(l)&&identity(l)!==identity(b)&&!identity(r))timer=copyValue(l)
 if(identity(r)&&identity(r)!==identity(b)&&!identity(l))timer=copyValue(r)
 if(!timer||!identity(timer)||completed.has(identity(timer)))return zero()
 // In a concurrent pause/finish vs resume, finish wins the same run.
 if(identity(b)&&identity(l)===identity(b)&&!identity(r))return zero()
 if(identity(b)&&identity(r)===identity(b)&&!identity(l))return zero()
 return timer
}
function uniqueLinked(rows,key,combine){
 const result=[],seen=new Map()
 for(const row of rows){
  const k=key(row)
  if(!k){result.push(row);continue}
  if(!seen.has(k)){seen.set(k,result.length);result.push(row)}
  else result[seen.get(k)]=combine(result[seen.get(k)],row)
 }
 return result
}
// Two devices can undo the same source mark from different tasks, or
// transfer it between tasks. Reconcile only changed checks, never the plan.
function mergeTaskMarks(before,result){
 const original=new Map(before.map(t=>[t.id,t]))
 for(const task of result.tasks){
  if(!task.bookId||!task.picks?.length)continue
  const old=original.get(task.id)
  if(sameState(old?.picks,task.picks)&&old?.bookId===task.bookId)continue
  for(const pick of task.picks){
   const prev=old?.bookId===task.bookId&&old.picks?.find(p=>p.lineId===pick.lineId)
   const previous=new Set(prev?.checked),current=new Set(pick.checked)
   const added=[...current].filter(n=>!previous.has(n))
   const removed=pick.marks.filter(n=>previous.has(n)&&!current.has(n))
   if(added.length)applyTaskMarks(result,task,pick,added,true)
   if(removed.length)applyTaskMarks(result,task,pick,removed,false)
  }
 }
}
function mergeSnapshots(base,local,remote){
 if(!base||!local||!remote)throw Error('Bulut eşitlemesi için temel kayıt eksik.')
 const result=mergeObject(base,local,remote,['track','lang','program','university','rank'])
 // Write receipts are cloud metadata, not user edits.
 if(remote._syncReceipts)result._syncReceipts=cloneState(remote._syncReceipts)
 else delete result._syncReceipts
 result.tasks=mergeTasks(base.tasks,local.tasks,remote.tasks)
 result.topics=uniqueLinked(mergeRows(base.topics,local.topics,remote.topics,mergeTopic),
  t=>t.link?'task:'+t.link:'',combineLinkedTopics)
 // If a completed task was undone on either device, do not restore its
 // associated automatic review from an older snapshot.
 const undone=new Set(result.tasks.filter(t=>!t.done).map(t=>t.id))
 result.topics=result.topics.filter(t=>!t.link||!undone.has(t.link))
 result.sessions=uniqueLinked(mergeRows(base.sessions,local.sessions,remote.sessions),
  s=>s.timerRun?s.timerRun+':'+s.d:'',(cloud)=>cloud)
 result.tests=mergeRows(base.tests,local.tests,remote.tests,mergeTest)
 // An exam whose result was entered on one device waits no longer on the other.
 if([base,local,remote].some(x=>x.examsSolved))result.examsSolved=mergeRows(base.examsSolved||[],local.examsSolved||[],remote.examsSolved||[])
 // Targets of different papers and the student's exam kinds are independent.
 for(const key of ['examGoals','examKits'])if(result[key])result[key]=mergeObject(base[key],local[key],remote[key])
 result.books=mergeRows(base.books,local.books,remote.books,mergeBook)
 mergeTaskMarks(base.tasks,result)
 result.goalLog=mergeRows(base.goalLog||[],local.goalLog||[],remote.goalLog||[],mergeValue,g=>g.d).sort((a,b)=>a.d.localeCompare(b.d))
 if(result.goalLog.length){
  const latest=result.goalLog.at(-1)
  // Only update from the log when the goal/log actually changed; legacy
  // records may contain a historical log but a separately stored goal.
  if(!sameState(base.goalLog,result.goalLog))result.goal=latest.goal
 }
 result.timer=mergeTimer(base.timer,local.timer,remote.timer,result.sessions)
 return result
}
const livePending='Canlı eşitlemeye bağlanılıyor…'
function syncStatus(){
 if(writing)return 'Kaydediliyor…'
 if(!dirty&&offlineOnly&&!networkOffline())return 'Cihazdaki kayıt'
 if(!dirty)return offlineNow()?'Çevrimdışı':typeof WebSocket!=='undefined'&&db&&!liveReady?livePending:'Eşitlendi'
 if(syncProblem)return syncProblem
 if(durableVersion!==draftVersion)return 'Kaydedilemedi · Tekrar dene'
 if(offlineNow())return 'Çevrimdışı · Cihaza kaydedildi'
 return conflict?'Eşitleme bekliyor':'Bağlantı bekleniyor'
}
function state(t){
 const n=$('#cloud'),status=$('#accountSync')
 if(status)status.textContent=t
 if(!n)return
 n.textContent=t
 n.classList.toggle('connecting',t===livePending)
 n.classList.toggle('retry',/kaydedilemedi|bulunamadı|sınırına|eşitleme hatası/i.test(t))
}
function clearRetry(){if(retryTimer!==null){clearTimeout(retryTimer);retryTimer=null}}
function scheduleRetry(delay=5000){
 if(retryTimer!==null)return
 const sid=sessionId
 retryTimer=setTimeout(()=>{
  retryTimer=null
  if(sid===sessionId&&dirty&&!document.hidden&&!dlg.open)push()
 },Math.max(delay,apiRetryUntil-Date.now(),0))
}
const hex=buf=>Array.from(new Uint8Array(buf),x=>x.toString(16).padStart(2,'0')).join('')
const packedLimit=1800000,expandedLimit=32*1024*1024,cloudExpandedLimit=12*1024*1024
function b64(a){let s='';for(let i=0;i<a.length;i+=8192)s+=String.fromCharCode(...a.subarray(i,i+8192));return btoa(s)}
async function packState(raw,limit=cloudExpandedLimit){return b64(await packBytes(raw,limit))}
async function packBytes(raw,limit=cloudExpandedLimit){
 const original=utf.encode(raw)
 if(original.length>limit)throw Error('Hesap verisi sınırına ulaştı.')
 let payload=original,mode=0
 if(typeof CompressionStream!=='undefined'&&typeof DecompressionStream!=='undefined'){
  const compressed=new Uint8Array(await new Response(new Blob([original]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer())
  if(compressed.length<original.length){payload=compressed;mode=1}
 }
 const out=new Uint8Array(payload.length+1);out[0]=mode;out.set(payload,1)
 return out
}
async function unpackState(value,limit=cloudExpandedLimit){
 let raw
 if(typeof value==='string'){
  if(value.length>Math.ceil((limit+1)/3)*4)throw Error('Kayıt okunamadı.')
  raw=Uint8Array.from(atob(value),n=>n.charCodeAt(0))
 }else if(value instanceof Uint8Array)raw=value
 else throw Error('Kayıt okunamadı.')
 if(raw.length>limit+1)throw Error('Kayıt okunamadı.')
 let payload=raw.subarray(1)
 if(raw[0]===1){
  if(typeof DecompressionStream==='undefined')throw Error('Kayıtları açmak için tarayıcını güncelle.')
  const reader=new Blob([payload]).stream().pipeThrough(new DecompressionStream('gzip')).getReader()
  const chunks=[];let length=0
  try{
   for(;;){
    const {done,value}=await reader.read();if(done)break
    length+=value.length
    if(length>limit){await reader.cancel();throw Error('Kayıt boyutu sınırına ulaştı.')}
    chunks.push(value)
   }
  }finally{reader.releaseLock()}
  payload=new Uint8Array(length);let offset=0
  for(const chunk of chunks){payload.set(chunk,offset);offset+=chunk.length}
 }else if(raw[0]!==0)throw Error('Kayıt biçimi desteklenmiyor.')
 if(payload.length>limit)throw Error('Kayıt boyutu sınırına ulaştı.')
 return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(payload))
}
async function buildHeaders(forceRefresh=false,uid=workspaceUid,sid=sessionId){
 if(!sessionCurrent(sid,uid)||pendingSignout()||uid&&currentFirebaseUser()?.uid!==uid)throw Object.assign(Error('Oturum değişti.'),{status:401})
 // Token renewal may also stall on a cold WebKit session. Treat a deadline
 // as a transient connection failure, never a confirmed account revocation.
 let timer,token
 try{token=await Promise.race([getFirebaseToken(forceRefresh),new Promise((_,reject)=>{
  timer=setTimeout(()=>reject(Object.assign(Error('Oturum bağlantısı zaman aşımına uğradı.'),{status:0})),10000)
 })])}
 finally{clearTimeout(timer)}
 if(!sessionCurrent(sid,uid))throw Object.assign(Error('Oturum değişti.'),{status:401})
 if(!token){const err=new Error('Oturum süresi doldu. Lütfen yeniden giriş yap.');err.status=401;throw err}
 return {'Content-Type':'application/json',Authorization:'Bearer '+token}
}
async function api(action,content,rev=revision,retried=false,uid=workspaceUid,sid=sessionId){
 if(Date.now()<apiRetryUntil)throw Object.assign(Error('Hizmet geçici olarak sınırına ulaştı. Kayıtların korunuyor; eşitleme yeniden denenecek.'),{status:429,code:'retry_later'})
 if(action==='save'&&(!(content instanceof Uint8Array)||content.byteLength>packedLimit))throw Error('Hesap verisi sınırına ulaştı. Daha fazla kayıt eklenemiyor.')
 let r,headers
 try{headers=await buildHeaders(retried,uid,sid)}
 catch(e){const err=new Error(e.message||'Oturum doğrulanamadı.');err.status=e.status??(e.code==='auth/network-request-failed'?0:401);throw err}
 let body
 if(action==='save'){
  headers['Content-Type']='application/octet-stream'
  headers['X-Odak-Format']='packed-v2'
  headers['X-Odak-Revision']=String(rev)
  body=content
 }else{
  if(action==='read')headers.Accept='application/octet-stream'
  body=JSON.stringify({format:'packed-v2',action,revision:rev})
 }
 try{
  for(let attempt=0;;attempt++){
   try{r=await fetch('/api/cloud',{method:'POST',headers,cache:'no-store',body,signal:AbortSignal.timeout(action==='remove'?30000:15000)})}
   catch(e){if(action==='remove'&&attempt===0)continue;throw e}
   if(action==='remove'&&attempt===0&&[502,503,504].includes(r.status))continue
   break
  }
 }catch(e){const error=new Error(e?.name==='TimeoutError'?'Bağlantı zaman aşımına uğradı. Yeniden dene.':'Hubble sunucusuna bağlanılamadı. İnternet bağlantını kontrol edip yeniden dene.');error.status=0;throw error}
 if(r.status===401&&!retried)return api(action,content,rev,true,uid,sid)
 if(!r.ok){
  let payload={}
  try{payload=await r.json()}catch{}
  if(r.status===429&&sessionCurrent(sid,uid)){
   const seconds=Number(r.headers.get('retry-after'))
   apiRetryUntil=Date.now()+1000*(Number.isFinite(seconds)&&seconds>0?Math.min(seconds,86400):60)
  }
  const messages={
   400:'İstek tamamlanamadı. Bilgileri kontrol edip yeniden dene.',
   401:payload.error==='reauth_required'?'Hubble yenilendi. Lütfen yeniden giriş yap.':'Oturum süresi doldu. Lütfen yeniden giriş yap.',
   426:'Hubble güncellendi. Uygulamayı yeniden aç.',
   422:'Bulut kaydı okunamadı. Tekrar dene; sorun sürerse destek al.',
   429:'Hizmet geçici olarak sınırına ulaştı. Kayıtların korunuyor; eşitleme yeniden denenecek.',
   403:payload.error==='recent_login_required'?'Güvenlik için hesabını silmeden önce çıkış yapıp yeniden giriş yapman gerekiyor.':payload.error==='email_not_verified'?'Devam etmek için e-posta adresini doğrulamalısın.':'Giriş bilgisi doğrulanamadı. Yeniden giriş yapmayı dene.',
   404:'Hesap kaydı bulunamadı.',
   409:'Bulut kaydı güncellendi. Eşitleme tekrar deneniyor.',
   413:'Hesap verisi sınırına ulaştı. Daha fazla kayıt eklenemiyor.',
   502:'Hubble sunucusuna şu anda ulaşılamıyor. Daha sonra yeniden dene.',
   503:payload.error==='delete_cleanup_pending'?'Firebase hesabı silindi ancak çalışma kayıtlarının temizliği tamamlanmadı. Yeniden dene.':payload.error==='delete_unconfirmed'?'Hesap silme doğrulanamadı. İşlemi yeniden dene.':payload.error==='firebase_not_configured'?'Sunucu kimlik doğrulama ayarları henüz tamamlanmamış.':'Hubble hizmetinde geçici bir sorun var. Daha sonra yeniden dene.'
  }
  const error=new Error(messages[r.status]||'İşlem tamamlanamadı. Lütfen daha sonra yeniden dene.')
  error.status=r.status;error.code=payload.error||'';throw error
 }
 try{
  if(action==='read'){
   if(r.headers.get('content-type')!=='application/octet-stream')throw Error()
   const rev=r.headers.get('x-odak-revision')||''
   if(!/^[1-9]\d*$/.test(rev)||!Number.isSafeInteger(Number(rev))||Number(r.headers.get('content-length'))>packedLimit)throw Error()
   const bytes=new Uint8Array(await r.arrayBuffer())
   if(bytes.length>packedLimit)throw Error()
   return {revision:Number(rev),content:bytes}
  }
  return await r.json()
 }catch{const error=new Error('Sunucudan beklenmeyen bir yanıt alındı. Daha sonra yeniden dene.');error.status=0;throw error}
}
function save(){
 if(!db||deleting)return
 dirty=true;pendingWriteId=crypto.randomUUID()
 scheduleDraft()
 return push()
}
async function push(){
 if(writing||deleting||!dirty||!db)return
 if(offlineNow()){await draftTail;state(syncStatus());return}
 clearRetry()
 writing=true;syncProblem='';state('Kaydediliyor…')
 const sid=sessionId,uid=workspaceUid
 let rebases=0
 try{
  while(dirty&&sessionCurrent(sid,uid)){
   if(conflict){
    // Never replace the objects an open editor is referring to. Retry on close.
    if(dlg.open){scheduleRetry();break}
    if(rebases++>=3){scheduleRetry();break}
    const remote=await api('read',undefined,revision,false,uid,sid)
    if(!sessionCurrent(sid,uid))return
    const next=await upgrade(await unpackState(remote.content))
    if(!sessionCurrent(sid,uid))return
    if(dlg.open){scheduleRetry();break}
    const merged=pendingWriteId&&next._syncReceipts?.includes(pendingWriteId)?next:mergeSnapshots(baseSnapshot,db,next)
    if(db.track!==merged.track)kind=suggestedExam(merged)
    db=merged;revision=remote.revision;baseSnapshot=cloneState(next);conflict=false
    render()
    await cacheOfflineBase(next,remote.revision,sid,uid)
    if(!sessionCurrent(sid,uid))return
    if(sameState(db,next)){
     const version=draftVersion
     await draftTail
     if(!sessionCurrent(sid,uid))return
     if(version===draftVersion&&sameState(db,next)){dirty=false;clearDraft();break}
    }
    pendingWriteId=crypto.randomUUID();scheduleDraft()
   }
   const snapshot=cloneState(db),rev=revision,version=draftVersion,writeId=pendingWriteId
   if(writeId)snapshot._syncReceipts=[...new Set([...(snapshot._syncReceipts||[]),writeId])].slice(-64)
   await draftTail
   if(!sessionCurrent(sid,uid))return
   const content=await packBytes(JSON.stringify(snapshot))
   if(!sessionCurrent(sid,uid))return
   let r
   try{r=await api('save',content,rev,false,uid,sid)}
   catch(e){if(!sessionCurrent(sid,uid))return;if(e.status===409){conflict=true;continue}throw e}
   if(!sessionCurrent(sid,uid))return
   if(r.revision!==rev+1)throw Error('Bulut kaydı doğrulanamadı.')
   revision=r.revision;baseSnapshot=snapshot;writeFailures=0
   if(r.live===false)restartRealtime()
   if(writeId)db._syncReceipts=cloneState(snapshot._syncReceipts)
   await cacheOfflineBase(snapshot,r.revision,sid,uid)
   if(!sessionCurrent(sid,uid))return
   if(version===draftVersion&&sameState(snapshot,db)){
    await draftTail
    if(!sessionCurrent(sid,uid))return
    if(version===draftVersion&&sameState(snapshot,db)){dirty=false;clearDraft();break}
   }
   scheduleDraft()
  }
 }catch(e){
  if(!sessionCurrent(sid,uid))return
  dirty=true
  if(e.code==='reauth_required'){logout(e.message,true);return}
  if([401,403,404].includes(e.status))revokeOfflineAccess(uid)
  if(e.status===429){syncProblem='Eşitleme bekliyor';scheduleRetry()}
  else if([0,502,503,504].includes(e.status)&&!networkOffline()&&writeFailures<5){scheduleRetry([3000,5000,15000,30000,60000][writeFailures++])}
  else if(e.status===404){conflict=true;syncProblem='Hesap kaydı bulunamadı'}
  else if(e.status!==0)syncProblem=e.status===413||e.message.includes('sınırına')?'Kayıt sınırına ulaşıldı':'Eşitleme hatası · Tekrar dene'
  // Network failures remain queued; explicit non-network errors must be visible.
  if(e.status!==0&&e.status!==429)toast(e.message)
 }finally{
  if(sid===sessionId){writing=false;state(syncStatus());if(typeof pwaTimerStateChanged==='function')pwaTimerStateChanged();void drainRealtime()}
 }
}
async function pull(){
 if(!db||writing||deleting||dirty||reading||dlg.open||document.hidden)return 'deferred'
 if(offlineNow()){state(syncStatus());return 'deferred'}
 reading=true;const rev=revision,sid=sessionId,uid=workspaceUid
 try{
  const r=await api('read',undefined,rev,false,uid,sid)
  if(!sessionCurrent(sid,uid))return 'deferred'
  if(r.revision<rev){logout('Bulut kaydı değişti. Yeniden giriş yap.',true);return 'done'}
  if(r.revision>rev){
   const next=await upgrade(await unpackState(r.content))
   if(writing||dirty||rev!==revision||!sessionCurrent(sid,uid)||dlg.open||document.hidden)return 'deferred'
   if(db.track!==next.track)kind=suggestedExam(next)
   db=next;revision=r.revision;baseSnapshot=cloneState(next);render();state(syncStatus())
   if(typeof pwaTimerStateChanged==='function')pwaTimerStateChanged()
   await cacheOfflineBase(next,r.revision,sid,uid)
  }else if(!offlineCacheReady)await cacheOfflineBase(baseSnapshot,revision,sid,uid)
  return 'done'
 }catch(e){
  if(!sessionCurrent(sid,uid))return 'deferred'
  if([404,401,403].includes(e.status)&&!dirty&&!writing){logout();return 'done'}
  state(e.status===429?'Eşitleme bekliyor':'Bağlantıyı denetle')
  return 'failed'
 }finally{if(sid===sessionId)reading=false}
}
const googleIcon='<svg class="g-icon" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="#4285F4" d="M23.5 12.27c0-.85-.08-1.68-.22-2.48H12v4.69h6.45a5.52 5.52 0 0 1-2.39 3.62v3h3.87c2.26-2.08 3.57-5.15 3.57-8.83z"/><path fill="#34A853" d="M12 24c3.24 0 5.95-1.07 7.93-2.9l-3.87-3c-1.07.72-2.45 1.14-4.06 1.14-3.12 0-5.77-2.11-6.72-4.95H1.28v3.1A12 12 0 0 0 12 24z"/><path fill="#FBBC05" d="M5.28 14.29a7.2 7.2 0 0 1 0-4.58v-3.1H1.28a12 12 0 0 0 0 10.78l4-3.1z"/><path fill="#EA4335" d="M12 4.76c1.76 0 3.34.6 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.61l4 3.1c.95-2.84 3.6-4.95 6.72-4.95z"/></svg>'

function verifyScreen(user,err='',info=''){
 applyTheme('saturn');gate.hidden=false;inside.hidden=true
 gate.innerHTML=`<div class="welcome"><div class="scenery"><div class="left"><img src="/icon.svg" width="41" alt="">Hubble</div></div><div class="welcomeBody">
 <h1>E-postanı doğrula</h1>
 <p><b>${esc(user.email||'')}</b> adresine bir doğrulama bağlantısı gönderdik. Devam etmeden önce gelen kutunu ve spam klasörünü kontrol et.</p>
 <span role="alert" class="red" id="problem"></span>
 <span role="status" class="ok-note" id="info"></span>
 <div class="stack-sm">
  <button type="button" class="primary full" id="recheckVerify">Doğruladım, devam et</button>
  <button type="button" class="soft full" id="resendVerify">Doğrulama bağlantısını tekrar gönder</button>
  <button type="button" class="text full" id="cancelVerify">Çıkış yap</button>
 </div></div></div>`
 $('#problem').textContent=err
 $('#info').textContent=info
 $('#recheckVerify').onclick=async()=>{
  try{
   const fresh=await reloadAuthUser()
   if(!fresh?.emailVerified)return verifyScreen(fresh||user,'E-posta adresin henüz doğrulanmamış görünüyor. Bağlantıya tıkladıktan sonra tekrar dene.')
   await openFirebaseWorkspace(fresh)
  }catch(e){verifyScreen(user,authErrorMessage(e))}
 }
 $('#resendVerify').onclick=async()=>{
  try{await resendVerificationEmail();verifyScreen(user,'','Yeni doğrulama bağlantısı gönderildi.')}
  catch(e){verifyScreen(user,authErrorMessage(e))}
 }
 $('#cancelVerify').onclick=()=>logout()
}

const privacyLink='<a class="privacy-link" href="/gizlilik" target="_blank" rel="noopener">Gizlilik ve kullanım koşulları</a>'
function authScreen(view='signin',err='',info='',draft={}){
 authView=view
 applyTheme('saturn');gate.hidden=false;inside.hidden=true
 const isSignup=view==='signup',isReset=view==='reset'
 const emailMode=isSignup||isReset||draft.emailForm===true
 const keepHtml=`<label class="left auth-keep"><input type="checkbox" id="keepAuth" name="keep" ${draft.keep===false?'':'checked'}>Bu kişisel cihazda oturumu açık tut</label>`
 const tabsHtml=`<div class="auth-tabs" role="tablist" aria-label="Hesap işlemi">
  <button type="button" role="tab" aria-selected="${!isSignup}" class="${!isSignup?'chosen':''}" data-view="signin">Giriş yap</button>
  <button type="button" role="tab" aria-selected="${isSignup}" class="${isSignup?'chosen':''}" data-view="signup">Kayıt ol</button></div>`
 const choicesHtml=`<div class="auth-methods">
  <button type="button" class="google-btn full" id="googleBtn">${googleIcon}<span>Google ile devam et</span></button>
  <button type="button" class="soft full auth-email" id="emailBtn"><svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="3"/><path d="m4 7 8 6 8-6"/></svg><span>E-posta ile devam et</span></button>
 </div>${keepHtml}`
 const emailField=`<label>E-posta<input name="email" type="email" required autocomplete="email" value="${esc(draft.email||'')}"></label>`
 const fieldsHtml=isReset?emailField
  :`${isSignup?`<label>Adın veya takma adın<input name="nickname" maxlength="24" autocomplete="name" value="${esc(draft.name||'')}" required></label>`:''}
   ${emailField}
   <label>Şifre<input name="password" type="password" required minlength="6" autocomplete="${isSignup?'new-password':'current-password'}" placeholder="${isSignup?'En az 6 karakter':''}"></label>
   ${keepHtml}`
 const btnText=isReset?'Sıfırlama bağlantısı gönder':isSignup?'Hesap oluştur':'Giriş yap'
 const linksHtml=isReset?'<button type="button" class="text" id="backSignin">Giriş ekranına dön</button>':
  `${isSignup?'':'<button type="button" class="text" id="forgotBtn">Şifremi unuttum</button>'}
  <button type="button" class="text" id="backMethods">Diğer giriş seçenekleri</button>`
 const installHtml=authInstallButton()
 // The plain sign-in view is also the public home page. Forms and the installed
 // app show the card alone.
 const home=!emailMode&&typeof introTop==='function'&&!(typeof isStandalone==='function'&&isStandalone()),level=home?'h2':'h1'
 const card=`<div class="welcome auth-welcome"><div class="scenery"><div class="left"><img src="/icon.svg" width="41" alt="">Hubble</div></div><div class="welcomeBody">
 <${level}>${isReset?'Şifreni sıfırla':emailMode?'E-posta ile devam et':'Giriş yap veya kayıt ol'}</${level}>
 ${groupInvite()?'<p>Davet edildiğin gruba giriş yaptıktan sonra katılabilirsin.</p>':''}
 <span role="alert" class="red" id="problem"></span>
 <span role="status" class="ok-note" id="info"></span>
 ${emailMode?`${isReset?'':tabsHtml}<form id="entry">${fieldsHtml}
 <button class="primary" id="submitAuth">${btnText}</button></form>
 <div class="entryLinks">${linksHtml}</div>`:choicesHtml}
 ${privacyLink}
 ${installHtml?`<div class="auth-install-area">${installHtml}</div>`:''}
 </div></div>`
 gate.innerHTML=home?introTop(card):card
 if(home)bindIntro(gate)
 else window.scrollTo(0,0)
 $('#problem').textContent=err
 $('#info').textContent=info
 const currentDraft=()=>({
  email:$('#entry')?.elements?.email?.value??draft.email??'',
  name:$('#entry')?.elements?.nickname?.value??draft.name??'',
  keep:$('#keepAuth')?.checked??(draft.keep!==false)
 })
 for(const tab of gate.querySelectorAll('[data-view]'))tab.onclick=()=>authScreen(tab.dataset.view,'','',{...currentDraft(),emailForm:true})
 if($('#authInstallAction'))$('#authInstallAction').onclick=()=>openInstallGuide()
 // On phones the install guide comes once, between choosing a method and signing in.
 const installFirst=next=>{
  const kept=currentDraft()
  if(typeof maybeShowInstallScreen!=='function'||!maybeShowInstallScreen(()=>{authScreen(view,'','',kept);next()}))next()
 }
 if($('#emailBtn'))$('#emailBtn').onclick=()=>installFirst(()=>authScreen('signin','','',{...currentDraft(),emailForm:true}))
 if($('#backMethods'))$('#backMethods').onclick=()=>authScreen('signin','','',currentDraft())
 if($('#backSignin'))$('#backSignin').onclick=()=>authScreen('signin','','',{...currentDraft(),emailForm:true})
 if($('#forgotBtn'))$('#forgotBtn').onclick=()=>authScreen('reset','','',currentDraft())
 const googleStart=async()=>{
  const keep=$('#keepAuth')?.checked!==false
  const btn=$('#googleBtn'),emailBtn=$('#emailBtn')
  btn.disabled=true;emailBtn.disabled=true;$('#problem').textContent=''
  try{
   const user=await signInWithGoogle(keep)
   if(user)await openFirebaseWorkspace(user)
  }catch(e){
   btn.disabled=false;emailBtn.disabled=false
   $('#problem').textContent=authErrorMessage(e)
  }
 }
 if($('#googleBtn'))$('#googleBtn').onclick=()=>installFirst(googleStart)
 if(!emailMode)return
 $('#entry').onsubmit=async e=>{
  e.preventDefault()
  const f=new FormData(e.target),btn=$('#submitAuth')
  const email=String(f.get('email')||'').trim()
  const password=String(f.get('password')||'')
  const name=String(f.get('nickname')||'').trim()
  const keep=!!f.get('keep')
  btn.disabled=true;$('#problem').textContent='';$('#info').textContent=''
  try{
   if(isReset){
    await resetPassword(email)
    return authScreen('signin','','Şifre sıfırlama bağlantısı e-posta adresine gönderildi.',{email,emailForm:true,keep:draft.keep})
   }
   if(isSignup){
    if(!name){btn.disabled=false;$('#problem').textContent='Bir takma ad gir.';return}
    const user=await signUpWithEmail(name,email,password,keep)
    return verifyScreen(user,'','Doğrulama bağlantısı gönderildi.')
   }
   const user=await signInWithEmail(email,password,keep)
   if(!user.emailVerified)return verifyScreen(user)
   await openFirebaseWorkspace(user)
  }catch(err){
   btn.disabled=false
   $('#problem').textContent=authErrorMessage(err)
  }
 }
}

function setupProfile(name,p=seed(),err=''){
 gate.innerHTML=`<div class="welcome setup">
 <div class="scenery row"><div class="left"><img src="/icon.svg" width="34" alt="">Hubble</div>
 <button type="button" class="back" id="back">Çıkış yap</button></div>
 <div class="welcomeBody"><h1>YKS hedefin ne?</h1>
 <p>Hepsi isteğe bağlı. Hedeflerini daha sonra da değiştirebilirsin.</p>
 <form id="setup">${goalFields(p)}<span role="alert" class="red" id="problem"></span>
 <button class="primary">Çalışma alanımı oluştur</button>
 <button type="button" class="text" id="skip">Şimdilik geç</button></form></div></div>`
 const form=$('#setup')
 wireGoals(form)
 $('#problem').textContent=err
 $('#back').onclick=()=>logout()
 $('#skip').onclick=()=>createFirebaseWorkspace(name,{})
 form.onsubmit=e=>{
  e.preventDefault()
  try{
   createFirebaseWorkspace(name,readGoals(Object.fromEntries(new FormData(form))))
  }catch(ex){$('#problem').textContent=ex.message}
 }
 window.scrollTo(0,0)
}

async function createFirebaseWorkspace(name,goals={}){
 gate.innerHTML='<p class="opening">Çalışma alanın oluşturuluyor…</p>'
 const sid=sessionId,uid=workspaceUid
 try{
  const next={...seed(),...goals,name:name||'Öğrenci'}
  const content=await packBytes(JSON.stringify(next))
  if(!sessionCurrent(sid,uid))return
  const remote=await api('save',content,0,false,uid,sid)
  if(!sessionCurrent(sid,uid))return
  revision=remote.revision;db=next;baseSnapshot=cloneState(next);kind=suggestedExam(db);selectedDay='';anchor='';period=0;planDate='';conflict=false;dirty=false
  await cacheOfflineBase(next,revision,sid,uid)
  if(!sessionCurrent(sid,uid))return
  if(location.hash&&!groupInvite())history.replaceState(null,'','#bugun')
  gate.hidden=true;inside.hidden=false;render();state(syncStatus());void connectRealtime()
 }catch(e){
  if(!sessionCurrent(sid,uid))return
  if(e.status===409)return openFirebaseWorkspace(currentFirebaseUser())
  setupProfile(name,{...seed(),...goals},e.message||'Çalışma alanı oluşturulamadı.')
 }
}

function enterWorkspace(next,rev){
 revision=rev;db=next;baseSnapshot=cloneState(next);kind=suggestedExam(db);selectedDay='';anchor='';period=0;planDate=''
 conflict=false;dirty=false
 gate.hidden=true;inside.hidden=false;render();state(syncStatus());void connectRealtime()
 if(typeof flushGroupCredits==='function')flushGroupCredits()
}
async function recoverWorkspaces(drafts,remote,next,sid,uid){
 if(!sessionCurrent(sid,uid))return
 // Start from the cloud, and apply newest drafts first. A stale draft cannot
 // overwrite a field already changed in the cloud; independent edits survive.
 const sorted=[...drafts].sort((a,b)=>b.record.savedAt-a.record.savedAt||a.key.localeCompare(b.key))
 let merged=next
 for(const {record} of sorted){
  if(record.writeId&&next._syncReceipts?.includes(record.writeId))continue
  if(!sameState(record.local,merged))merged=mergeSnapshots(record.base,record.local,merged)
 }
 if(!sessionCurrent(sid,uid))return
 if(sameState(merged,next)){
  for(const {key} of sorted)try{removeDraft(key)}catch{}
  enterWorkspace(next,remote.revision);return
 }
 recoveryKeys=sorted.map(d=>d.key)
 baseSnapshot=cloneState(next);revision=remote.revision;db=merged
 kind=suggestedExam(db);selectedDay='';anchor='';period=0;planDate='';dirty=true;conflict=false
 gate.hidden=true;inside.hidden=false;render()
 // When reopening the same offline draft, reuse its immutable record instead
 // of consuming storage on every app launch. Preserve its write receipt.
 if(offlineOnly&&sorted.length===1&&sameState(sorted[0].record.base,next)&&sameState(sorted[0].record.local,merged)){
  draftKey=sorted[0].key;recoveryKeys=[];pendingWriteId=sorted[0].record.writeId||crypto.randomUUID()
  draftVersion=durableVersion=1
 }else{
  await scheduleDraft()
  if(!sessionCurrent(sid,uid))return
  // A successfully consolidated local draft contains all recovered edits.
  // Only exact old keys are removed, never a concurrently created draft.
  if(offlineOnly&&durableVersion===draftVersion){
   for(const key of recoveryKeys)try{removeDraft(key)}catch{}
   recoveryKeys=[]
  }
 }
 await push()
 void connectRealtime()
}
async function readWorkspaceDrafts(keys){
 const drafts=[]
 for(const key of keys){
  if(!localStorage.getItem(key))continue
  try{drafts.push({key,record:await readDraft(key)})}
  catch{throw Error('Bekleyen kayıt okunamadı. Üzerine yazmamak için eşitleme durduruldu. Tarayıcı verilerini silmeden destek al.')}
 }
 return drafts
}
function openFirebaseWorkspace(user){
 if(!user)return Promise.resolve(authScreen('signin'))
 if(!user.emailVerified){
  if(db&&offlineOnly)logout('',false)
  return Promise.resolve(verifyScreen(user))
 }
 if(opening?.uid===user.uid)return opening.promise
 if(db&&workspaceUid===user.uid)return offlineOnly?resumeOnlineWorkspace(user):Promise.resolve()
 if(db&&workspaceUid!==user.uid)logout('',false)
 const uid=user.uid
 if(offlineAccess()?.uid&&offlineAccess().uid!==uid)revokeOfflineAccess()
 offlineOnly=false;offlineLease=''
 const sid=resetWorkspaceOpening(uid)
 const promise=(async()=>{
  try{
   if(!offlineAccess()&&await firebaseRememberedSession(user)&&sessionCurrent(sid,uid))setOfflineAccess(uid,true)
   if(!sessionCurrent(sid,uid))return
   const prefix=await accountDraftPrefix(uid)
   if(!sessionCurrent(sid,uid))return
   draftPrefix=prefix
   let keys=[]
   try{keys=pendingKeys()}catch{} // Storage unavailable: normal online access remains usable.
   let remote
   try{remote=await api('read',undefined,0,false,uid,sid)}
   catch(e){
    if(!sessionCurrent(sid,uid))return
    if(e.status===404){
     if(keys.length){revokeOfflineAccess(uid);throw Error('Bulut hesabı bulunamadı. Bu cihazda bekleyen yerel kayıt var; yeni bir hesapla üzerine yazılmayacak.')}
     if(offlineAccess()?.uid===uid){const record=await readOfflineCache(offlineAccess().lease).catch(()=>null);if(!sessionCurrent(sid,uid))return;if(record){revokeOfflineAccess(uid);throw Error('Önceki bulut kaydı bulunamadı. Yeniden giriş yap.')}}
     const fallbackName=(user.displayName||user.email?.split('@')[0]||'Öğrenci').slice(0,24)
     return setupProfile(fallbackName,seed())
    }
    throw e
   }
   if(!sessionCurrent(sid,uid))return
   let next
   try{next=await upgrade(await unpackState(remote.content))}
   catch{throw Object.assign(Error('Bulut kaydı okunamadı.'),{code:'storage_corrupt',status:422})}
   if(!sessionCurrent(sid,uid))return
   await cacheOfflineBase(next,remote.revision,sid,uid)
   if(!sessionCurrent(sid,uid))return
   if(keys.length){
    const drafts=await readWorkspaceDrafts(keys)
    if(!sessionCurrent(sid,uid))return
    if(drafts.length)return await recoverWorkspaces(drafts,remote,next,sid,uid)
   }
   enterWorkspace(next,remote.revision)
  }catch(e){
   if(!sessionCurrent(sid,uid))return
   db=null
   if([0,429,502,503].includes(e.status)&&await openOfflineWorkspace(uid))return
   if([401,403,404].includes(e.status))revokeOfflineAccess(uid)
   if(e.code==='reauth_required'){await signOutFirebase().catch(()=>{});return authScreen('signin','',e.message)}
   if(e.code==='email_not_verified')return verifyScreen(user,e.message)
   authScreen('signin',e.message||'Hesap açılamadı. Bağlantını kontrol edip yeniden dene.')
  }
 })()
 opening={uid,promise}
 promise.finally(()=>{if(opening?.promise===promise)opening=null})
 return promise
}

// Offline opening uses only the last verified trusted device record. It is
// never a Firebase login and cannot authorize server requests without a real token.
function openOfflineWorkspace(expectedUid,quiet=false){
 if(offlineOpening)return offlineOpening
 const access=offlineAccess()
 if(!access||pendingSignout()||expectedUid&&access.uid!==expectedUid)return Promise.resolve(false)
 const current=currentFirebaseUser()
 if(current&&(!current.emailVerified||current.uid!==access.uid))return Promise.resolve(false)
 const uid=access.uid,sid=resetWorkspaceOpening(uid)
 offlineOnly=true;offlineLease=access.lease
 const attempt=(async()=>{
  try{
   const cached=await readOfflineCacheForStartup(access.lease)
   if(!sessionCurrent(sid,uid))throw Error('Cihaz oturumu değişti.')
   if(cached?.format!==2||cached.uid!==uid||!Number.isSafeInteger(cached.revision)||cached.revision<1||typeof cached.content!=='string')throw Error('Çevrimdışı kayıt hazır değil.')
   const next=await upgrade(await unpackState(cached.content))
   draftPrefix=await accountDraftPrefix(uid)
   const drafts=await readWorkspaceDrafts(pendingKeys())
   if(!sessionCurrent(sid,uid))throw Error('Cihaz oturumu değişti.')
   offlineCacheReady=true
   if(drafts.length)await recoverWorkspaces(drafts,cached,next,sid,uid)
   else enterWorkspace(next,cached.revision)
   state(syncStatus())
   return true
  }catch{
   if(sid===sessionId){
    offlineOnly=false;offlineLease='';workspaceUid='';db=null
    if(!quiet)authScreen('signin','Bu cihazda çevrimdışı kayıt hazır değil. İlk açılış için internet bağlantısı gerekiyor.')
   }
   return false
  }
 })()
 offlineOpening=attempt
 attempt.finally(()=>{if(offlineOpening===attempt)offlineOpening=null})
 return attempt
}
async function resumeOnlineWorkspace(user){
 if(!offlineOnly||networkOffline()||offlineResuming||!db||!user)return
 if(user.uid!==workspaceUid||!user.emailVerified){logout('Hesap doğrulanamadı. Yeniden giriş yap.',false);return}
 const sid=sessionId,uid=workspaceUid
 offlineResuming=true
 try{
  // A successful authenticated read validates the current account before any
  // queued write may run. Expired/revoked accounts cannot reopen cloud data.
  const remote=await api('read',undefined,revision,true,uid,sid)
  if(!sessionCurrent(sid,uid))return
  const next=await upgrade(await unpackState(remote.content))
  if(!sessionCurrent(sid,uid))return
  if(remote.revision<revision){logout('Bulut kaydı değişti. Bekleyen kayıtlar korunuyor; yeniden giriş yap.',true);return}
  if(!dirty&&dlg.open){state('Eşitleme bekliyor');return}
  offlineOnly=false;offlineLease=''
  if(dirty){
   conflict=remote.revision!==revision
   await push()
  }else if(!dlg.open){
   if(db.track!==next.track)kind=suggestedExam(next)
   db=next;baseSnapshot=cloneState(next);revision=remote.revision
   render()
   await cacheOfflineBase(next,revision,sid,uid)
  }
  if(sessionCurrent(sid,uid)){state(syncStatus());void connectRealtime()}
 }catch(e){
  if(!sessionCurrent(sid,uid))return
  if([401,403,404].includes(e.status))logout('Bulut hesabı doğrulanamadı. Bekleyen kayıtlar korunuyor; yeniden giriş yap.',true)
  else state('Çevrimdışı · Bağlantı bekleniyor')
 }finally{offlineResuming=false}
}

function logout(message='',signOut=true){
 stopRealtime(true)
 if(typeof resetGroups==='function')resetGroups()
 const priorUid=workspaceUid
 if(priorUid)revokeOfflineAccess(priorUid)
 offlineOnly=false;offlineLease='';offlineCacheReady=false
 sessionId++;db=null;revision=0;apiRetryUntil=0;dirty=conflict=reading=writing=false;page='';planDate='';dlg.close();dlg.innerHTML='';main.innerHTML='';$('#prefs').innerHTML='';$('#msg').textContent='';deleting=false
 workspaceUid='';draftPrefix='';draftKey='';baseSnapshot=null;draftVersion=0;durableVersion=-1;draftTail=Promise.resolve();opening=null;recoveryKeys=[];syncProblem='';pendingWriteId='';writeFailures=0;clearRetry()
 delete document.body.dataset.page
 if(signOut&&typeof signOutFirebase==='function')signOutFirebase().catch(()=>{})
 authScreen('signin','',message)
}

function account(){
 if(!db)return
 const user=typeof currentFirebaseUser==='function'?currentFirebaseUser():null
 const accessEnabled=offlineAccess()?.uid===workspaceUid
 const provider=user?.providerData?.some(p=>p.providerId==='google.com')?'Google hesabı':'E-posta hesabı'
 dlg.innerHTML=title('Hesabım',icon('close','close','Kapat'))+
  `<div class="account-meta"><b>${esc(user?.displayName||db.name)}</b><small>${esc(user?.email||'')}</small>
  <div class="left"><span class="pill">${provider}</span>${user?.emailVerified?'<span class="pill ok-pill">Doğrulandı</span>':''}</div>
  <small id="accountSync" role="status">${esc(syncStatus())}</small></div>
  ${accessEnabled?`<small class="install-note">${offlineCacheReady?'Bu cihazda çevrimdışı erişim hazır.':'Çevrimdışı cihaz kaydı henüz hazır değil.'}</small>`:''}
  ${privacyLink}
  <button class="text full" id="feedback">Geri bildir</button>
  <button class="text full" id="exit">Çıkış yap</button>
  <button class="red full" id="erase" ${offlineNow()?'disabled':''}>Hesabı sil</button>
  <p class="red erase-error" id="eraseError" role="status" aria-live="polite"></p>`
 if(!dlg.open)dlg.showModal()
 $('#feedback').onclick=()=>feedbackSheet()
$('#exit').onclick=()=>{
  if(writing||deleting||reading||dirty&&durableVersion!==draftVersion){$('#exit').textContent='Önce kaydı güvene al';return}
  if(confirm(dirty?'Buluta ulaşmayan değişiklikler bu tarayıcıda saklanıyor. Tarayıcı verilerini silmeden aynı hesapla yeniden giriş yaparak eşitleyebilirsin. Çıkış yapılsın mı?':'Çıkış yapmak istiyor musun? Tekrar giriş yaparak verilerine ulaşabilirsin.'))logout('Güvenli çıkış yapıldı.')
 }
 $('#erase').onclick=async()=>{
  const problem=$('#eraseError')
  if(offlineNow()){problem.textContent='Hesap silmek için internet bağlantısı gerekiyor.';return}
  if(writing||dirty||reading||deleting){problem.textContent='Bulut eşitlemesi sürüyor. Tamamlanınca yeniden dene.';return}
  if(!confirm('Hesabın ve tüm çalışma kayıtların kalıcı olarak silinecek. Bu işlemi geri alamazsın. Devam edilsin mi?'))return
  const sid=sessionId,uid=workspaceUid
  deleting=true;$('#erase').disabled=true;problem.textContent='Hesap siliniyor…'
  try{
   const result=await api('remove')
   if(!sessionCurrent(sid,uid))return
   if(result.deleted!==true)throw Error('Hesap silme doğrulanamadı. Uygulamayı güncelleyip yeniden dene.')
   try{for(const key of pendingKeys())removeDraft(key)}catch{}
   if(typeof clearGroupStore==='function')clearGroupStore()
   logout('Hesabın ve çalışma kayıtların silindi.')
  }catch(e){
   if(sessionCurrent(sid,uid))problem.textContent=authErrorMessage(e)||'Hesap silinemedi. Yeniden dene.'
  }finally{
   if(sessionCurrent(sid,uid)){deleting=false;if(typeof pwaTimerStateChanged==='function')pwaTimerStateChanged();if($('#erase'))$('#erase').disabled=false}
  }
 }
}

function cloud(){
 if(dirty){scheduleDraft();return push()}
 account()
}
// Event-only sync. The WebSocket relays revisions, never account data or timer ticks.
const liveProtocol='odak-sync-v1'
let liveSocket=null,liveStarting=false,liveReady=false,liveGeneration=0,liveRetry=null,liveDeadline=null,liveFailures=0,liveReadyAt=0
let remoteRevision=0,remoteCheck=false,liveDraining=false
function liveEligible(){
 return typeof WebSocket!=='undefined'&&db&&workspaceUid&&!offlineNow()&&!document.hidden&&!pendingSignout()&&currentFirebaseUser()?.uid===workspaceUid
}
function stopRealtime(reset=false){
 liveGeneration++;liveStarting=false;liveReady=false;liveReadyAt=0
 if(liveRetry!==null){clearTimeout(liveRetry);liveRetry=null}
 if(liveDeadline!==null){clearTimeout(liveDeadline);liveDeadline=null}
 const old=liveSocket;liveSocket=null
 if(old)try{old.close(1000,'inactive')}catch{}
 if(reset){remoteRevision=0;remoteCheck=false;liveDraining=false;liveFailures=0}
}
function scheduleLiveRetry(){
 if(!liveEligible()||liveRetry!==null)return
 const delays=[2000,5000,15000,30000,60000,120000]
 const sid=sessionId,delay=delays[liveFailures]
 liveFailures=Math.min(liveFailures+1,delays.length-1)
 liveRetry=setTimeout(()=>{
  liveRetry=null
  if(sid===sessionId)void connectRealtime()
 },Math.max(delay,apiRetryUntil-Date.now(),0))
}
function restartRealtime(){
 if(typeof WebSocket==='undefined')return
 if(liveReadyAt&&Date.now()-liveReadyAt>=30000)liveFailures=0
 stopRealtime()
 if(db)state(syncStatus())
 scheduleLiveRetry()
}
async function connectRealtime(){
 if(!liveEligible()||liveStarting||liveSocket||liveRetry!==null)return
 if(Date.now()<apiRetryUntil){scheduleLiveRetry();return}
 liveStarting=true
 const generation=++liveGeneration,sid=sessionId,uid=workspaceUid
 const current=()=>generation===liveGeneration&&sessionCurrent(sid,uid)&&liveEligible()
 state(syncStatus())
 // Include the token request in the deadline. A stale response cannot open another socket.
 liveDeadline=setTimeout(()=>{if(generation===liveGeneration&&!liveReady)restartRealtime()},15000)
 try{
  const headers=await buildHeaders(false,uid,sid)
  if(!current())return
  const endpoint=new URL('/api/live',location.href)
  endpoint.protocol=endpoint.protocol==='https:'?'wss:':'ws:'
  const socket=new WebSocket(endpoint.href,[liveProtocol,headers.Authorization.slice(7)])
  liveSocket=socket
  socket.onmessage=event=>{
   if(!current()||liveSocket!==socket)return
   let message
   try{message=JSON.parse(event.data)}catch{return}
   if(!['ready','change'].includes(message?.type)||!Number.isSafeInteger(message.revision)||message.revision<0)return
   if(message.type==='ready'){
    liveReady=true;liveReadyAt=Date.now()
    if(liveDeadline!==null){clearTimeout(liveDeadline);liveDeadline=null}
    if(message.revision<revision)remoteCheck=true
    state(syncStatus())
   }
   // A deletion or lower initial revision must be checked against D1.
   if(message.type==='change'&&message.revision===0)remoteCheck=true
   remoteRevision=Math.max(remoteRevision,message.revision)
   // Wait for initial revision handshake, then merge/defer through normal logic.
   return drainRealtime()
  }
  socket.onclose=()=>{
   if(generation!==liveGeneration||liveSocket!==socket)return
   restartRealtime()
  }
  socket.onerror=()=>{
   if(generation===liveGeneration&&liveSocket===socket)restartRealtime()
  }
 }catch{
  if(generation===liveGeneration)restartRealtime()
 }finally{if(generation===liveGeneration)liveStarting=false}
}
async function drainRealtime(){
 if(!liveReady||!liveEligible()||liveDraining||writing||reading||dirty||deleting||dlg.open)return
 if(!remoteCheck&&remoteRevision<=revision){remoteRevision=0;return}
 const sid=sessionId,uid=workspaceUid,observed=remoteRevision,force=remoteCheck
 remoteRevision=0;remoteCheck=false;liveDraining=true
 try{
  const result=await pull()
  if(!sessionCurrent(sid,uid))return
  if(result!=='done'){
   remoteRevision=Math.max(remoteRevision,observed);remoteCheck=remoteCheck||force
   if(result==='failed'){restartRealtime();return}
   // If a concurrent save settled before this deferred result reached us,
   // process the queued update once the current drain releases its lock.
  }
 }finally{if(sid===sessionId)liveDraining=false}
 // Notifications arriving during the read are coalesced; no polling.
 if(sessionCurrent(sid,uid)&&liveReady&&(remoteCheck||remoteRevision>revision))return drainRealtime()
}
// Wake events reconnect if necessary, never poll a healthy idle connection.
async function syncWake(){
 if(networkOffline()){stopRealtime();if(db)state(syncStatus());return}
 if(offlineOpening)return
 if(offlineOnly){
  const user=currentFirebaseUser()
  if(user)return resumeOnlineWorkspace(user)
  startAuthObserver();return
 }
 if(!db){startAuthObserver();return}
 void connectRealtime()
 if(dirty){if(writeFailures>=5)writeFailures=0;return push()}
 return drainRealtime()
}
dlg.addEventListener('close',()=>{if(db&&!writing)syncWake();if(typeof pwaTimerStateChanged==='function')pwaTimerStateChanged()})
window.addEventListener('focus',syncWake)
window.addEventListener('online',syncWake)
window.addEventListener('offline',()=>{stopRealtime();if(db)state(syncStatus())})
window.addEventListener('storage',event=>{
 if(event.key===offlineAccessKey&&offlineOnly&&!offlineAccessMatches(workspaceUid))logout('Bu cihazda oturum kapatıldı.',false)
 if(event.key===offlineSignoutKey&&event.newValue==='1'&&db)logout('Bu cihazda oturum kapatıldı.',false)
})
window.addEventListener('beforeunload',e=>{if(dirty&&durableVersion!==draftVersion||writing&&!draftKey){e.preventDefault();e.returnValue=true}})
document.addEventListener('visibilitychange',()=>{if(document.hidden){stopRealtime();liveFailures=0}else syncWake()})
window.addEventListener('pagehide',()=>stopRealtime())
window.addEventListener('pageshow',event=>{if(event.persisted)syncWake()})
setInterval(()=>{if(!db)return;if(lastDay!==now()||page==='bugun'&&(db.timer.start||Date.now()%60000<1000)||page==='denemeler'&&db.timer.start)tick();else if(page==='istatistik'&&db.timer.start&&!dlg.open&&Date.now()%60000<1000)render()},1000)

function finishAuthStartup(){
 authStartupPending=false
 if(typeof pwaTimerStateChanged==='function')pwaTimerStateChanged()
}
function startAuthObserver(){
 if(!startupStarted||fbBooted||offlineOpening||networkOffline())return
 fbBooted=true
 if(typeof observeFirebaseAuth==='function'){
  observeFirebaseAuth(async user=>{
   const initial=authStartupPending
   try{
    if(user&&(!db||workspaceUid!==user.uid||offlineOnly))await openFirebaseWorkspace(user)
    else if(!user&&workspaceUid)logout('Oturum kapatıldı.',false)
    else if(!user){
     revokeOfflineAccess()
     // Firebase's first result confirms there is no restored session.
     // Do not reset an already visible login/reset/signup form on later null events.
     if(initial)authScreen('signin',googleReturnError)
    }
   }finally{if(initial)finishAuthStartup()}
  },async error=>{
   fbBooted=false
   // A failed SDK load is not a confirmed sign-out. Retain the local copy.
   try{
    if(!db){
     const opened=await openOfflineWorkspace(undefined,true)
     if(!opened&&!db&&authStartupPending)authScreen('signin',error?.code==='odak/firebase-not-configured'?authErrorMessage(error):'Oturum doğrulanamadı. Bağlantını kontrol edip yeniden dene.')
    }
   }finally{finishAuthStartup()}
  })
 }
}
const continueStartup=()=>{
 clearLegacyDeviceData()
 startupStarted=true
 // A trusted device can show its last verified workspace without waiting for
 // Firebase/CDN/network traffic, even if the OS reports itself online.
 if(offlineAccess()||networkOffline()){
  openOfflineWorkspace(undefined,true).then(opened=>{
   if(opened||db)finishAuthStartup()
   if(!networkOffline()){startAuthObserver();return}
   if(!opened&&!db){authScreen('signin','İlk giriş için internet bağlantısı gerekiyor.');finishAuthStartup()}
  })
  return
 }
 // Without a trusted local workspace, wait for Firebase behind the splash.
 startAuthObserver()
}
// The style sheet may still be on its way; the opening screen stays until it is here.
const lastSheet=[...document.querySelectorAll('link[rel=stylesheet]')].pop()
if(lastSheet&&!lastSheet.sheet)lastSheet.addEventListener('load',continueStartup,{once:true})
else continueStartup()
