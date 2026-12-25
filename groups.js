const groupEmblem='<circle cx="8.2" cy="8.1" r="2.15"/><circle cx="15.8" cy="8.1" r="2.15"/><circle cx="12" cy="7.15" r="2.35"/><path d="M4.4 18.4c.55-2.7 2.15-4.15 3.85-4.15 1.15 0 2.05.55 2.7 1.45"/><path d="M19.6 18.4c-.55-2.7-2.15-4.15-3.85-4.15-1.15 0-2.05.55-2.7 1.45"/><path d="M8.1 15.7c.7-1.55 2-2.4 3.9-2.4s3.2.85 3.9 2.4"/><path d="M6.4 19.15h11.2"/>'
const groupState={view:'home',page:1,query:'',period:'day',loading:false,error:'',offline:false,home:null,discover:null,detail:null,inviteCode:'',joinTarget:null,requests:null,settings:false,settingsSection:'',goal:null,announcements:null,memberId:'',memberProfile:null,descOpen:false,createKey:''}
const socialAvatarFallback='<svg class="social-avatar" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="23" r="11" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="M14 54c3.2-12.4 12-18 18-18s14.8 5.6 18 18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>'
function renderAvatar(key){
 const known={default:socialAvatarFallback}
 return known[key]||socialAvatarFallback
}
async function groupsToken(){
 if(typeof getFirebaseToken!=='function')return ''
 for(let i=0;i<25;i++){
  const token=await getFirebaseToken()
  if(token)return token
  if(!db)return ''
  await new Promise(resolve=>setTimeout(resolve,200))
 }
 return typeof getFirebaseToken==='function'?await getFirebaseToken():''
}
async function groupsApi(payload){
 if(!navigator.onLine)throw Error('offline')
 const token=await groupsToken()
 if(!token)throw Error('auth')
 const response=await fetch('/api/groups',{method:'POST',headers:{Authorization:'Bearer '+token,'content-type':'application/json'},body:JSON.stringify(payload),cache:'no-store',signal:AbortSignal.timeout(15000)})
 const data=await response.json().catch(()=>({}))
 if(!response.ok)throw Object.assign(Error(data.error||'groups'),{status:response.status,data})
 return data
}
function groupIcon(){
 return '<span class="group-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'+groupEmblem+'</svg></span>'
}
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
function groupSummary(text,limit=92){
 const value=String(text||'').trim()
 if(value.length<=limit)return value
 return value.slice(0,limit).trim()+'…'
}
function groupPeriodMs(member){
 const period=groupState.period||'day'
 let ms=period==='week'?member.weekMs||0:period==='month'?member.monthMs||0:member.todayMs||0
 if(member.status==='studying'&&member.live){
  const base=Number.isSafeInteger(member.live.elapsed)?member.live.elapsed:0
  const seen=member.live.seen||0
  ms+=base+(seen?Math.max(0,monoNow()-seen):0)
 }
 return ms
}
function groupPeriodLabel(){
 return groupState.period==='week'?'Haftalık':groupState.period==='month'?'Aylık':'Bugün'
}
function groupLessonName(lesson){
 if(lesson==null||typeof courses==='undefined'||!courses[lesson])return ''
 return courses[lesson][0]||''
}
function groupSlots(){
 const used=groupState.home?.slots?.used??(groupState.home?.groups||[]).length
 return {used,max:groupState.home?.slots?.max||3,full:used>=3}
}
function groupFail(err,fallback){
 if(err?.data?.error==='group_limit'||err?.message==='group_limit')return 'En fazla 3 gruba üye olabilirsin.'
 return fallback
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
 const nested=groupState.view==='detail'||groupState.view==='create'||groupState.view==='join'
 const tabs=nested?'':
  '<div class="left tabs group-tabs">'+btn('groups-view:home','Gruplarım',groupState.view==='home'?'chosen':'')+btn('groups-view:discover','Keşfet',groupState.view==='discover'?'chosen':'')+btn('groups-view:join','Davet',groupState.view==='join'?'chosen':'')+'</div>'
 const slots=groupSlots()
 const create=groupState.view==='home'&&!slots.full?btn('groups-view:create','Grup oluştur','primary'):''
 return '<div class="groups-shell"><div class="heading group-heading"><div><h1>Gruplar</h1>'+(groupState.view==='home'&&groupState.home?'<p class="sub">'+esc(String(slots.used))+' / 3 grup</p>':'')+'</div>'+create+'</div>'+tabs+(groupState.loading?'<p class="muted" role="status">Gruplar yükleniyor…</p>':'')+body+'</div>'
}
function groupsHomeView(){
 const groups=groupState.home?.groups||[]
 const slots=groupSlots()
 return (groups.length?'<div class="group-list">'+groups.map(groupCard).join('')+'</div>':'<section class="card group-empty"><p>Henüz bir grubun yok.</p><small>Keşfet’ten bakabilir, davet kodu kullanabilir veya yeni grup oluşturabilirsin.</small></section>')+
  (slots.full?'<p class="muted">Üç grup sınırına ulaştın. Yeni gruba katılmak için birinden ayrılman gerekir.</p>':'')
}
function groupCard(group){
 const studying=group.studyingCount?esc(String(group.studyingCount))+' çalışıyor':'Şu an çalışan yok'
 return '<button type="button" class="card group-card" data-act="groups-open:'+esc(group.id)+'">'+
  groupIcon()+'<div class="grow"><b>'+esc(group.name)+'</b><small>'+esc(String(group.memberCount))+' üye · '+studying+'</small>'+
  (group.description?'<small class="group-desc group-desc-clip">'+esc(groupSummary(group.description,88))+'</small>':'')+'</div></button>'
}
function accessPicker(selected='open'){
 const options=[['open','Herkese açık'],['approval','Onaydan sonra giriş'],['private','Özel']]
 return '<fieldset class="group-access"><legend>Gizlilik</legend><div>'+options.map(([value,label])=>
  '<label class="group-choice"><input type="radio" name="access" value="'+value+'" '+(value===selected?'checked':'')+'>'+label+'</label>'
 ).join('')+'</div></fieldset>'
}
function groupsCreateForm(){
 if(groupSlots().full)return '<section class="card"><p>En fazla 3 gruba üye olabilirsin.</p>'+btn('groups-view:home','Gruplarım')+'</section>'
 return '<section class="card"><form id="group-create" class="group-form"><label>Ad<input name="name" maxlength="40" required></label>'+
  '<label>Bu gruptaki takma adın<input name="nickname" maxlength="24" required></label>'+
  accessPicker()+
  '<label>Açıklama<textarea name="description" rows="3" maxlength="8000"></textarea></label>'+
  '<p class="group-note">Katılınca çalışma istatistiklerin grup üyelerine görünür.</p>'+
  '<div class="group-actions"><button class="primary">Oluştur</button>'+btn('groups-view:home','Vazgeç')+'</div></form></section>'
}
function groupsJoinForm(){
 const target=groupState.joinTarget
 if(groupSlots().full)return '<section class="card"><p>En fazla 3 gruba üye olabilirsin.</p>'+btn('groups-view:home','Gruplarım')+'</section>'
 return '<section class="card"><form id="group-join" class="group-form">'+
  (target?'<div class="group-hero">'+groupIcon()+'<div><b>'+esc(target.name)+'</b><small>'+esc(groupAccessLabel(target))+'</small></div></div>':'<label>Davet kodu<input name="inviteCode" maxlength="64" required></label>')+
  '<label>Bu gruptaki takma adın<input name="nickname" maxlength="24" required></label>'+
  '<p class="group-note">Katılınca çalışma istatistiklerin grup üyelerine görünür.</p>'+
  '<div class="group-actions"><button class="primary">'+(target?.joinMode==='approval'?'Başvur':'Katıl')+'</button>'+btn('groups-view:home','Vazgeç')+'</div></form></section>'
}
function groupsDiscoverView(){
 const data=groupState.discover||{groups:[],page:1,hasMore:false}
 const slots=groupSlots()
 return '<form id="group-search" class="group-search"><label>Ada göre ara<input name="q" maxlength="40" value="'+esc(groupState.query||'')+'"></label><button class="soft">Ara</button></form>'+
  (data.groups.length?'<div class="group-list">'+data.groups.map(g=>'<article class="card group-card">'+groupIcon()+'<div class="grow"><b>'+esc(g.name)+'</b><small>'+esc(String(g.memberCount))+' üye · '+esc(groupAccessLabel(g))+'</small>'+(g.description?'<small class="group-desc group-desc-clip">'+esc(groupSummary(g.description,88))+'</small>':'')+'</div>'+(g.joined?btn('groups-open:'+g.id,'Aç'):g.visibility==='private'?btn('groups-view:join','Davetle gir'):slots.full?btn('groups-view:home','Sınır dolu'):btn('groups-join-open:'+g.id,g.joinMode==='approval'?'Başvur':'Katıl'))+'</article>').join('')+'</div>':'<section class="card group-empty"><p>'+(groupState.query?'Bu ada uyan grup yok.':'Henüz grup yok.')+'</p></section>')+
  '<div class="group-actions">'+(data.page>1?btn('groups-page:'+(data.page-1),'Önceki'):'')+(data.hasMore?btn('groups-page:'+(data.page+1),'Sonraki'):'')+'</div>'
}
function groupsDetailView(){
 const detail=groupState.detail
 if(!detail)return '<section class="card"><p>Grup yükleniyor…</p></section>'
 if(groupState.memberId)return groupsMemberProfileView()
 if(groupState.settings)return groupsSettingsView()
 const group=detail.group
 if(!detail.me){
  return '<section class="card group-room-card"><div class="group-hero">'+groupIcon()+'<div><h2>'+esc(group.name)+'</h2><p>'+esc(String(group.memberCount))+' üye · '+esc(groupAccessLabel(group))+'</p></div></div>'+
   (group.description?'<p class="group-desc">'+esc(group.description)+'</p>':'')+
   '<p class="group-note">Üye istatistikleri yalnız grup üyelerine görünür.</p>'+
   '<div class="group-actions">'+(group.visibility==='private'?btn('groups-view:join','Davetle gir','primary'):btn('groups-join-open:'+group.id,group.joinMode==='approval'?'Başvur':'Katıl','primary'))+btn('groups-view:discover','Keşfet')+'</div></section>'
 }
 const members=[...(detail.members||[])].sort((a,b)=>groupPeriodMs(b)-groupPeriodMs(a)||String(a.memberId).localeCompare(String(b.memberId)))
 const studying=detail.studyingCount??members.filter(m=>m.status==='studying').length
 const desc=group.description||''
 const room=members.length?members.map((m,i)=>m.blocked?'<article class="group-member"><b>Engelli üye</b></article>':
  '<button type="button" class="group-member'+(m.status==='studying'?' studying':'')+'" data-act="groups-member:'+esc(m.memberId)+'">'+
  '<span class="group-rank">'+esc(String(i+1))+'</span>'+renderAvatar(m.avatarKey)+
  '<div class="grow"><b>'+esc(m.nickname||'Üye')+'</b>'+(groupMemberStatus(m)?'<small>'+groupMemberStatus(m)+(m.status==='studying'&&groupLessonName(m.live?.lesson)?' · '+esc(groupLessonName(m.live.lesson)):'')+'</small>':'')+
  '<small class="group-time" data-today="'+esc(String(m.todayMs||0))+'" data-week="'+esc(String(m.weekMs||0))+'" data-month="'+esc(String(m.monthMs||0))+'" data-elapsed="'+(m.status==='studying'&&Number.isSafeInteger(m.live?.elapsed)?esc(String(m.live.elapsed)):'')+'" data-seen="'+(m.status==='studying'&&m.live?.seen?esc(String(m.live.seen)):'')+'">'+esc(groupPeriodLabel())+' '+duration(groupPeriodMs(m))+'</small></div></button>').join(''):'<p>Üye listesi yok.</p>'
 return '<section class="card group-room-card"><div class="group-hero">'+groupIcon()+'<div class="grow"><h2>'+esc(group.name)+'</h2><p>'+esc(String(group.memberCount))+' üye · '+esc(String(studying))+' çalışıyor</p></div>'+
  '<button type="button" class="icon" data-act="groups-settings" aria-label="Ayarlar" title="Ayarlar">'+ic('settings')+'</button></div>'+
  (desc?'<p class="group-desc">'+(groupState.descOpen||desc.length<140?esc(desc):esc(groupSummary(desc,140)))+'</p>'+(desc.length>=140?btn('groups-desc',groupState.descOpen?'Kısalt':'Devamını gör','text'):''):'')+
  groupsGoalBanner()+groupsAnnounceList()+
  '<div class="left tabs group-periods">'+btn('groups-period:day','Bugün',groupState.period==='day'?'chosen':'')+btn('groups-period:week','Haftalık',groupState.period==='week'?'chosen':'')+btn('groups-period:month','Aylık',groupState.period==='month'?'chosen':'')+'</div>'+
  '<div class="group-members">'+room+'</div></section>'+
  (detail.transfer?.mine?'<section class="card"><p>Kuruculuk sana önerildi.</p>'+btn('groups-transfer-accept','Kabul et','primary')+'</section>':'')+
  '<div class="group-actions">'+btn('groups-view:home','Gruplarım')+'</div>'
}
function groupsGoalBanner(){
 const goal=groupState.goal?.goal
 if(!goal)return ''
 const pct=Math.min(100,Math.round((goal.progressMs||0)*100/Math.max(1,goal.targetMs)))
 return '<div class="group-goal'+(goal.celebrate?' celebrate':'')+'"><b>Haftalık hedef</b><div class="group-goal-bar" aria-hidden="true"><span style="width:'+pct+'%"></span></div><p>'+duration(goal.progressMs||0)+' / '+duration(goal.targetMs||0)+'</p>'+(goal.celebrate?'<p>Bu haftanın hedefi tamamlandı.</p>':'')+'</div>'
}
function groupsAnnounceList(){
 const rows=(groupState.announcements?.announcements||[]).map(item=>'<article class="group-announce"><p>'+esc(item.body)+'</p></article>').join('')
 return rows?'<div class="group-announces">'+rows+'</div>':''
}
function groupsMemberProfileView(){
 const data=groupState.memberProfile
 if(!data)return '<section class="card"><p>Profil yükleniyor…</p></section>'
 const profile=data.profile||{}
 const stats=profile.stats||{}
 const last7=stats.last7||[]
 const max=Math.max(1,...last7.map(day=>day.ms||0))
 const hasWeek=last7.some(day=>day.ms)
 const subjects=Object.entries(profile.subjects||{}).filter(([,ms])=>ms>0).sort((a,b)=>b[1]-a[1])
 const achievements=profile.achievements||[]
 const badges=achievements.map(item=>'<span class="pill">'+esc(item.name)+'</span>').join('')
 return '<section class="card group-profile-card"><div class="group-hero">'+renderAvatar(profile.avatarKey)+'<div class="grow"><h2>'+esc(profile.nickname||'Üye')+'</h2><p>Grup içi çalışma özeti</p></div></div>'+
  '<div class="group-stat-row"><div><small>Bugün</small><b>'+duration(stats.today||0)+'</b></div><div><small>Haftalık</small><b>'+duration(stats.week||0)+'</b></div><div><small>Aylık</small><b>'+duration(stats.month||0)+'</b></div></div>'+
  (hasWeek?'<div class="group-chart-wrap"><small>Son 7 gün</small><div class="group-chart" aria-label="Son 7 gün">'+last7.map(day=>{
   const pct=day.ms?Math.max(14,Math.round((day.ms||0)*100/max)):0
   return '<span title="'+esc(day.day)+'"><i style="height:'+pct+'%"></i><em>'+esc(String(+day.day.slice(8)))+'</em></span>'
  }).join('')+'</div></div>':'<div class="group-empty-panel"><b>Son 7 gün</b><p>Kayıtlı süre yok.</p></div>')+
  (subjects.length?'<div class="group-subjects"><small>Ders dağılımı</small>'+subjects.map(([id,ms])=>'<p><span>'+esc(groupLessonName(+id)||'Ders')+'</span><b>'+duration(ms)+'</b></p>').join('')+'</div>':'<div class="group-empty-panel"><b>Ders dağılımı</b><p>Bu dönemde kayıt yok.</p></div>')+
  '<div class="group-achieve"><small>Başarımlar</small>'+(badges?'<div class="group-badges">'+badges+'</div>':'<div class="group-empty-panel"><p>Henüz grup başarımı yok.</p></div>')+'</div>'+
  '<div class="group-actions">'+btn('groups-member-close','Gruba dön')+(groupState.detail?.me?.memberId!==data.memberId?btn('groups-report-member:'+data.memberId,'Bildir')+btn('groups-block:'+data.memberId,'Engelle'):'')+'</div></section>'
}
function groupsSettingsView(){
 const detail=groupState.detail
 if(!detail)return ''
 const role=detail.me?.role
 const staff=role==='founder'||role==='admin'
 const members=(detail.members||[]).filter(m=>!m.blocked&&m.memberId!==detail.me?.memberId)
 const requests=(groupState.requests||[]).map(row=>'<article class="group-setting-row"><b>'+esc(row.nickname||'Üye')+'</b>'+btn('groups-approve:'+row.requestId,'Kabul')+btn('groups-reject:'+row.requestId,'Reddet')+'</article>').join('')
 const roster=members.map(m=>'<article class="group-setting-row"><div><b>'+esc(m.nickname||'Üye')+'</b><small>'+esc(groupRole(m.role))+'</small></div>'+(role==='founder'&&m.role!=='founder'?btn(m.role==='admin'?'groups-make-member:'+m.memberId:'groups-make-admin:'+m.memberId,m.role==='admin'?'Üye yap':'Yönetici yap'):'')+(staff&&(role==='founder'||m.role==='member')?btn('groups-kick:'+m.memberId,'Çıkar'):'')+(role==='founder'?btn('groups-transfer:'+m.memberId,'Kuruculuğu öner'):'')+'</article>').join('')
 const section=groupState.settingsSection||''
 let html='<section class="card group-settings-card"><div class="group-hero"><div class="grow"><h2>'+(section?esc(groupsSettingsTitle(section)):'Ayarlar')+'</h2><p>'+esc(detail.group.name)+'</p></div>'+(section?btn('groups-settings-back','Geri'):btn('groups-settings','Kapat'))+'</div>'
 if(!section){
  html+='<div class="group-settings-menu">'
  if(role==='founder')html+=groupsSettingsLink('info','Grup bilgileri','Ad, açıklama, simge ve gizlilik')
  if(staff)html+=groupsSettingsLink('invite','Davet','Kodu yenile')
  if(staff)html+=groupsSettingsLink('requests','Başvurular',(groupState.requests||[]).length?String(groupState.requests.length)+' bekleyen':'Bekleyen yok')
  if(staff)html+=groupsSettingsLink('members','Üyeler','Rol ve çıkarma')
  html+=groupsSettingsLink('goal','Haftalık hedef',groupState.goal?.goal?'Hedef açık':'Hedef yok')
  html+=groupsSettingsLink('announce','Duyurular',(groupState.announcements?.announcements||[]).length?String(groupState.announcements.announcements.length)+' duyuru':'Duyuru yok')
  html+='</div><div class="group-actions">'+btn('groups-report-group','Grubu bildir')+(role!=='founder'?btn('groups-leave','Ayrıl'):'')+(role==='founder'?btn('groups-delete','Grubu sil'):'')+'</div>'
  if(detail.transfer?.offered)html+='<p>Kuruculuk önerisi bekleniyor.</p>'+btn('groups-transfer-cancel','Öneriyi iptal et')
  html+='</section>'
  return html
 }
 if(section==='info'&&role==='founder'){
  const group=detail.group
  html+='<form id="group-settings" class="group-form"><label>Ad<input name="name" maxlength="40" value="'+esc(group.name)+'" required></label>'+
   accessPicker(groupAccessValue(group))+
   '<label>Açıklama<textarea name="description" rows="3" maxlength="8000">'+esc(group.description||'')+'</textarea></label>'+
   '<button class="primary">Kaydet</button></form>'
 }
 if(section==='invite'&&staff)html+='<p class="group-note">Yeni kod eski daveti kapatır.</p><div class="group-actions">'+btn('groups-invite-renew','Daveti yenile','primary')+'</div>'
 if(section==='requests'&&staff)html+='<div class="group-settings-block">'+(requests||'<p class="group-empty-note">Bekleyen başvuru yok.</p>')+'</div>'
 if(section==='members'&&staff)html+='<div class="group-settings-block">'+(roster||'<p class="group-empty-note">Başka üye yok.</p>')+'</div>'
 if(section==='goal')html+=groupsGoalEditor()
 if(section==='announce')html+=groupsAnnounceEditor()
 html+='</section>'
 return html
}
function groupsSettingsTitle(section){
 return {info:'Grup bilgileri',invite:'Davet',requests:'Başvurular',members:'Üyeler',goal:'Haftalık hedef',announce:'Duyurular'}[section]||'Ayarlar'
}
function groupsSettingsLink(section,title,note){
 return '<button type="button" class="group-settings-link" data-act="groups-settings-section:'+section+'"><span><b>'+esc(title)+'</b><small>'+esc(note)+'</small></span><span aria-hidden="true">›</span></button>'
}
function groupsAnnounceEditor(){
 const data=groupState.announcements
 const rows=(data?.announcements||[]).map(item=>'<article class="group-announce"><p>'+esc(item.body)+'</p>'+btn('groups-report-announce:'+item.id,'Bildir','text')+(data.canEdit?btn('groups-announce-edit:'+item.id,'Düzenle','text')+btn('groups-announce-delete:'+item.id,'Sil','text'):'')+'</article>').join('')
 return '<div class="group-settings-block"><b>Duyurular</b>'+(rows||'<p class="muted">Duyuru yok.</p>')+(data?.canEdit?'<form id="group-announce" class="group-form"><label>Duyuru<textarea name="body" maxlength="280" required></textarea></label><input type="hidden" name="id" value="'+esc(groupState.announceEdit||'')+'"><button class="primary">'+(groupState.announceEdit?'Güncelle':'Yayınla')+'</button></form>':'')+'</div>'
}
function groupsGoalEditor(){
 const data=groupState.goal
 if(!data)return ''
 const goal=data.goal
 if(!data.canEdit)return goal?'':'<div class="group-settings-block"><b>Haftalık hedef</b><p class="muted">Hedef yok.</p></div>'
 return '<div class="group-settings-block"><b>Haftalık hedef</b>'+(goal?'<p>'+duration(goal.progressMs||0)+' / '+duration(goal.targetMs||0)+'</p>':'')+
  '<form id="group-goal" class="group-form"><label>Saat<input name="hours" type="number" min="1" max="200" value="'+(goal?Math.max(1,Math.round(goal.targetMs/3600000)): '')+'" required></label><button class="primary">'+(goal?'Hedefi güncelle':'Hedefi kaydet')+'</button></form>'+
  (goal?btn('groups-goal-clear','Hedefi arşivle'):'')+'</div>'
}
async function refreshGroups(){
 if(page!=='gruplar'||!db)return
 groupState.loading=true;groupState.error='';groupState.offline=!navigator.onLine
 if(groupState.offline){groupState.loading=false;render();return}
 try{
  if(!groupState.home)groupState.home=await groupsApi({action:'list'})
  if(groupState.view==='discover')groupState.discover=await groupsApi({action:'discover',page:groupState.page,pageSize:20,q:groupState.query||''})
  else if(groupState.view==='detail'&&groupState.detailId){
   groupState.detail=await groupsApi({action:'get',groupId:groupState.detailId})
   if(groupState.detail?.me){
    groupState.goal=await groupsApi({action:'goalGet',groupId:groupState.detailId})
    groupState.announcements=await groupsApi({action:'announceList',groupId:groupState.detailId})
    groupState.requests=null
    if(groupState.detail?.me?.role==='founder'||groupState.detail?.me?.role==='admin')groupState.requests=(await groupsApi({action:'requests',groupId:groupState.detailId})).requests
    if(groupState.memberId)groupState.memberProfile=await groupsApi({action:'memberProfile',groupId:groupState.detailId,memberId:groupState.memberId})
   }else{
    groupState.goal=null;groupState.announcements=null;groupState.requests=null;groupState.memberProfile=null
   }
  }
  else if(groupState.view==='home'||groupState.view==='create'||groupState.view==='join')groupState.home=await groupsApi({action:'list'})
 }catch(e){
  groupState.offline=e.message==='offline'||!navigator.onLine
  groupState.error=groupState.offline?'':e.message==='auth'?'Gruplar için giriş gerekli.':'Gruplar yüklenemedi.'
 }
 groupState.loading=false
 if(page==='gruplar')render()
}
function bindGroupForms(){
 const create=$('#group-create'),join=$('#group-join'),goalForm=$('#group-goal'),settingsForm=$('#group-settings'),announceForm=$('#group-announce'),search=$('#group-search')
 if(search)search.onsubmit=async e=>{
  e.preventDefault()
  groupState.query=String(new FormData(search).get('q')||'').trim()
  groupState.page=1
  await refreshGroups()
 }
 if(create)create.onsubmit=async e=>{
  e.preventDefault()
  if(create.dataset.busy==='1')return
  const button=create.querySelector('button.primary')
  create.dataset.busy='1'
  if(button)button.disabled=true
  const f=Object.fromEntries(new FormData(create))
  const access=parseAccess(f.access)
  if(!groupState.createKey)groupState.createKey=id().replace(/-/g,'')
  try{
   const created=await groupsApi({action:'create',name:f.name,description:f.description,nickname:f.nickname,visibility:access.visibility,joinMode:access.joinMode,idempotencyKey:groupState.createKey})
   groupState.createKey=''
   if(created.inviteCode)toast('Davet kodu: '+created.inviteCode)
   groupState.view='detail';groupState.detailId=created.groupId;groupState.settings=false;groupState.home=null
   await refreshGroups()
  }catch(err){
   create.dataset.busy=''
   if(button)button.disabled=false
   toast(groupFail(err,'Grup oluşturulamadı.'))
  }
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
   groupState.joinTarget=null;groupState.home=null
   await refreshGroups()
  }catch(err){toast(groupFail(err,'Katılınamadı. Davet kodunu ve takma adı kontrol et.'))}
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
   const saved=await groupsApi({action:'updateGroup',groupId:groupState.detailId,name:f.name,description:f.description,visibility:access.visibility,joinMode:access.joinMode})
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
 if(member.status==='stale')return 'Güncel değil'
 if(member.status==='break')return 'Mola'
 if(member.status==='studying')return 'Çalışıyor'
 return ''
}
const groupLive={socket:null,groupId:'',retry:0,timer:null,fallbackAt:0,heartbeat:null,clock:null}
function currentPresence(){
 if(!db)return {status:'idle',start:0,lesson:null}
 if(db.timer.start)return {status:'studying',start:db.timer.start,elapsed:typeof timerElapsed==='function'?timerElapsed():0,lesson:db.timer.s}
 if(active())return {status:'break',start:0,lesson:db.timer.s}
 return {status:'idle',start:0,lesson:null}
}
const socialTimer={sessionId:'',timerRun:'',elapsedMs:0}
async function syncSocialTimer(){
 if(!db||!navigator.onLine||typeof getFirebaseToken!=='function')return
 const run=typeof timerIdentity==='function'?timerIdentity(db.timer):''
 try{
  if(db.timer.start){
   if(!socialTimer.sessionId||socialTimer.timerRun!==run){
    const started=await groupsApi({action:'timerStart',timerRun:run,lesson:db.timer.s})
    socialTimer.sessionId=started.sessionId;socialTimer.timerRun=run
    if(started.reused&&started.status==='paused')await groupsApi({action:'timerResume',sessionId:socialTimer.sessionId})
   }else await groupsApi({action:'timerResume',sessionId:socialTimer.sessionId})
  }else if(active()&&socialTimer.sessionId){
   await groupsApi({action:'timerPause',sessionId:socialTimer.sessionId})
  }else if(!active()&&socialTimer.sessionId){
   const elapsedMs=socialTimer.elapsedMs||creditStore().find(row=>row.timerRun===socialTimer.timerRun)?.elapsedMs
   await groupsApi({action:'timerFinish',sessionId:socialTimer.sessionId,elapsedMs})
   socialTimer.sessionId='';socialTimer.timerRun='';socialTimer.elapsedMs=0
  }
 }catch{}
}
async function groupsPresenceChanged(){
 if(!navigator.onLine||typeof getFirebaseToken!=='function')return
 const presence=currentPresence()
 try{await groupsApi({action:'presence',status:presence.status,start:presence.start,elapsed:presence.elapsed||0,lesson:presence.lesson,eventId:id().replace(/-/g,'').slice(0,16)})}catch{}
 await syncSocialTimer()
 await flushGroupCredits()
 schedulePresenceHeartbeat()
}
function creditStore(){
 try{return JSON.parse(localStorage.getItem('odak.groupCredits')||'[]')}catch{return []}
}
function saveCredits(rows){try{localStorage.setItem('odak.groupCredits',JSON.stringify(rows.slice(-20)))}catch{}}
function queueGroupCredit(timerRun,elapsedMs,lesson){
 if(!timerRun||!Number.isSafeInteger(elapsedMs)||elapsedMs<=0)return
 socialTimer.elapsedMs=elapsedMs
 const rows=creditStore().filter(row=>row.timerRun!==timerRun)
 rows.push({timerRun,elapsedMs,lesson:Number.isSafeInteger(lesson)?lesson:null})
 saveCredits(rows)
}
async function flushGroupCredits(){
 if(!navigator.onLine||typeof getFirebaseToken!=='function')return
 const rows=creditStore()
 if(!rows.length)return
 const left=[]
 for(const row of rows){
  try{await groupsApi({action:'timerCredit',timerRun:row.timerRun,elapsedMs:row.elapsedMs,lesson:row.lesson})}
  catch{left.push(row)}
 }
 saveCredits(left)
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
 if(!groupState.detailId||groupState.view!=='detail'||page!=='gruplar'||!navigator.onLine||groupState.settings||groupState.memberId)return stopGroupRoom()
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
   if(message?.type==='snapshot'&&message.group){groupState.detail={...groupState.detail,group:message.group,me:message.me,members:message.members,studyingCount:(message.members||[]).filter(m=>m.status==='studying').length};if(page==='gruplar')render()}
   if(message?.type==='presence'&&message.member&&groupState.detail?.members){
    groupState.detail.members=groupState.detail.members.map(m=>m.memberId===message.member.memberId?{...m,...message.member}:m)
    groupState.detail.studyingCount=groupState.detail.members.filter(m=>m.status==='studying').length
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
 groupsPresenceChanged()
}
function startGroupClock(){
 if(typeof clearInterval==='function')clearInterval(groupLive.clock)
 groupLive.clock=setInterval(()=>{
  if(page!=='gruplar'||groupState.view!=='detail'||groupState.settings||groupState.memberId)return
  const period=groupState.period||'day'
  for(const node of document.querySelectorAll?.('.group-time')||[]){
   const elapsed=+node.dataset.elapsed||0
   const seen=+node.dataset.seen||0
   const base=period==='week'?+node.dataset.week||0:period==='month'?+node.dataset.month||0:+node.dataset.today||0
   node.textContent=groupPeriodLabel()+' '+duration(base+(elapsed||seen?elapsed+Math.max(0,monoNow()-seen):0))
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
 if(page==='gruplar'&&groupState.view==='detail'&&groupState.detailId&&!groupState.settings&&!groupState.memberId)connectGroupRoom()
 else stopGroupRoom()
 schedulePresenceHeartbeat()
}
async function groupsAct(a,k){
 if(a==='groups-reload')return refreshGroups()
 if(a==='groups-view'){groupState.view=k;groupState.page=1;groupState.settings=false;groupState.settingsSection='';groupState.memberId='';groupState.memberProfile=null;groupState.descOpen=false;if(k!=='join')groupState.joinTarget=null;if(k==='home'||k==='discover'||k==='create'||k==='join')await refreshGroups();else render();return}
 if(a==='groups-open'){groupState.view='detail';groupState.detailId=k;groupState.settings=false;groupState.settingsSection='';groupState.memberId='';groupState.memberProfile=null;groupState.period='day';groupState.descOpen=false;await refreshGroups();return}
 if(a==='groups-settings'){groupState.settings=!groupState.settings;groupState.settingsSection='';groupState.memberId='';render();return}
 if(a==='groups-settings-section'){groupState.settings=true;groupState.settingsSection=k;render();return}
 if(a==='groups-settings-back'){groupState.settingsSection='';render();return}
 if(a==='groups-period'){groupState.period=k==='week'||k==='month'?k:'day';render();return}
 if(a==='groups-desc'){groupState.descOpen=!groupState.descOpen;render();return}
 if(a==='groups-member'){groupState.memberId=k;groupState.memberProfile=null;groupState.settings=false;await refreshGroups();return}
 if(a==='groups-member-close'){groupState.memberId='';groupState.memberProfile=null;render();return}
 if(a==='groups-goal-clear'){try{await groupsApi({action:'goalClear',groupId:groupState.detailId});await refreshGroups()}catch{toast('Hedef arşivlenemedi.')}return}
 if(a==='groups-leave'){try{await groupsApi({action:'leave',groupId:groupState.detailId});groupState.view='home';groupState.detailId='';groupState.settings=false;groupState.home=null;await refreshGroups()}catch(err){toast(err.data?.error==='founder_must_transfer'?'Kurucu ayrılmadan önce kuruculuğu devretmeli.':'Ayrılamadın.')}return}
 if(a==='groups-approve'){try{await groupsApi({action:'approve',groupId:groupState.detailId,requestId:k});await refreshGroups()}catch(err){toast(groupFail(err,'Başvuru kabul edilemedi.'))}return}
 if(a==='groups-reject'){try{await groupsApi({action:'reject',groupId:groupState.detailId,requestId:k});await refreshGroups()}catch{toast('Başvuru reddedilemedi.')}return}
 if(a==='groups-kick'){try{await groupsApi({action:'kick',groupId:groupState.detailId,memberId:k});await refreshGroups()}catch{toast('Üye çıkarılamadı.')}return}
 if(a==='groups-make-admin'||a==='groups-make-member'){try{await groupsApi({action:'setRole',groupId:groupState.detailId,memberId:k,role:a==='groups-make-admin'?'admin':'member'});await refreshGroups()}catch{toast('Rol değiştirilemedi.')}return}
 if(a==='groups-transfer'){try{await groupsApi({action:'transferOffer',groupId:groupState.detailId,memberId:k});await refreshGroups()}catch{toast('Devir önerilemedi.')}return}
 if(a==='groups-transfer-accept'){try{await groupsApi({action:'transferAccept',groupId:groupState.detailId});await refreshGroups()}catch{toast('Devir kabul edilemedi.')}return}
 if(a==='groups-transfer-cancel'){try{await groupsApi({action:'transferCancel',groupId:groupState.detailId});await refreshGroups()}catch{toast('Devir iptal edilemedi.')}return}
 if(a==='groups-invite-renew'){try{const invited=await groupsApi({action:'invite',groupId:groupState.detailId,renew:true});if(invited.inviteCode)toast('Davet kodu: '+invited.inviteCode);await refreshGroups()}catch{toast('Davet yenilenemedi.')}return}
 if(a==='groups-delete'){if(typeof confirm==='function'&&!confirm('Grup silinsin mi? Üyelerin kişisel kayıtları kalır.'))return;try{await groupsApi({action:'deleteGroup',groupId:groupState.detailId});groupState.view='home';groupState.detailId='';groupState.settings=false;groupState.home=null;await refreshGroups()}catch{toast('Grup silinemedi.')}return}
 if(a==='groups-announce-edit'){groupState.announceEdit=k;render();const form=typeof $==='function'?$('#group-announce'):null;const item=(groupState.announcements?.announcements||[]).find(row=>row.id===k);if(form&&item)form.body.value=item.body;return}
 if(a==='groups-announce-delete'){try{await groupsApi({action:'announceDelete',groupId:groupState.detailId,id:k});await refreshGroups()}catch{toast('Duyuru silinemedi.')}return}
 if(a==='groups-block'){try{await groupsApi({action:'block',groupId:groupState.detailId,memberId:k});toast('Üye engellendi.');groupState.memberId='';await refreshGroups()}catch{toast('Engellenemedi.')}return}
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
  const found=(groupState.discover?.groups||[]).find(g=>g.id===k)||(groupState.detail?.group?.id===k?groupState.detail.group:null)
  groupState.joinTarget=found||{id:k,name:'Grup',joinMode:'open'}
  groupState.view='join'
  render()
 }
}
