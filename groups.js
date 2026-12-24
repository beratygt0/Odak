const groupCategoriesUi={genel:'Genel YKS',tyt:'TYT',ayt:'AYT',sayisal:'Sayısal',esit:'Eşit Ağırlık',sozel:'Sözel',dil:'Dil',arkadas:'Arkadaş Grubu',diger:'Diğer'}
const groupIcons={default:'◎',book:'▤',star:'✶',users:'◉',flag:'⚑'}
const groupState={view:'home',tab:'room',page:1,q:'',category:'',capacity:'',joinMode:'',hasSpace:false,loading:false,error:'',offline:false,home:null,discover:null,detail:null,inviteCode:'',profile:null,memberProfile:null,memberId:'',requests:null,announcements:null}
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
function renderGroupsPage(){
 const slots=groupState.home?.slots||{used:0,max:3}
 let body=''
 if(groupState.offline)body='<section class="card"><p>Çevrimdışısın. Kişisel çalışman devam eder; gruplar bağlantı gelince yenilenir.</p></section>'
 else if(groupState.error)body='<section class="card"><p>'+esc(groupState.error)+'</p>'+btn('groups-reload','Yeniden dene')+'</section>'
 else if(groupState.view==='create')body=groupsCreateForm()
 else if(groupState.view==='discover')body=groupsDiscoverView()
 else if(groupState.view==='join')body=groupsJoinForm()
 else if(groupState.view==='detail')body=groupsDetailView()
 else if(groupState.view==='profile')body=groupsProfileForm()
 else if(groupState.view==='member')body=groupsMemberProfileView()
 else body=groupsHomeView()
 return '<div class="heading"><h1>Gruplar</h1><span class="pill">'+slots.used+' / '+slots.max+'</span></div>'+
  '<div class="left tabs group-tabs">'+btn('groups-view:home','Gruplarım',groupState.view==='home'?'chosen':'')+btn('groups-view:discover','Keşfet',groupState.view==='discover'?'chosen':'')+btn('groups-view:join','Davet',groupState.view==='join'?'chosen':'')+btn('groups-view:profile','Profil',groupState.view==='profile'?'chosen':'')+'</div>'+
  (groupState.loading?'<p class="muted" role="status">Gruplar yükleniyor…</p>':'')+body
}
function groupsHomeView(){
 const groups=groupState.home?.groups||[]
 const unique=groupState.home?.sharingUnique||0
 return '<p class="muted">Paylaşım açık tekil üye: '+unique+'</p>'+
  (groups.length?groups.map(groupCard).join(''):'<section class="card"><p>Henüz bir grubun yok. Oluşturabilir, davetle katılabilir veya açık gruplara bakabilirsin.</p></section>')+
  '<div class="row">'+btn('groups-view:create','Grup oluştur','primary')+btn('groups-view:profile','Sosyal profil')+'</div>'
}
function groupCard(group){
 const full=group.memberCount>=group.capacity
 return '<button type="button" class="card group-card" data-act="groups-open:'+esc(group.id)+'">'+
  groupIcon(group.iconKey)+'<div><b>'+esc(group.name)+'</b><small>'+esc(group.memberCount+' / '+group.capacity)+' üye · '+esc(groupRole(group.role))+' · '+(group.visibility==='private'?'Özel':'Açık')+(full?' · Dolu':'')+'</small>'+
  '<small>Paylaşım açık: '+esc(String(group.sharingCount||0))+' · Haftalık hedef yok</small></div></button>'
}
function groupsCreateForm(){
 const cats=Object.entries(groupCategoriesUi).map(([k,v])=>'<option value="'+k+'">'+v+'</option>').join('')
 const icons=Object.keys(groupIcons).map(k=>'<option value="'+k+'">'+k+'</option>').join('')
 const caps=[8,16,24,32,48,64].map(n=>'<option value="'+n+'">'+n+'</option>').join('')
 return '<section class="card"><form id="group-create"><label>Ad<input name="name" maxlength="40" required></label>'+
  '<label>Kısa açıklama<textarea name="description" maxlength="160"></textarea></label>'+
  '<label>Simge<select name="iconKey">'+icons+'</select></label>'+
  '<label>Kategori<select name="category">'+cats+'</select></label>'+
  '<label>Kapasite<select name="capacity">'+caps+'</select></label>'+
  '<label>Gizlilik<select name="visibility"><option value="public">Açık</option><option value="private">Özel</option></select></label>'+
  '<label>Katılma<select name="joinMode"><option value="open">Doğrudan</option><option value="approval">Onaylı</option></select></label>'+
  '<button class="primary">Oluştur</button></form></section>'
}
function groupsJoinForm(){
 return '<section class="card"><form id="group-join"><label>Davet kodu<input name="inviteCode" maxlength="64" required></label><button class="primary">Katıl</button></form></section>'
}
function groupsDiscoverView(){
 const data=groupState.discover||{groups:[],page:1,hasMore:false}
 const cats='<option value="">Tüm kategoriler</option>'+Object.entries(groupCategoriesUi).map(([k,v])=>'<option value="'+k+'" '+(groupState.category===k?'selected':'')+'>'+v+'</option>').join('')
 const caps='<option value="">Tüm kapasiteler</option>'+[8,16,24,32,48,64].map(n=>'<option value="'+n+'" '+(String(groupState.capacity)===String(n)?'selected':'')+'>'+n+'</option>').join('')
 return '<section class="card"><form id="group-search"><label>Ara<input name="q" maxlength="40" value="'+esc(groupState.q)+'"></label>'+
  '<label>Kategori<select name="category">'+cats+'</select></label>'+
  '<label>Kapasite<select name="capacity">'+caps+'</select></label>'+
  '<label>Katılma<select name="joinMode"><option value="">Tümü</option><option value="open"'+(groupState.joinMode==='open'?' selected':'')+'>Doğrudan</option><option value="approval"'+(groupState.joinMode==='approval'?' selected':'')+'>Onaylı</option></select></label>'+
  '<label class="row"><input type="checkbox" name="hasSpace" '+(groupState.hasSpace?'checked':'')+'> Boş yeri olanlar</label>'+
  '<button class="primary">Ara</button></form></section>'+
  (data.groups.length?data.groups.map(g=>'<article class="card group-card">'+groupIcon(g.iconKey)+'<div><b>'+esc(g.name)+'</b><small>'+esc(g.memberCount+' / '+g.capacity)+' · '+esc(groupCategoriesUi[g.category]||g.category)+' · '+(g.joinMode==='approval'?'Onaylı':'Doğrudan')+'</small><small>'+esc(g.description||'')+'</small></div>'+btn('groups-join-open:'+g.id,g.joinMode==='approval'?'Başvur':'Katıl')+'</article>').join(''):'<section class="card"><p>Açık grup bulunamadı.</p></section>')+
  '<div class="row">'+(data.page>1?btn('groups-page:'+(data.page-1),'Önceki'):'')+(data.hasMore?btn('groups-page:'+(data.page+1),'Sonraki'):'')+'</div>'
}
function groupsRankView(){
 const data=groupState.rank
 const period=groupState.rankPeriod||'day'
 const tabs='<div class="left tabs">'+btn('groups-rank:day','Günlük',period==='day'?'chosen':'')+btn('groups-rank:week','Haftalık',period==='week'?'chosen':'')+btn('groups-rank:month','Aylık',period==='month'?'chosen':'')+btn('groups-rank-active',groupState.rankActive?'Aktifler açık':'Aktifler')+'</div>'
 if(!data)return tabs+'<p>Sıralama yükleniyor…</p>'
 const rows=(data.rows||[]).map(row=>'<article class="card"><b>'+row.rank+'. '+esc(row.nickname||'Üye')+'</b><small>'+duration(row.ms||0)+(row.self?' · Sen':'')+'</small></article>').join('')
 return tabs+(data.me?'<p>Sıran: '+data.me.rank+'</p>':'<p>Sıralamaya katılmıyorsun.</p>')+(rows||'<p>Bu dönemde sıralama yok.</p>')
}
function groupsDetailView(){
 const detail=groupState.detail
 if(!detail)return '<section class="card"><p>Grup yükleniyor…</p></section>'
 const group=detail.group
 const members=detail.members||[]
 const room=members.length?members.map(m=>m.blocked?'<article class="card group-member"><b>Engelli üye</b></article>':'<button type="button" class="card group-member" data-act="groups-member:'+esc(m.memberId)+'">'+renderAvatar(m.avatarKey)+'<b>'+esc(m.nickname||'Üye')+'</b><small>'+groupMemberStatus(m)+'</small>'+(m.live?.start&&m.status==='studying'?'<small class="group-live" data-start="'+esc(String(m.live.start))+'">'+digital(Math.max(0,Date.now()-m.live.start))+'</small>':'')+(m.live&&m.live.lesson!=null?'<small>Ders paylaşılıyor</small>':'')+'</button>').join(''):'<p>Üye listesi yok.</p>'
 const rank=groupsRankView()
 return '<section class="card">'+groupIcon(group.iconKey)+'<h2>'+esc(group.name)+'</h2><p>'+esc(group.memberCount+' / '+group.capacity)+' üye · Paylaşım açık: '+members.filter(m=>m.status!=='hidden').length+'</p><p>'+esc(group.description||'')+'</p><p>Bugünkü paylaşılan süre: —</p>'+groupsAnnounceCard()+groupsGoalCard()+'</section>'+
  '<div class="left tabs">'+btn('groups-tab:room','Çalışma odası',groupState.tab==='room'?'chosen':'')+btn('groups-tab:rank','Sıralama',groupState.tab==='rank'?'chosen':'')+'</div>'+
  (groupState.tab==='rank'?rank:'<div class="group-room">'+room+'</div>')+
  groupsManageCard()+
  btn('groups-report-group','Grubu bildir')+btn('groups-reload','Yenile')+(detail.me?.role!=='founder'?btn('groups-leave','Ayrıl'):'')+btn('groups-view:home','Gruplarım')
}
function groupsManageCard(){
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
  const caps=[8,16,24,32,48,64].map(n=>'<option value="'+n+'" '+(group.capacity===n?'selected':'')+'>'+n+'</option>').join('')
  html+='<section class="card"><form id="group-settings"><label>Ad<input name="name" maxlength="40" value="'+esc(group.name)+'" required></label>'+
   '<label>Kapasite<select name="capacity">'+caps+'</select></label>'+
   '<label>Gizlilik<select name="visibility"><option value="public"'+(group.visibility==='public'?' selected':'')+'>Açık</option><option value="private"'+(group.visibility==='private'?' selected':'')+'>Özel</option></select></label>'+
   '<label>Katılma<select name="joinMode"><option value="open"'+(group.joinMode==='open'?' selected':'')+'>Doğrudan</option><option value="approval"'+(group.joinMode==='approval'?' selected':'')+'>Onaylı</option></select></label>'+
   '<button class="primary">Ayarları kaydet</button></form>'+
   btn('groups-invite-renew','Daveti yenile')+btn('groups-delete','Grubu sil')+
   (detail.transfer?.offered?'<p>Kuruculuk önerisi bekleniyor.</p>'+btn('groups-transfer-cancel','Öneriyi iptal et'):'')+
   '</section>'
 }
 if(staff)html+='<section class="card"><b>Başvurular</b>'+(requests||'<p>Bekleyen başvuru yok.</p>')+'</section><section class="card"><b>Üyeler</b>'+(roster||'<p>Başka üye yok.</p>')+'</section>'
 return html
}
function groupsAnnounceCard(){
 const data=groupState.announcements
 const rows=(data?.announcements||[]).map(item=>'<article class="card group-announce"><p>'+esc(item.body)+'</p>'+btn('groups-report-announce:'+item.id,'Bildir')+(data.canEdit?btn('groups-announce-edit:'+item.id,'Düzenle')+btn('groups-announce-delete:'+item.id,'Sil'):'')+'</article>').join('')
 return '<div class="group-announces"><b>Duyurular</b>'+(rows||'<p>Duyuru yok.</p>')+(data?.canEdit?'<form id="group-announce"><label>Kısa duyuru<textarea name="body" maxlength="280" required></textarea></label><input type="hidden" name="id" value="'+esc(groupState.announceEdit||'')+'"><button class="primary">'+(groupState.announceEdit?'Güncelle':'Yayınla')+'</button></form>':'')+'</div>'
}
function groupsGoalCard(){
 const data=groupState.goal
 if(!data)return '<p>Haftalık hedef yok</p>'
 const goal=data.goal
 const archive=(data.archive||[]).map(row=>'<small>'+esc(row.weekStart)+' · '+duration(row.progressMs||0)+' / '+duration(row.targetMs||0)+' · '+(row.status==='done'?'Tamamlandı':'Arşiv')+'</small>').join('')
 if(!goal)return '<p>Haftalık hedef yok</p>'+(data.canEdit?'<form id="group-goal"><label>Haftalık hedef (saat)<input name="hours" type="number" min="1" max="200" required></label><button class="primary">Hedefi kaydet</button></form>':'')+(archive?'<div>'+archive+'</div>':'')+((data.achievements||[]).length?'<div class="group-badges">'+(data.achievements||[]).map(item=>'<small>'+esc(item.name)+'</small>').join('')+'</div>':'')
 const pct=Math.min(100,Math.round((goal.progressMs||0)*100/Math.max(1,goal.targetMs)))
 const remain=Math.max(0,(goal.targetMs||0)-(goal.progressMs||0))
 const badges=(data.achievements||[]).map(item=>'<small>'+esc(item.name)+'</small>').join('')
 return '<div class="group-goal'+(goal.celebrate?' celebrate':'')+'"><b>Haftalık hedef</b><p>'+duration(goal.progressMs||0)+' / '+duration(goal.targetMs||0)+' · %'+pct+' · Kalan '+duration(remain)+'</p><small>'+esc(goal.weekStart)+' – '+esc(goal.weekEnd||'')+' · Başlangıç '+esc(new Date(goal.startedAt).toLocaleString('tr-TR'))+'</small>'+(goal.celebrate?'<p>Bu haftanın hedefi tamamlandı.</p>':'')+(goal.status==='done'?'<p>Hedef tamamlandı.</p>':'')+'</div>'+(badges?'<div class="group-badges">'+badges+'</div>':'')+(data.canEdit?'<form id="group-goal"><label>Haftalık hedef (saat)<input name="hours" type="number" min="1" max="200" value="'+Math.max(1,Math.round(goal.targetMs/3600000))+'" required></label><button class="primary">Hedefi güncelle</button></form>'+btn('groups-goal-clear','Hedefi arşivle'):'')+(archive?'<div>'+archive+'</div>':'')
}
function shareToggle(name,label,on){
 return '<label class="row"><input type="checkbox" name="'+name+'" '+(on?'checked':'')+'> '+label+'</label>'
}
function groupsProfileForm(){
 const profile=groupState.profile
 if(!profile)return '<section class="card"><p>Profil yükleniyor…</p></section>'
 const share=profile.share||{}
 return '<section class="card group-profile">'+renderAvatar(profile.avatarKey)+'<form id="group-profile"><label>Takma ad<input name="nickname" maxlength="24" value="'+esc(profile.nickname||'')+'"></label>'+
  '<label>Avatar anahtarı<input name="avatarKey" maxlength="24" value="'+esc(profile.avatarKey||'default')+'"></label>'+
  '<p class="muted">Kişisel hesap adın, e-postan ve fotoğrafın buraya aktarılmaz. Bilinmeyen avatar anahtarı varsayılan baş-omuz simgesine döner.</p>'+
  '<p class="muted">Paylaşımlar varsayılan kapalıdır ve yalnız ortak grup üyelerine açılır. Kapattığında durum, ders, profil, sıralama ve hedef katkısı hemen gizlenir.</p>'+
  shareToggle('live','Canlı durum',share.live)+shareToggle('lesson','Ders',share.lesson)+shareToggle('profile','Profil ve süreler',share.profile)+
  shareToggle('subjects','Ders dağılımı',share.subjects)+shareToggle('rank','Sıralama',share.rank)+shareToggle('goal','Haftalık hedef',share.goal)+
  '<button class="primary">Kaydet</button></form></section>'+(groupState.reports?'<section class="card"><b>İnceleme</b>'+(groupState.reports.reports||[]).map(row=>'<article class="card"><small>'+esc(row.kind)+' · '+esc(row.status)+'</small><p>'+esc(row.reason)+'</p>'+btn('groups-reviewing:'+row.id,'İncele')+btn('groups-close-report:'+row.id,'Kapat')+'</article>').join('')+'</section>':'')
}
function groupsMemberProfileView(){
 const data=groupState.memberProfile
 if(!data)return '<section class="card"><p>Profil yükleniyor…</p></section>'
 const profile=data.profile||{}
 if(!profile.profileShared&&!profile.share)return '<section class="card">'+renderAvatar('default')+'<p>Bu üye profilini paylaşmıyor.</p>'+btn('groups-report-member:'+groupState.memberId,'Bildir')+btn('groups-block:'+groupState.memberId,'Engelle')+btn('groups-open:'+groupState.detailId,'Gruba dön')+'</section>'
 return '<section class="card group-profile">'+renderAvatar(profile.avatarKey)+'<h2>'+esc(profile.nickname||'Üye')+'</h2>'+
  (profile.stats?'<p>Bugün: '+duration(profile.stats.today||0)+' · Hafta: '+duration(profile.stats.week||0)+' · Ay: '+duration(profile.stats.month||0)+'</p><p>Son 7 gün: '+(profile.stats.last7||[]).map(x=>duration(x.ms||0)).join(' · ')+'</p>':'<p>Süre istatistikleri paylaşılmıyor.</p>')+
  (profile.subjects!==undefined?'<p>Ders dağılımı: '+esc(Object.entries(profile.subjects||{}).map(([s,ms])=>s+' '+duration(ms)).join(', ')||'yok')+'</p>':'<p>Ders dağılımı paylaşılmıyor.</p>')+
  btn('groups-report-member:'+groupState.memberId,'Bildir')+btn('groups-block:'+groupState.memberId,'Engelle')+btn('groups-open:'+groupState.detailId,'Gruba dön')+'</section>'
}
async function refreshGroups(){
 if(page!=='gruplar'||!db)return
 groupState.loading=true;groupState.error='';groupState.offline=!navigator.onLine
 if(groupState.offline){groupState.loading=false;render();return}
 try{
  if(groupState.view==='discover')groupState.discover=await groupsApi({action:'discover',q:groupState.q,category:groupState.category,capacity:groupState.capacity?Number(groupState.capacity):'',joinMode:groupState.joinMode,hasSpace:groupState.hasSpace,page:groupState.page,pageSize:10})
  else if(groupState.view==='detail'&&groupState.detailId){
   groupState.detail=await groupsApi({action:'get',groupId:groupState.detailId})
   if(groupState.tab==='rank')groupState.rank=await groupsApi({action:'rank',groupId:groupState.detailId,period:groupState.rankPeriod||'day',activeOnly:!!groupState.rankActive})
   groupState.goal=await groupsApi({action:'goalGet',groupId:groupState.detailId})
   groupState.announcements=await groupsApi({action:'announceList',groupId:groupState.detailId})
   groupState.requests=null
   if(groupState.detail?.me?.role==='founder'||groupState.detail?.me?.role==='admin')groupState.requests=(await groupsApi({action:'requests',groupId:groupState.detailId})).requests
  }
  else if(groupState.view==='profile'){
   const own=await groupsApi({action:'profile'})
   groupState.profile={...own.profile,reviewer:!!own.reviewer}
   groupState.reports=own.reviewer?await groupsApi({action:'reportList'}):null
  }
  else if(groupState.view==='member'&&groupState.detailId&&groupState.memberId)groupState.memberProfile=await groupsApi({action:'memberProfile',groupId:groupState.detailId,memberId:groupState.memberId})
  else groupState.home=await groupsApi({action:'list'})
 }catch(e){
  groupState.offline=e.message==='offline'||!navigator.onLine
  groupState.error=groupState.offline?'':e.message==='auth'?'Gruplar için giriş gerekli.':'Gruplar yüklenemedi.'
 }
 groupState.loading=false
 if(page==='gruplar')render()
}
function bindGroupForms(){
 const create=$('#group-create'),join=$('#group-join'),search=$('#group-search'),profileForm=$('#group-profile'),goalForm=$('#group-goal'),settingsForm=$('#group-settings'),announceForm=$('#group-announce')
 if(create)create.onsubmit=async e=>{
  e.preventDefault()
  const f=Object.fromEntries(new FormData(create))
  try{
   const created=await groupsApi({action:'create',name:f.name,description:f.description,iconKey:f.iconKey,category:f.category,capacity:Number(f.capacity),visibility:f.visibility,joinMode:f.visibility==='private'?'open':f.joinMode})
   if(created.inviteCode)toast('Davet kodu: '+created.inviteCode)
   groupState.view='detail';groupState.detailId=created.groupId;groupState.tab='room'
   await refreshGroups()
  }catch(err){toast(err.data?.error==='group_limit'?'En fazla 3 gruba katılabilirsin.':'Grup oluşturulamadı.')}
 }
 if(join)join.onsubmit=async e=>{
  e.preventDefault()
  const code=new FormData(join).get('inviteCode')
  try{
   const resolved=await groupsApi({action:'resolveInvite',inviteCode:code})
   const joined=await groupsApi({action:'join',groupId:resolved.group.id,inviteCode:code})
   toast(joined.status==='pending'?'Başvurun alındı.':'Gruba katıldın.')
   groupState.view='home';await refreshGroups()
  }catch{toast('Davet kodu geçersiz veya süresi dolmuş.')}
 }
 if(search)search.onsubmit=async e=>{
  e.preventDefault()
  const f=Object.fromEntries(new FormData(search))
  groupState.q=f.q||'';groupState.category=f.category||'';groupState.capacity=f.capacity||'';groupState.joinMode=f.joinMode||'';groupState.hasSpace=!!search.hasSpace.checked;groupState.page=1
  await refreshGroups()
 }
 if(profileForm)profileForm.onsubmit=async e=>{
  e.preventDefault()
  const f=Object.fromEntries(new FormData(profileForm))
  try{
   await groupsApi({action:'updateProfile',nickname:f.nickname||'',avatarKey:f.avatarKey||'default'})
   await groupsApi({action:'share',live:!!profileForm.live.checked,lesson:!!profileForm.lesson.checked,profile:!!profileForm.profile.checked,subjects:!!profileForm.subjects.checked,rank:!!profileForm.rank.checked,goal:!!profileForm.goal.checked})
   toast('Sosyal profil kaydedildi.')
   await refreshGroups()
   if(typeof groupsPresenceChanged==='function')groupsPresenceChanged()
  }catch{toast('Profil kaydedilemedi.')}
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
  try{
   const saved=await groupsApi({action:'updateGroup',groupId:groupState.detailId,name:f.name,capacity:Number(f.capacity),visibility:f.visibility,joinMode:f.joinMode})
   if(saved.inviteCode)toast('Davet kodu: '+saved.inviteCode)
   else toast('Grup ayarları kaydedildi.')
   await refreshGroups()
  }catch(err){toast(err.data?.error==='capacity_below_members'?'Kapasite üye sayısının altına inemez.':'Ayarlar kaydedilemedi.')}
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
 if(member.status==='hidden')return 'Durum paylaşmıyor'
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
   if(message?.type==='snapshot'&&message.group){groupState.detail={group:message.group,me:message.me,members:message.members};if(page==='gruplar')render()}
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
  for(const node of document.querySelectorAll?.('.group-live')||[]){
   const start=+node.dataset.start
   if(start)node.textContent=digital(Math.max(0,Date.now()-start))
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
 if(a==='groups-view'){groupState.view=k;groupState.page=1;if(k==='home'||k==='discover'||k==='profile')await refreshGroups();else render();return}
 if(a==='groups-member'){groupState.view='member';groupState.memberId=k;await refreshGroups();return}
 if(a==='groups-open'){groupState.view='detail';groupState.detailId=k;groupState.tab='room';await refreshGroups();return}
 if(a==='groups-tab'){groupState.tab=k;if(k==='rank')await refreshGroups();else render();return}
 if(a==='groups-rank'){groupState.rankPeriod=k;await refreshGroups();return}
 if(a==='groups-rank-active'){groupState.rankActive=!groupState.rankActive;await refreshGroups();return}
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
 if(a==='groups-block'){try{await groupsApi({action:'block',groupId:groupState.detailId,memberId:k});toast('Üye engellendi.');groupState.view='detail';await refreshGroups()}catch{toast('Engellenemedi.')}return}
 if(a==='groups-report-member'||a==='groups-report-group'||a==='groups-report-announce'){
  const reason=typeof prompt==='function'?prompt('Kısa bildirim nedeni'):'bildirim'
  if(!reason)return
  try{
   await groupsApi({action:'report',groupId:groupState.detailId,kind:a==='groups-report-member'?'member':a==='groups-report-announce'?'announcement':'group',memberId:a==='groups-report-member'?k:undefined,announcementId:a==='groups-report-announce'?k:undefined,reason})
   toast('Bildirim alındı.')
  }catch(err){toast(err.data?.error==='report_limited'?'Çok fazla bildirim gönderdin.':'Bildirim gönderilemedi.')}
  return
 }
 if(a==='groups-reviewing'||a==='groups-close-report'){try{await groupsApi({action:'reportReview',id:k,status:a==='groups-close-report'?'closed':'reviewing'});await refreshGroups()}catch{toast('İnceleme güncellenemedi.')}return}
 if(a==='groups-page'){groupState.page=+k;await refreshGroups();return}
 if(a==='groups-join-open'){
  try{
   const joined=await groupsApi({action:'join',groupId:k})
   toast(joined.status==='pending'?'Başvurun alındı.':'Gruba katıldın.')
   groupState.view='home';await refreshGroups()
  }catch(err){toast(err.data?.error==='group_full'?'Grup dolu.':err.data?.error==='group_limit'?'En fazla 3 gruba katılabilirsin.':'Katılınamadı.')}
 }
}
