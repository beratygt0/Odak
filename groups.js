const groupIcons={default:'◎',book:'▤',star:'✶',users:'◉',flag:'⚑'}
const groupIconLabels={default:'Halka',book:'Kitap',star:'Yıldız',users:'Birlikte',flag:'Bayrak'}
const groupState={view:'home',page:1,loading:false,error:'',offline:false,home:null,discover:null,detail:null,inviteCode:'',joinTarget:null,requests:null,settings:false,goal:null,announcements:null}
const socialAvatarFallback='<svg class="social-avatar" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="23" r="11" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="M14 54c3.2-12.4 12-18 18-18s14.8 5.6 18 18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>'
function renderAvatar(key){
 const known={default:socialAvatarFallback}
 return known[key]||socialAvatarFallback
}
async function groupsApi(payload){
 if(!navigator.onLine)throw Error('offline')
 const token=typeof getFirebaseToken==='function'?await getFirebaseToken():''
 if(!token)throw Error('auth')
 const response=await fetch('/api/groups',{method:'POST',headers:{Authorization:'Bearer '+token,'content-type':'application/json'},body:JSON.stringify(payload),cache:'no-store',signal:AbortSignal.timeout(15000)})
 const data=await response.json().catch(()=>({}))
 if(!response.ok)throw Object.assign(Error(data.error||'groups'),{status:response.status,data})
 return data
}
function groupIcon(key){return '<span class="group-icon" aria-hidden="true">'+esc(groupIcons[key]||groupIcons.default)+'</span>'}
function groupRole(role){return role==='founder'?'Kurucu':role==='admin'?'Yönetici':'Üye'}
function groupAccessLabel(group){
 if(group.visibility==='private')return 'Özel'
 if(group.joinMode==='approval')return 'Onaydan sonra giriş'
 return 'Herkese açık'
}
function groupAccessValue(group){
 if(group.visibility==='private')return 'private'
 if(group.joinMode==='approval')return 'approval'
 return 'open'
}
function parseAccess(value){
 if(value==='private')return {visibility:'private',joinMode:'open'}
 if(value==='approval')return {visibility:'public',joinMode:'approval'}
 return {visibility:'public',joinMode:'open'}
}
function groupTodayMs(member){
 let ms=member.todayMs||0
 if(member.status==='studying'&&member.live?.start)ms+=Math.max(0,Date.now()-member.live.start)
 return ms
}
function renderGroupsPage(){
 let body=''
 if(groupState.offline)body='<section class="card"><p>Çevrimdışısın. Kişisel çalışman devam eder; gruplar bağlantı gelince yenilenir.</p></section>'
 else if(groupState.error)body='<section class="card"><p>'+esc(groupState.error)+'</p>'+btn('groups-reload','Yeniden dene')+'</section>'
 else if(groupState.view==='create')body=groupsCreateForm()
 else if(groupState.view==='discover')body=groupsDiscoverView()
 else if(groupState.view==='join')body=groupsJoinForm()
 else if(groupState.view==='detail')body=groupsDetailView()
 else body=groupsHomeView()
 const tabs=groupState.view==='detail'?'':
  '<div class="left tabs group-tabs">'+btn('groups-view:home','Gruplarım',groupState.view==='home'?'chosen':'')+btn('groups-view:discover','Keşfet',groupState.view==='discover'?'chosen':'')+btn('groups-view:join','Davet',groupState.view==='join'?'chosen':'')+'</div>'
 return '<div class="heading"><h1>Gruplar</h1></div>'+tabs+(groupState.loading?'<p class="muted" role="status">Gruplar yükleniyor…</p>':'')+body
}
function groupsHomeView(){
 const groups=groupState.home?.groups||[]
 return (groups.length?'<div class="group-list">'+groups.map(groupCard).join('')+'</div>':'<section class="card"><p>Henüz bir grubun yok. Oluşturabilir, davetle katılabilir veya keşfete bakabilirsin.</p></section>')+
  '<div class="group-actions">'+btn('groups-view:create','Grup oluştur','primary')+'</div>'
}
function groupCard(group){
 return '<button type="button" class="card group-card" data-act="groups-open:'+esc(group.id)+'">'+
  groupIcon(group.iconKey)+'<div class="grow"><b>'+esc(group.name)+'</b><small>'+esc(String(group.memberCount))+' üye · '+esc(groupRole(group.role))+' · '+esc(groupAccessLabel(group))+'</small>'+
  (group.description?'<small class="group-desc">'+esc(group.description)+'</small>':'')+'</div></button>'
}
function iconPicker(selected='default'){
 return '<fieldset class="group-icons"><legend>Simge</legend><div>'+Object.keys(groupIcons).map(key=>
  '<label class="group-icon-pick'+(key===selected?' chosen':'')+'"><input type="radio" name="iconKey" value="'+key+'" '+(key===selected?'checked':'')+'>'+groupIcon(key)+'<span>'+esc(groupIconLabels[key])+'</span></label>'
 ).join('')+'</div></fieldset>'
}
function accessPicker(selected='open'){
 const options=[['open','Herkese açık'],['approval','Onaydan sonra giriş'],['private','Özel']]
 return '<fieldset class="group-access"><legend>Gizlilik</legend><div>'+options.map(([value,label])=>
  '<label class="group-choice'+(value===selected?' chosen':'')+'"><input type="radio" name="access" value="'+value+'" '+(value===selected?'checked':'')+'>'+label+'</label>'
 ).join('')+'</div></fieldset>'
}
function groupsCreateForm(){
 return '<section class="card"><form id="group-create" class="group-form"><label>Ad<input name="name" maxlength="40" required></label>'+
  '<label>Bu gruptaki takma adın<input name="nickname" maxlength="24" required></label>'+
  '<label>Açıklama<textarea name="description" rows="4"></textarea></label>'+
  iconPicker()+accessPicker()+
  '<button class="primary">Oluştur</button></form></section>'
}
function groupsJoinForm(){
 const target=groupState.joinTarget
 return '<section class="card"><form id="group-join" class="group-form">'+
  (target?'<p>'+esc(target.name)+' grubuna katıl</p>':'<label>Davet kodu<input name="inviteCode" maxlength="64" required></label>')+
  '<label>Bu gruptaki takma adın<input name="nickname" maxlength="24" required></label>'+
  '<button class="primary">'+(target?.joinMode==='approval'?'Başvur':'Katıl')+'</button></form></section>'
}
function groupsDiscoverView(){
 const data=groupState.discover||{groups:[],page:1,hasMore:false}
 return (data.groups.length?'<div class="group-list">'+data.groups.map(g=>'<article class="card group-card">'+groupIcon(g.iconKey)+'<div class="grow"><b>'+esc(g.name)+'</b><small>'+esc(String(g.memberCount))+' üye · '+esc(groupAccessLabel(g))+'</small>'+(g.description?'<small class="group-desc">'+esc(g.description)+'</small>':'')+'</div>'+(g.joined?btn('groups-open:'+g.id,'Aç'):g.visibility==='private'?btn('groups-view:join','Davetle gir'):btn('groups-join-open:'+g.id,g.joinMode==='approval'?'Başvur':'Katıl'))+'</article>').join('')+'</div>':'<section class="card"><p>Henüz grup yok.</p></section>')+
  '<div class="group-actions">'+(data.page>1?btn('groups-page:'+(data.page-1),'Önceki'):'')+(data.hasMore?btn('groups-page:'+(data.page+1),'Sonraki'):'')+'</div>'
}
function groupsDetailView(){
 const detail=groupState.detail
 if(!detail)return '<section class="card"><p>Grup yükleniyor…</p></section>'
 const group=detail.group
 const members=detail.members||[]
 const room=members.length?members.map(m=>m.blocked?'<article class="group-member"><b>Engelli üye</b></article>':'<article class="group-member'+(m.status==='studying'?' studying':'')+'">'+renderAvatar(m.avatarKey)+'<div class="grow"><b>'+esc(m.nickname||'Üye')+'</b><small>'+esc(groupRole(m.role))+' · '+groupMemberStatus(m)+'</small><small class="group-today" data-today="'+esc(String(m.todayMs||0))+'" data-start="'+(m.status==='studying'&&m.live?.start?esc(String(m.live.start)):'')+'">Bugün '+duration(groupTodayMs(m))+'</small></div>'+(detail.me?.memberId!==m.memberId?'<div class="group-member-actions">'+btn('groups-report-member:'+m.memberId,'Bildir','text')+btn('groups-block:'+m.memberId,'Engelle','text')+'</div>':'')+'</article>').join(''):'<p>Üye listesi yok.</p>'
 return '<section class="card group-room-card"><div class="group-hero">'+groupIcon(group.iconKey)+'<div><h2>'+esc(group.name)+'</h2><p>'+esc(String(group.memberCount))+' üye · '+esc(groupAccessLabel(group))+'</p></div></div>'+
  (group.description?'<p class="group-desc">'+esc(group.description)+'</p>':'')+
  '<div class="group-members">'+room+'</div></section>'+
  groupsManageCard()+
  '<div class="group-actions">'+btn('groups-settings',groupState.settings?'Ayarları kapat':'Ayarlar')+btn('groups-report-group','Grubu bildir')+(detail.me?.role!=='founder'?btn('groups-leave','Ayrıl'):'')+btn('groups-view:home','Gruplarım')+'</div>'
}
function groupsManageCard(){
 if(!groupState.settings)return ''
 const detail=groupState.detail
 if(!detail)return ''
 const role=detail.me?.role
 const staff=role==='founder'||role==='admin'
 const members=(detail.members||[]).filter(m=>!m.blocked&&m.memberId!==detail.me?.memberId)
 const requests=(groupState.requests||[]).map(row=>'<article class="card"><b>'+esc(row.nickname||'Üye')+'</b>'+btn('groups-approve:'+row.requestId,'Kabul')+btn('groups-reject:'+row.requestId,'Reddet')+'</article>').join('')
 const roster=members.map(m=>'<article class="card"><b>'+esc(m.nickname||'Üye')+'</b><small>'+esc(groupRole(m.role))+'</small>'+(role==='founder'&&m.role!=='founder'?btn(m.role==='admin'?'groups-make-member:'+m.memberId:'groups-make-admin:'+m.memberId,m.role==='admin'?'Üye yap':'Yönetici yap'):'')+(staff&&(role==='founder'||m.role==='member')?btn('groups-kick:'+m.memberId,'Çıkar'):'')+(role==='founder'?btn('groups-transfer:'+m.memberId,'Kuruculuğu öner'):'')+'</article>').join('')
 let html=''
 if(detail.transfer?.mine)html+='<section class="card"><p>Kuruculuk sana önerildi.</p>'+btn('groups-transfer-accept','Kabul et','primary')+'</section>'
 if(role==='founder'){
  const group=detail.group
  html+='<section class="card"><form id="group-settings" class="group-form"><label>Ad<input name="name" maxlength="40" value="'+esc(group.name)+'" required></label>'+
   '<label>Açıklama<textarea name="description" rows="4">'+esc(group.description||'')+'</textarea></label>'+
   iconPicker(group.iconKey)+accessPicker(groupAccessValue(group))+
   '<button class="primary">Ayarları kaydet</button></form>'+
   btn('groups-invite-renew','Daveti yenile')+btn('groups-delete','Grubu sil')+
   (detail.transfer?.offered?'<p>Kuruculuk önerisi bekleniyor.</p>'+btn('groups-transfer-cancel','Öneriyi iptal et'):'')+
   '</section>'
 }
 if(staff)html+='<section class="card"><b>Başvurular</b>'+(requests||'<p>Bekleyen başvuru yok.</p>')+'</section><section class="card"><b>Üyeler</b>'+(roster||'<p>Başka üye yok.</p>')+'</section>'
 html+=groupsAnnounceCard()+groupsGoalCard()
 return '<div class="group-list">'+html+'</div>'
}
function groupsAnnounceCard(){
 const data=groupState.announcements
 const rows=(data?.announcements||[]).map(item=>'<article class="card group-announce"><p>'+esc(item.body)+'</p>'+btn('groups-report-announce:'+item.id,'Bildir')+(data.canEdit?btn('groups-announce-edit:'+item.id,'Düzenle')+btn('groups-announce-delete:'+item.id,'Sil'):'')+'</article>').join('')
 return '<div class="group-announces"><b>Duyurular</b>'+(rows||'<p>Duyuru yok.</p>')+(data?.canEdit?'<form id="group-announce" class="group-form"><label>Duyuru<textarea name="body" maxlength="280" required></textarea></label><input type="hidden" name="id" value="'+esc(groupState.announceEdit||'')+'"><button class="primary">'+(groupState.announceEdit?'Güncelle':'Yayınla')+'</button></form>':'')+'</div>'
}
function groupsGoalCard(){
 const data=groupState.goal
 if(!data)return ''
 const goal=data.goal
 if(!goal)return data.canEdit?'<form id="group-goal"><label>Haftalık hedef (saat)<input name="hours" type="number" min="1" max="200" required></label><button class="primary">Hedefi kaydet</button></form>':''
 const pct=Math.min(100,Math.round((goal.progressMs||0)*100/Math.max(1,goal.targetMs)))
 return '<div class="group-goal'+(goal.celebrate?' celebrate':'')+'"><b>Haftalık hedef</b><p>'+duration(goal.progressMs||0)+' / '+duration(goal.targetMs||0)+' · %'+pct+'</p>'+(goal.celebrate?'<p>Bu haftanın hedefi tamamlandı.</p>':'')+(data.canEdit?'<form id="group-goal"><label>Haftalık hedef (saat)<input name="hours" type="number" min="1" max="200" value="'+Math.max(1,Math.round(goal.targetMs/3600000))+'" required></label><button class="primary">Hedefi güncelle</button></form>'+btn('groups-goal-clear','Hedefi arşivle'):'')+'</div>'
}
async function refreshGroups(){
 if(page!=='gruplar'||!db)return
 groupState.loading=true;groupState.error='';groupState.offline=!navigator.onLine
 if(groupState.offline){groupState.loading=false;render();return}
 try{
  if(groupState.view==='discover')groupState.discover=await groupsApi({action:'discover',page:groupState.page,pageSize:20})
  else if(groupState.view==='detail'&&groupState.detailId){
   groupState.detail=await groupsApi({action:'get',groupId:groupState.detailId})
   groupState.goal=await groupsApi({action:'goalGet',groupId:groupState.detailId})
   groupState.announcements=await groupsApi({action:'announceList',groupId:groupState.detailId})
   groupState.requests=null
   if(groupState.detail?.me?.role==='founder'||groupState.detail?.me?.role==='admin')groupState.requests=(await groupsApi({action:'requests',groupId:groupState.detailId})).requests
  }
  else groupState.home=await groupsApi({action:'list'})
 }catch(e){
  groupState.offline=e.message==='offline'||!navigator.onLine
  groupState.error=groupState.offline?'':e.message==='auth'?'Gruplar için giriş gerekli.':'Gruplar yüklenemedi.'
 }
 groupState.loading=false
 if(page==='gruplar')render()
}
function bindGroupForms(){
 const create=$('#group-create'),join=$('#group-join'),goalForm=$('#group-goal'),settingsForm=$('#group-settings'),announceForm=$('#group-announce')
 if(create)create.onsubmit=async e=>{
  e.preventDefault()
  const f=Object.fromEntries(new FormData(create))
  const access=parseAccess(f.access)
  try{
   const created=await groupsApi({action:'create',name:f.name,description:f.description,iconKey:f.iconKey,nickname:f.nickname,visibility:access.visibility,joinMode:access.joinMode})
   if(created.inviteCode)toast('Davet kodu: '+created.inviteCode)
   groupState.view='detail';groupState.detailId=created.groupId;groupState.settings=false
   await refreshGroups()
  }catch{toast('Grup oluşturulamadı.')}
 }
 if(join)join.onsubmit=async e=>{
  e.preventDefault()
  const f=Object.fromEntries(new FormData(join))
  try{
   let groupId=groupState.joinTarget?.id,inviteCode=f.inviteCode
   if(!groupId){
    const resolved=await groupsApi({action:'resolveInvite',inviteCode})
    groupId=resolved.group.id
   }
   const joined=await groupsApi({action:'join',groupId,inviteCode,nickname:f.nickname})
   toast(joined.status==='pending'?'Başvurun alındı.':'Gruba katıldın.')
   groupState.view=joined.status==='pending'?'home':'detail'
   groupState.detailId=joined.status==='pending'?'':groupId
   groupState.joinTarget=null
   await refreshGroups()
  }catch{toast('Katılınamadı. Davet kodunu ve takma adı kontrol et.')}
 }
 if(goalForm)goalForm.onsubmit=async e=>{
  e.preventDefault()
  const hours=Number(new FormData(goalForm).get('hours'))
  try{
   await groupsApi({action:'goalSet',groupId:groupState.detailId,targetMs:Math.round(hours*3600000)})
   toast('Haftalık hedef kaydedildi.')
   await refreshGroups()
  }catch{toast('Hedef kaydedilemedi.')}
 }
 if(settingsForm)settingsForm.onsubmit=async e=>{
  e.preventDefault()
  const f=Object.fromEntries(new FormData(settingsForm))
  const access=parseAccess(f.access)
  try{
   const saved=await groupsApi({action:'updateGroup',groupId:groupState.detailId,name:f.name,description:f.description,iconKey:f.iconKey,visibility:access.visibility,joinMode:access.joinMode})
   if(saved.inviteCode)toast('Davet kodu: '+saved.inviteCode)
   else toast('Grup ayarları kaydedildi.')
   await refreshGroups()
  }catch{toast('Ayarlar kaydedilemedi.')}
 }
 if(announceForm)announceForm.onsubmit=async e=>{
  e.preventDefault()
  const f=Object.fromEntries(new FormData(announceForm))
  try{
   await groupsApi({action:'announceSet',groupId:groupState.detailId,id:f.id||undefined,body:f.body})
   groupState.announceEdit=''
   toast('Duyuru kaydedildi.')
   await refreshGroups()
  }catch(err){toast(err.data?.error==='announce_limit'?'En fazla 8 duyuru tutulur.':'Duyuru kaydedilemedi.')}
 }
}
function groupMemberStatus(member){
 if(member.status==='stale')return 'Veri güncel değil'
 if(member.status==='break')return 'Mola'
 if(member.status==='studying')return 'Çalışıyor'
 return 'Aktif oturum yok'
}
const groupLive={socket:null,groupId:'',retry:0,timer:null,fallbackAt:0,heartbeat:null,clock:null}
function currentPresence(){
 if(!db)return {status:'idle',start:0,lesson:null}
 if(db.timer.start)return {status:'studying',start:db.timer.start,lesson:db.timer.s}
 if(active())return {status:'break',start:0,lesson:db.timer.s}
 return {status:'idle',start:0,lesson:null}
}
const socialTimer={sessionId:'',timerRun:''}
async function syncSocialTimer(){
 if(!db||!navigator.onLine||typeof getFirebaseToken!=='function')return
 const run=typeof timerIdentity==='function'?timerIdentity(db.timer):''
 try{
  if(db.timer.start){
   if(!socialTimer.sessionId||socialTimer.timerRun!==run){
    const started=await groupsApi({action:'timerStart',timerRun:run,lesson:db.timer.s})
    socialTimer.sessionId=started.sessionId;socialTimer.timerRun=run
   }else await groupsApi({action:'timerResume',sessionId:socialTimer.sessionId})
  }else if(active()&&socialTimer.sessionId){
   await groupsApi({action:'timerPause',sessionId:socialTimer.sessionId})
  }else if(!active()&&socialTimer.sessionId){
   await groupsApi({action:'timerFinish',sessionId:socialTimer.sessionId})
   socialTimer.sessionId='';socialTimer.timerRun=''
  }
 }catch{}
}
async function groupsPresenceChanged(){
 if(!navigator.onLine||typeof getFirebaseToken!=='function')return
 const presence=currentPresence()
 try{await groupsApi({action:'presence',status:presence.status,start:presence.start,lesson:presence.lesson,eventId:id().replace(/-/g,'').slice(0,16)})}catch{}
 await syncSocialTimer()
 schedulePresenceHeartbeat()
}
function schedulePresenceHeartbeat(){
 clearTimeout(groupLive.heartbeat)
 if(!db||!active()||!navigator.onLine)return
 groupLive.heartbeat=setTimeout(()=>groupsPresenceChanged(),45000)
}
function stopGroupRoom(){
 if(groupLive.socket){try{groupLive.socket.close()}catch{};groupLive.socket=null}
 clearTimeout(groupLive.timer);if(typeof clearInterval==='function')clearInterval(groupLive.clock)
 groupLive.groupId=''
}
async function connectGroupRoom(){
 if(!groupState.detailId||groupState.view!=='detail'||page!=='gruplar'||!navigator.onLine)return stopGroupRoom()
 if(groupLive.socket&&groupLive.groupId===groupState.detailId)return
 stopGroupRoom()
 const token=typeof getFirebaseToken==='function'?await getFirebaseToken():''
 if(!token||typeof WebSocket!=='function')return scheduleGroupFallback()
 const endpoint=new URL('/api/groups/live',location.href)
 endpoint.protocol=endpoint.protocol==='https:'?'wss:':'ws:'
 endpoint.searchParams.set('group',groupState.detailId)
 try{
  const socket=new WebSocket(endpoint.href,['odak-groups-v1',token])
  groupLive.socket=socket;groupLive.groupId=groupState.detailId
  socket.onmessage=event=>{
   if(groupLive.socket!==socket)return
   let message
   try{message=JSON.parse(event.data)}catch{return}
   if(message?.type==='snapshot'&&message.group){groupState.detail={...groupState.detail,group:message.group,me:message.me,members:message.members};if(page==='gruplar')render()}
   if(message?.type==='presence'&&message.member&&groupState.detail?.members){
    groupState.detail.members=groupState.detail.members.map(m=>m.memberId===message.member.memberId?{...m,...message.member}:m)
    if(page==='gruplar'&&groupState.view==='detail')render()
   }
  }
  socket.onclose=()=>{
   if(groupLive.socket!==socket)return
   groupLive.socket=null
   const wait=Math.min(30000,1000*2**groupLive.retry++)
   groupLive.timer=setTimeout(()=>connectGroupRoom(),wait)
  }
 }catch{scheduleGroupFallback()}
 scheduleGroupFallback()
 startGroupClock()
}
function startGroupClock(){
 if(typeof clearInterval==='function')clearInterval(groupLive.clock)
 groupLive.clock=setInterval(()=>{
  if(page!=='gruplar'||groupState.view!=='detail')return
  for(const node of document.querySelectorAll?.('.group-today')||[]){
   const start=+node.dataset.start,base=+node.dataset.today||0
   node.textContent='Bugün '+duration(base+(start?Math.max(0,Date.now()-start):0))
  }
 },1000)
}
async function scheduleGroupFallback(){
 if(groupLive.socket||!groupState.detailId||Date.now()-groupLive.fallbackAt<60000)return
 groupLive.fallbackAt=Date.now()
 try{
  groupState.detail=await groupsApi({action:'room',groupId:groupState.detailId})
  if(page==='gruplar'&&groupState.view==='detail')render()
 }catch{}
}
function syncGroupRoom(){
 if(page==='gruplar'&&groupState.view==='detail'&&groupState.detailId)connectGroupRoom()
 else stopGroupRoom()
 schedulePresenceHeartbeat()
}
async function groupsAct(a,k){
 if(a==='groups-reload')return refreshGroups()
 if(a==='groups-view'){groupState.view=k;groupState.page=1;groupState.settings=false;if(k!=='join')groupState.joinTarget=null;if(k==='home'||k==='discover')await refreshGroups();else render();return}
 if(a==='groups-open'){groupState.view='detail';groupState.detailId=k;groupState.settings=false;await refreshGroups();return}
 if(a==='groups-settings'){groupState.settings=!groupState.settings;render();return}
 if(a==='groups-goal-clear'){try{await groupsApi({action:'goalClear',groupId:groupState.detailId});await refreshGroups()}catch{toast('Hedef arşivlenemedi.')}return}
 if(a==='groups-leave'){try{await groupsApi({action:'leave',groupId:groupState.detailId});groupState.view='home';groupState.detailId='';await refreshGroups()}catch(err){toast(err.data?.error==='founder_must_transfer'?'Kurucu ayrılmadan önce kuruculuğu devretmeli.':'Ayrılamadın.')}return}
 if(a==='groups-approve'){try{await groupsApi({action:'approve',groupId:groupState.detailId,requestId:k});await refreshGroups()}catch{toast('Başvuru kabul edilemedi.')}return}
 if(a==='groups-reject'){try{await groupsApi({action:'reject',groupId:groupState.detailId,requestId:k});await refreshGroups()}catch{toast('Başvuru reddedilemedi.')}return}
 if(a==='groups-kick'){try{await groupsApi({action:'kick',groupId:groupState.detailId,memberId:k});await refreshGroups()}catch{toast('Üye çıkarılamadı.')}return}
 if(a==='groups-make-admin'||a==='groups-make-member'){try{await groupsApi({action:'setRole',groupId:groupState.detailId,memberId:k,role:a==='groups-make-admin'?'admin':'member'});await refreshGroups()}catch{toast('Rol değiştirilemedi.')}return}
 if(a==='groups-transfer'){try{await groupsApi({action:'transferOffer',groupId:groupState.detailId,memberId:k});await refreshGroups()}catch{toast('Devir önerilemedi.')}return}
 if(a==='groups-transfer-accept'){try{await groupsApi({action:'transferAccept',groupId:groupState.detailId});await refreshGroups()}catch{toast('Devir kabul edilemedi.')}return}
 if(a==='groups-transfer-cancel'){try{await groupsApi({action:'transferCancel',groupId:groupState.detailId});await refreshGroups()}catch{toast('Devir iptal edilemedi.')}return}
 if(a==='groups-invite-renew'){try{const invited=await groupsApi({action:'invite',groupId:groupState.detailId,renew:true});if(invited.inviteCode)toast('Davet kodu: '+invited.inviteCode);await refreshGroups()}catch{toast('Davet yenilenemedi.')}return}
 if(a==='groups-delete'){if(typeof confirm==='function'&&!confirm('Grup silinsin mi? Üyelerin kişisel kayıtları kalır.'))return;try{await groupsApi({action:'deleteGroup',groupId:groupState.detailId});groupState.view='home';groupState.detailId='';await refreshGroups()}catch{toast('Grup silinemedi.')}return}
 if(a==='groups-announce-edit'){groupState.announceEdit=k;render();const form=typeof $==='function'?$('#group-announce'):null;const item=(groupState.announcements?.announcements||[]).find(row=>row.id===k);if(form&&item)form.body.value=item.body;return}
 if(a==='groups-announce-delete'){try{await groupsApi({action:'announceDelete',groupId:groupState.detailId,id:k});await refreshGroups()}catch{toast('Duyuru silinemedi.')}return}
 if(a==='groups-block'){try{await groupsApi({action:'block',groupId:groupState.detailId,memberId:k});toast('Üye engellendi.');await refreshGroups()}catch{toast('Engellenemedi.')}return}
 if(a==='groups-report-member'||a==='groups-report-group'||a==='groups-report-announce'){
  const reason=typeof prompt==='function'?prompt('Kısa bildirim nedeni'):'bildirim'
  if(!reason)return
  try{
   await groupsApi({action:'report',groupId:groupState.detailId,kind:a==='groups-report-member'?'member':a==='groups-report-announce'?'announcement':'group',memberId:a==='groups-report-member'?k:undefined,announcementId:a==='groups-report-announce'?k:undefined,reason})
   toast('Bildirim alındı.')
  }catch(err){toast(err.data?.error==='report_limited'?'Çok fazla bildirim gönderdin.':'Bildirim gönderilemedi.')}
  return
 }
 if(a==='groups-page'){groupState.page=+k;await refreshGroups();return}
 if(a==='groups-join-open'){
  const found=(groupState.discover?.groups||[]).find(g=>g.id===k)
  groupState.joinTarget=found||{id:k,name:'Grup',joinMode:'open'}
  groupState.view='join'
  render()
 }
}
