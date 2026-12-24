const groupCategoriesUi={genel:'Genel YKS',tyt:'TYT',ayt:'AYT',sayisal:'Sayısal',esit:'Eşit Ağırlık',sozel:'Sözel',dil:'Dil',arkadas:'Arkadaş Grubu',diger:'Diğer'}
const groupIcons={default:'◎',book:'▤',star:'✶',users:'◉',flag:'⚑'}
const groupState={view:'home',tab:'room',page:1,q:'',category:'',hasSpace:false,loading:false,error:'',offline:false,home:null,discover:null,detail:null,inviteCode:'',profile:null,memberProfile:null,memberId:''}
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
 return '<section class="card"><form id="group-search"><label>Ara<input name="q" maxlength="40" value="'+esc(groupState.q)+'"></label>'+
  '<label>Kategori<select name="category">'+cats+'</select></label>'+
  '<label class="row"><input type="checkbox" name="hasSpace" '+(groupState.hasSpace?'checked':'')+'> Boş yeri olanlar</label>'+
  '<button class="primary">Ara</button></form></section>'+
  (data.groups.length?data.groups.map(g=>'<article class="card group-card">'+groupIcon(g.iconKey)+'<div><b>'+esc(g.name)+'</b><small>'+esc(g.memberCount+' / '+g.capacity)+' · '+esc(groupCategoriesUi[g.category]||g.category)+'</small><small>'+esc(g.description||'')+'</small></div>'+btn('groups-join-open:'+g.id,g.joinMode==='approval'?'Başvur':'Katıl')+'</article>').join(''):'<section class="card"><p>Açık grup bulunamadı.</p></section>')+
  '<div class="row">'+(data.page>1?btn('groups-page:'+(data.page-1),'Önceki'):'')+(data.hasMore?btn('groups-page:'+(data.page+1),'Sonraki'):'')+'</div>'
}
function groupsDetailView(){
 const detail=groupState.detail
 if(!detail)return '<section class="card"><p>Grup yükleniyor…</p></section>'
 const group=detail.group
 const members=detail.members||[]
 const room=members.length?members.map(m=>m.blocked?'<article class="card group-member"><b>Engelli üye</b></article>':'<button type="button" class="card group-member" data-act="groups-member:'+esc(m.memberId)+'">'+renderAvatar(m.avatarKey)+'<b>'+esc(m.nickname||'Üye')+'</b><small>'+(m.status==='hidden'?'Durum paylaşmıyor':m.status==='idle'?'Aktif oturum yok':'Durum paylaşmıyor')+'</small></button>').join(''):'<p>Üye listesi yok.</p>'
 const rank='<p>Sıralama henüz hazır değil. Günlük, haftalık ve aylık görünüm sonra gelecek.</p>'
 return '<section class="card">'+groupIcon(group.iconKey)+'<h2>'+esc(group.name)+'</h2><p>'+esc(group.memberCount+' / '+group.capacity)+' üye · Paylaşım açık: '+members.filter(m=>m.status!=='hidden').length+'</p><p>'+esc(group.description||'')+'</p><p>Bugünkü paylaşılan süre: —</p><p>Haftalık hedef yok</p></section>'+
  '<div class="left tabs">'+btn('groups-tab:room','Çalışma odası',groupState.tab==='room'?'chosen':'')+btn('groups-tab:rank','Sıralama',groupState.tab==='rank'?'chosen':'')+'</div>'+
  (groupState.tab==='rank'?rank:'<div class="group-room">'+room+'</div>')+
  btn('groups-view:home','Gruplarım')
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
  shareToggle('live','Canlı durum',share.live)+shareToggle('lesson','Ders',share.lesson)+shareToggle('profile','Profil ve süreler',share.profile)+
  shareToggle('subjects','Ders dağılımı',share.subjects)+shareToggle('rank','Sıralama',share.rank)+shareToggle('goal','Haftalık hedef',share.goal)+
  '<button class="primary">Kaydet</button></form></section>'
}
function groupsMemberProfileView(){
 const data=groupState.memberProfile
 if(!data)return '<section class="card"><p>Profil yükleniyor…</p></section>'
 const profile=data.profile||{}
 if(!profile.profileShared&&!profile.share)return '<section class="card">'+renderAvatar('default')+'<p>Bu üye profilini paylaşmıyor.</p>'+btn('groups-open:'+groupState.detailId,'Gruba dön')+'</section>'
 return '<section class="card group-profile">'+renderAvatar(profile.avatarKey)+'<h2>'+esc(profile.nickname||'Üye')+'</h2>'+
  (profile.stats?'<p>Bugün: — · Hafta: — · Ay: —</p><p>Son 7 gün ve süreler sıralama aşamasında dolacak.</p>':'<p>Süre istatistikleri paylaşılmıyor.</p>')+
  (profile.subjects!==undefined?'<p>Ders dağılımı sonra dolacak.</p>':'<p>Ders dağılımı paylaşılmıyor.</p>')+
  btn('groups-open:'+groupState.detailId,'Gruba dön')+'</section>'
}
async function refreshGroups(){
 if(page!=='gruplar'||!db)return
 groupState.loading=true;groupState.error='';groupState.offline=!navigator.onLine
 if(groupState.offline){groupState.loading=false;render();return}
 try{
  if(groupState.view==='discover')groupState.discover=await groupsApi({action:'discover',q:groupState.q,category:groupState.category,hasSpace:groupState.hasSpace,page:groupState.page,pageSize:10})
  else if(groupState.view==='detail'&&groupState.detailId)groupState.detail=await groupsApi({action:'get',groupId:groupState.detailId})
  else if(groupState.view==='profile')groupState.profile=(await groupsApi({action:'profile'})).profile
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
 const create=$('#group-create'),join=$('#group-join'),search=$('#group-search'),profileForm=$('#group-profile')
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
  groupState.q=f.q||'';groupState.category=f.category||'';groupState.hasSpace=!!search.hasSpace.checked;  groupState.page=1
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
  }catch{toast('Profil kaydedilemedi.')}
 }
}
async function groupsAct(a,k){
 if(a==='groups-reload')return refreshGroups()
 if(a==='groups-view'){groupState.view=k;groupState.page=1;if(k==='home'||k==='discover'||k==='profile')await refreshGroups();else render();return}
 if(a==='groups-member'){groupState.view='member';groupState.memberId=k;await refreshGroups();return}
 if(a==='groups-open'){groupState.view='detail';groupState.detailId=k;groupState.tab='room';await refreshGroups();return}
 if(a==='groups-tab'){groupState.tab=k;render();return}
 if(a==='groups-page'){groupState.page=+k;await refreshGroups();return}
 if(a==='groups-join-open'){
  try{
   const joined=await groupsApi({action:'join',groupId:k})
   toast(joined.status==='pending'?'Başvurun alındı.':'Gruba katıldın.')
   groupState.view='home';await refreshGroups()
  }catch(err){toast(err.data?.error==='group_full'?'Grup dolu.':err.data?.error==='group_limit'?'En fazla 3 gruba katılabilirsin.':'Katılınamadı.')}
 }
}
