Object.assign(paths,{
 back:'M15 5l-7 7 7 7',next:'M9 5l7 7-7 7',lock:'M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3M12 15v2',search:'M18 11a7 7 0 1 1-14 0 7 7 0 0 1 14 0M16 16l5 5',
 door:'M10 4H5v16h5M14 8l4 4-4 4M18 12H9',flag:'M5 21V4M5 5c5-3 8 3 14 0v9c-6 3-9-3-14 0',horn:'M4 10v4h4l9 5V5l-9 5zM20 10v4',invite:'M4 7h16v10H4zM4 8l8 6 8-6',adduser:'M10 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7M3.5 20c0-3.8 2.6-6 6.5-6s6.5 2.2 6.5 6M19 8v6M16 11h6',user:'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8M4.5 20.5c.4-4 3.3-6 7.5-6s7.1 2 7.5 6',
 copy:'M8 8h12v12H8zM4 16V4h12',share:'M12 15V3M8 7l4-4 4 4M5 12v8h14v-8',medal:'M8 4h8v5a4 4 0 0 1-8 0zM8 5H4v1a4 4 0 0 0 4 4M16 5h4v1a4 4 0 0 1-4 4M12 13v4M8 20h8M10 17h4v3h-4z',minus:'M5 12h14',ban:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M6 6l12 12',crown:'M4 18h16M4 15l-1-8 5 4 4-6 4 6 5-4-1 8z',
 globe:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M3 12h18M12 3c5 5 5 13 0 18-5-5-5-13 0-18'})
const groupMaxSession=12*3600000
const groupPeriods=['day','week','month']
const emptyGroups=()=>({view:'home',list:'home',id:'',home:null,homeAt:0,discover:null,query:'',detail:null,period:'day',limit:50,error:'',offline:false,descOpen:false,code:'',order:'',tints:new Map()})
const groupState={...emptyGroups(),seq:0}
const monoNow=()=>performance.now()
const personPath='M12 12.2a4.3 4.3 0 1 0 0-8.6 4.3 4.3 0 0 0 0 8.6M4 21.2c.5-4.6 3.6-7.2 8-7.2s7.5 2.6 8 7.2z'
const memberTints=['#bba6ff','#7edcf5','#ff9db0','#ffc179','#8fe3b0','#9db4ff','#efa6f5','#f2dc8c']
const tintIndex=seed=>{let n=0;for(const c of String(seed))n=(n*31+c.charCodeAt(0))>>>0;return n%memberTints.length}
const memberTint=(seed='')=>groupState.tints.get(seed)||memberTints[tintIndex(seed)]
// The id picks the colour. In a group whose members are all known, those who share
// one pass to the least used colour, so few people never look alike.
function spreadTints(members){
 const used=memberTints.map(()=>0),tints=new Map(),ids=members.map(member=>member.memberId).sort()
 const give=(id,index)=>{used[index]++;tints.set(id,memberTints[index])}
 for(const id of ids)if(!used[tintIndex(id)])give(id,tintIndex(id))
 for(const id of ids)if(!tints.has(id))give(id,used.map((_,i)=>(tintIndex(id)+i)%used.length).reduce((a,b)=>used[b]<used[a]?b:a))
 return tints
}
// Everyone gets the silhouette until Odak characters exist.
function renderAvatar(seed='',extra=''){
 return '<span class="social-avatar '+extra+'" style="--tint:'+memberTint(seed)+'" aria-hidden="true"><svg viewBox="0 0 24 24"><path fill="currentColor" d="'+personPath+'"/></svg></span>'
}
// The single Odak group emblem: people circling one shared centre. Only its colour follows the group.
const groupEmblem=groupId=>'<span class="group-emblem" style="--tint:'+memberTint(groupId)+'" aria-hidden="true"><svg viewBox="0 0 48 48" fill="none"><ellipse cx="24" cy="24" rx="19" ry="9.5" stroke="currentColor" stroke-width="1.8" opacity=".55" transform="rotate(-28 24 24)"/><circle cx="24" cy="24" r="7.5" fill="currentColor"/><circle cx="8" cy="31.5" r="3.6" fill="currentColor"/><circle cx="39.5" cy="16" r="3.6" fill="currentColor"/><circle cx="31" cy="32.5" r="2.6" fill="currentColor" opacity=".8"/></svg></span>'

async function groupsApi(payload){
 if(!navigator.onLine)throw Error('offline')
 const owner=workspaceUid
 let token=''
 // Firebase may still be restoring the session right after a reload.
 for(let i=0;i<25&&!token&&db;i++){
  token=await getFirebaseToken()
  if(!token)await new Promise(resolve=>setTimeout(resolve,200))
 }
 // Another account may have signed in meanwhile; nothing may cross over.
 if(!token||owner!==workspaceUid)throw Error('auth')
 const response=await fetch('/api/groups',{method:'POST',headers:{Authorization:'Bearer '+token,'content-type':'application/json'},body:JSON.stringify(payload),cache:'no-store',signal:AbortSignal.timeout(15000)})
 const data=await response.json().catch(()=>({}))
 if(owner!==workspaceUid)throw Error('auth')
 if(!response.ok)throw Object.assign(Error(data.error||'groups'),{status:response.status,data})
 return data
}
const groupErrors={group_limit:'En fazla 3 gruba üye olabilirsin.',member_limit:'Bu kişi zaten üç gruba üye.',nickname:'Takma ad en fazla 24 karakter olabilir ve @ içeremez.',goal_low:'Bu hafta zaten bu kadar çalışıldı. Daha yüksek bir hedef seç.',invite_limited:'Çok fazla deneme yaptın. 15 dakika sonra yeniden dene.',invite_invalid:'Bu davet kodu geçerli değil.',invite_required:'Bu gruba davet koduyla girilir.',report_limited:'Çok fazla bildirim gönderdin.',announce_limit:'En fazla 8 duyuru tutulur. Önce birini sil.',founder_must_transfer:'Ayrılmadan önce kuruculuğu devret.',offline:'İnternet bağlantısı gerekiyor.'}
const groupFail=(err,fallback)=>groupErrors[err?.data?.error]||groupErrors[err?.message]||fallback
const groupAccess={
 open:['Herkese açık','İsteyen hemen katılır.','globe'],
 approval:['Onaylı','Katılmak isteyenleri siz onaylarsınız.','check'],
 private:['Özel','Yalnız davet koduyla girilir.','lock']}
const isStaff=()=>['founder','admin'].includes(groupState.detail?.me.role)
const myMember=()=>groupState.detail?.members.find(row=>row.memberId===groupState.detail.me.memberId)
const roleName=role=>role==='founder'?'Kurucu':role==='admin'?'Yönetici':'Üye'
const groupsFull=()=>(groupState.home?.groups.length||0)>=3
// The running session on top of the credited totals. Only its part after midnight counts for today.
const liveMs=member=>member.live?member.live.elapsed+(member.status==='studying'?monoNow()-member.live.seen:0):0
const sinceMidnight=()=>Date.now()-new Date().setHours(0,0,0,0)
const liveIn=(member,period)=>period==='day'?Math.min(liveMs(member),sinceMidnight()):liveMs(member)
const memberMs=(member,period=groupState.period)=>member.totals[groupPeriods.indexOf(period)]+liveIn(member,period)
const memberClock=member=>member.status==='studying'?digital(memberMs(member)):memberMs(member)?duration(memberMs(member)):'–'

/* Pages */
function renderGroupsPage(){
 const detail=groupState.view==='detail'
 const head=detail?'':'<div class="heading row group-head"><div><h1>Gruplar</h1>'+(groupState.home?'<div class="sub">'+groupState.home.groups.length+' / 3 grup</div>':'')+'</div>'+(groupState.home&&!groupsFull()?plus('groups-create','Grup oluştur'):'')+'</div>'+
  '<div class="left tabs group-tabs">'+btn('groups-view:home','Gruplarım',groupState.view==='home'?'chosen':'')+btn('groups-view:discover','Keşfet',groupState.view==='discover'?'chosen':'')+'</div>'
 let body
 if(groupState.offline)body=groupNotice('globe','Çevrimdışısın','Kişisel çalışman devam eder. Gruplar bağlantı gelince açılır.',btn('groups-reload','Yeniden dene'))
 else if(groupState.error)body=groupNotice('info',groupState.error,'',btn('groups-reload','Yeniden dene'))
 else body=detail?groupDetailView():groupState.view==='discover'?groupDiscoverView():groupHomeView()
 return '<div class="groups-shell">'+(detail&&(groupState.offline||groupState.error)?btn('groups-back',ic('back')+'Gruplar','text group-back'):'')+head+body+'</div>'
}
function groupNotice(iconKey,heading,text,action=''){
 return '<section class="card group-notice"><span class="tile">'+ic(iconKey)+'</span><b>'+esc(heading)+'</b>'+(text?'<p>'+esc(text)+'</p>':'')+action+'</section>'
}
const groupSkeleton=n=>'<div class="group-skeleton" role="status" aria-label="Yükleniyor">'+'<i></i>'.repeat(n)+'</div>'
const studyingText=n=>n?'<span class="group-live">'+n+' kişi çalışıyor</span>':'<span>Şu an çalışan yok</span>'
function groupHomeView(){
 if(!groupState.home)return groupSkeleton(2)
 const {groups,pending}=groupState.home
 const code='<button type="button" class="group-code-row" data-act="groups-code">'+ic('invite')+'<span class="grow">Davet kodun mu var?</span>'+ic('next')+'</button>'
 if(!groups.length&&!pending.length)return '<section class="group-welcome">'+groupScene({studying:[],total:9},'bos')+'<h2>Birlikte çalışın</h2><p>Arkadaşlarınla bir grup kur ya da Keşfet’ten bir gruba katıl. Kimin çalıştığını canlı gör, haftalık hedefe birlikte ulaş.</p>'+btn('groups-view:discover','Grupları keşfet','soft')+'</section>'+code
 return '<div class="group-list">'+groups.map(group=>'<button type="button" class="group-card '+(group.studyingCount?'live':'')+'" data-act="groups-open:'+esc(group.id)+'">'+groupEmblem(group.id)+(group.requests?'<i class="group-badge" aria-label="'+group.requests+' başvuru">'+group.requests+'</i>':'')+
  '<span class="grow"><b>'+esc(group.name)+'</b><small>'+studyingText(group.studyingCount)+'</small></span><span class="group-count">'+tr(group.memberCount)+'<small>üye</small></span></button>').join('')+
  pending.map(group=>'<button type="button" class="group-card pending" data-act="groups-pending:'+esc(group.id)+'">'+groupEmblem(group.id)+'<span class="grow"><b>'+esc(group.name)+'</b><small>Onay bekleniyor</small></span>'+ic('clock')+'</button>').join('')+'</div>'+
  (groupsFull()?'<p class="group-hint">Üç grup hakkının hepsi dolu.</p>':code)
}
function groupDiscoverView(){
 const {discover:data,home}=groupState
 const rows=!data||!home?groupSkeleton(4):data.groups.length?'<section class="card group-discover">'+data.groups.map(group=>{
  const {access}=group,mine=home.groups.some(row=>row.id===group.id),asked=!mine&&home.pending.some(row=>row.id===group.id)
  return '<button type="button" class="group-row" data-act="'+(mine?'groups-open:':asked?'groups-pending:':'groups-preview:')+esc(group.id)+'">'+groupEmblem(group.id)+'<span class="grow"><b>'+esc(group.name)+'</b><small>'+tr(group.memberCount)+' üye · '+groupAccess[access][0]+'</small></span>'+
   '<span class="group-row-end '+(mine||asked?'joined':'')+'">'+(mine?'Üyesin':asked?'Başvuruldu':access==='private'?ic('lock'):access==='approval'?'Başvur':'Katıl')+'</span></button>'
 }).join('')+'</section>':groupNotice('search',groupState.query?'Bu ada uyan grup yok':'Henüz grup yok','')
 return '<form id="group-search" class="group-search" role="search">'+ic('search')+'<input name="q" maxlength="40" value="'+esc(groupState.query)+'" placeholder="Grup ara" aria-label="Grup ara" enterkeyhint="search" autocomplete="off">'+(groupState.query?icon('groups-search-clear','close','Aramayı temizle'):'')+'</form>'+rows+
  (data?.hasMore?'<div class="group-more">'+btn('groups-more','Daha fazla göster')+'</div>':'')
}
// Members who are studying now circle the planet, which grows as the weekly goal fills.
function groupScene(detail,seed,goal=null){
 let n=0;for(const c of String(seed))n=(n*31+c.charCodeAt(0))>>>0
 const random=()=>{n=(n*1664525+1013904223)>>>0;return n/4294967296}
 const stars=Array.from({length:40},()=>'<circle cx="'+(random()*400).toFixed(1)+'" cy="'+(8+random()*230).toFixed(1)+'" r="'+(.4+random()*.9).toFixed(2)+'" opacity="'+(.2+random()*.55).toFixed(2)+'"/>').join('')
 const orbits=[[112,68],[172,98]]
 const at=([rx,ry],turn)=>[200+rx*Math.cos(turn*2*Math.PI),122+ry*Math.sin(turn*2*Math.PI)]
 const studying=detail.studying||[],rest=Math.min(12,Math.max(0,(detail.total||0)-studying.length))
 const dots=Array.from({length:rest},(_,i)=>{const [x,y]=at(orbits[i%2],(i*.381+.09)%1);return '<circle cx="'+x.toFixed(1)+'" cy="'+y.toFixed(1)+'" r="2.6"/>'}).join('')
 const people=[studying.slice(0,3),studying.slice(3,8)].flatMap((list,ring)=>list.map((member,i)=>{
  // A circle flattened to an ellipse. The start comes from the clock, so a redraw
  // changes nothing; with reduced motion everyone rests in a fixed place.
  const seconds=ring?150:100,rest=(i/list.length+(ring?.12:.04))*seconds,from=(rest+Date.now()/1000)%seconds,[rx,ry]=orbits[ring],flat=(ry/rx).toFixed(4),round=(rx/ry).toFixed(4)
  return '<g class="orbiter" data-act="groups-member:'+esc(member.memberId)+'" style="--tint:'+memberTint(member.memberId)+';--turn:'+seconds+'s;--from:-'+from.toFixed(2)+'s;--rest:-'+rest.toFixed(2)+'s" transform="translate(200 122) scale(1 '+flat+')"><g class="spin"><g transform="translate('+rx+')"><g class="spin"><g transform="scale(1 '+round+')">'+
   '<circle r="17" class="halo"/><circle r="12.5" class="body"/><path transform="translate(-8 -8.5) scale(.667)" d="'+personPath+'"/></g></g></g></g></g>'
 })).join('')
 const {defs,body}=planetFor(themeKey(db.theme),goal?Math.min(8,Math.floor(goal.progressMs*8/goal.targetMs)):2)
 return '<svg class="group-scene" viewBox="0 8 400 230" aria-hidden="true"><defs>'+defs+'</defs><g class="stars">'+stars+'</g><g class="orbits">'+orbits.map(([rx,ry])=>'<ellipse cx="200" cy="122" rx="'+rx+'" ry="'+ry+'"/>').join('')+'</g><g class="resting">'+dots+'</g>'+
  '<g transform="translate(200 122) scale(.86)"'+(goal?' data-act="groups-goal"':'')+'>'+body+'</g>'+people+'</svg>'
}
function groupGoalStrip(goal){
 if(!goal)return isStaff()?'<button type="button" class="group-goal" data-act="groups-goal">'+ic('goal')+'<span class="grow">Haftalık hedef belirle</span>'+ic('next')+'</button>':''
 const {done}=goal,hours=(Math.floor(goal.progressMs/360000)/10).toLocaleString('tr-TR')
 return '<button type="button" class="group-goal" data-act="groups-goal" style="--part:'+Math.min(100,goal.progressMs*100/goal.targetMs).toFixed(1)+'%">'+ic(done?'medal':'goal')+'<span class="grow">'+(done?'Hedef tamamlandı':'Haftalık hedef')+'</span><b>'+
  (goal.progressMs<3600000?duration(goal.progressMs):hours)+' / '+duration(goal.targetMs)+'</b>'+ic('next')+'</button>'
}
function groupDetailView(){
 const detail=groupState.detail
 if(!detail)return btn('groups-back',ic('back')+'Gruplar','text group-back')+groupSkeleton(3)
 const {group,goal}=detail,pending=detail.requests.length,news=detail.announcements[0],desc=group.description.trim()
 const hero='<section class="group-hero"><div class="row group-hero-top">'+icon('groups-back','back','Gruplara dön')+'<div class="left">'+(isStaff()?icon('groups-invite','adduser','Davet et'):'')+
  '<button type="button" class="icon" data-act="groups-settings" aria-label="'+(pending?'Ayarlar, '+pending+' başvuru bekliyor':'Ayarlar')+'" title="Ayarlar">'+ic('settings')+(pending?'<i class="group-badge">'+pending+'</i>':'')+'</button></div></div>'+
  groupScene(detail,group.id,goal)+
  '<div class="group-hero-text"><h1>'+esc(group.name)+'</h1><p>'+studyingText(detail.studyingCount)+' · '+tr(group.memberCount)+' üye</p>'+
  (active()?'<div class="digits group-clock">'+digital(timerTotal())+'</div>':desc?'<button type="button" class="group-desc '+(groupState.descOpen?'open':'')+'" data-act="groups-desc" aria-expanded="'+groupState.descOpen+'">'+esc(desc)+'</button>':'')+
  '<div class="pair group-timer">'+btn('start',ic(db.timer.start?'pause':'play')+(db.timer.start?'Duraklat':active()?'Devam et':'Çalışmaya başla'),'primary')+(active()?btn('finish',ic('stop')+'Bitir'):'')+'</div></div>'+groupGoalStrip(goal)+'</section>'
 const newsCard=news?'<button type="button" class="card group-news" data-act="groups-news">'+ic('horn')+'<span class="grow"><p>'+esc(news.body)+'</p><small>'+groupAgo(news.created)+(detail.announcements.length>1?' · '+detail.announcements.length+' duyuru':'')+'</small></span></button>':''
 const offer=detail.transfer?.mine?'<section class="card group-offer"><p>Kurucu, grubu sana devretmek istiyor.</p>'+btn('groups-transfer-accept','Kabul et','primary')+'</section>':''
 return '<div class="group-room">'+hero+'<div class="group-side">'+offer+newsCard+'<section class="card group-board"><div class="row title"><h2>Sıralama</h2>'+
  '<div class="left tabs">'+[['day','Bugün'],['week','Hafta'],['month','Ay']].map(([key,label])=>btn('groups-period:'+key,label,groupState.period===key?'chosen':'')).join('')+'</div></div>'+groupBoard(detail)+'</section></div></div>'
}
const groupOrder=detail=>[...detail.members].sort((a,b)=>(a.blocked?1:0)-(b.blocked?1:0)||(a.blocked?0:memberMs(b)-memberMs(a))||a.memberId.localeCompare(b.memberId))
const orderKey=members=>members.map(member=>member.memberId).join()
function groupBoard(detail){
 // With every member at hand, switching the period needs no request.
 const complete=detail.members.length>=detail.total
 groupState.order=''
 if(!complete&&detail.period!==groupState.period)return groupSkeleton(3)
 const members=groupOrder(detail)
 groupState.order=orderKey(members)
 const top=Math.max(1,...members.filter(member=>!member.blocked).map(member=>memberMs(member)))
 return '<ol class="group-members">'+members.map((member,i)=>{
  if(member.blocked)return '<li><button type="button" class="group-member" '+(member.blockedByMe?'data-act="groups-unblock:'+esc(member.memberId)+'"':'disabled')+'><span class="group-rank"></span><span class="social-avatar off">'+ic('ban')+'</span><span class="grow"><b>Engellenen üye</b></span>'+(member.blockedByMe?'<small>Engeli kaldır</small>':'')+'</button></li>'
  const self=member.memberId===detail.me.memberId,lesson=subjects[member.live?.lesson],ms=memberMs(member)
  const state=member.status==='studying'?(lesson&&member.live.lesson!==19?esc(lesson):'Çalışıyor'):member.status==='break'?'Mola':member.role==='member'?'':roleName(member.role)
  return '<li><button type="button" class="group-member '+member.status+(self?' self':'')+'" data-act="groups-member:'+esc(member.memberId)+'" style="--tint:'+memberTint(member.memberId)+';--part:'+(ms/top*100).toFixed(1)+'%">'+
   '<span class="group-rank">'+(ms?member.rank>members.length?member.rank:i+1:'')+'</span>'+renderAvatar(member.memberId,member.status)+
   '<span class="grow"><b>'+esc(member.nickname)+(self?' <em>Sen</em>':'')+'</b>'+(state?'<small>'+state+'</small>':'')+'</span><span class="group-time" data-member="'+esc(member.memberId)+'">'+memberClock(member)+'</span></button></li>'
 }).join('')+'</ol>'+(complete?detail.total===1&&isStaff()?'<button type="button" class="group-code-row" data-act="groups-invite">'+ic('adduser')+'<span class="grow">Arkadaşlarını davet et</span>'+ic('next')+'</button>':'':groupState.limit<500?'<div class="group-more">'+btn('groups-members-more','Daha fazla göster')+'</div>':'')
}
function groupAgo(created){
 const hours=Math.floor((Date.now()/1000-created)/3600)
 return hours<1?'Az önce':hours<24?hours+' saat önce':hours<48?'Dün':fmt(day(new Date(created*1000)))
}

/* Sheets */
function groupSheet(heading,html,back='',label=''){
 dlg.innerHTML='<div class="row title"><div class="left">'+(back?icon(back,'back','Geri'):'')+'<h2 tabindex="-1" autofocus'+(label?' aria-label="'+esc(label)+'"':'')+'>'+esc(heading)+'</h2></div>'+icon('close','close','Kapat')+'</div><div class="group-sheet">'+html+'</div>'
 if(!dlg.open)dlg.showModal()
 dlg.scrollTop=0
}
// An answer can arrive after its sheet was closed or replaced by another one.
function sheetWatch(){const node=dlg.firstElementChild;return ()=>dlg.open&&node.isConnected}
function showGroupError(err,fallback){const text=groupFail(err,fallback);if(dlg.open&&$('#error'))error(text);else toast(text)}
// Runs one submit at a time and shows failures inside the sheet.
function groupForm(run,fallback){
 const form=dlg.querySelector('form'),button=form.querySelector('.primary'),open=sheetWatch()
 form.onsubmit=async e=>{
  e.preventDefault()
  if(button.disabled)return
  button.disabled=true
  try{await run(Object.fromEntries(new FormData(form)),open)}
  catch(err){showGroupError(err,fallback)}
  button.disabled=false
 }
}
const groupError='<p id="error" class="red" role="alert" hidden></p>'
const nicknameField=(value=groupStore('groupName',''))=>'<label>Bu gruptaki takma adın<input name="nickname" maxlength="24" required autocomplete="off" value="'+esc(value)+'"></label>'
const groupShareNote='<p class="group-hint">Çalışma istatistiklerini gruptaki herkes görür.</p>'
function accessPicker(selected='open'){
 return '<fieldset class="group-options"><legend>Kimler katılabilir?</legend>'+Object.entries(groupAccess).map(([value,[label,text,key]])=>'<label><input type="radio" name="access" value="'+value+'" '+(value===selected?'checked':'')+'>'+ic(key)+'<span><b>'+label+'</b><small>'+text+'</small></span></label>').join('')+'</fieldset>'
}
function groupsCreateForm(group=null){
 return '<form>'+'<label>Grup adı<input name="name" maxlength="40" required autocomplete="off" value="'+esc(group?.name)+'"></label>'+(group?'':nicknameField())+accessPicker(group?.access)+
  '<label>Açıklama (isteğe bağlı)<textarea name="description" rows="3" maxlength="8000">'+esc(group?.description)+'</textarea></label>'+(group?'':groupShareNote)+groupError+'<button class="primary">'+(group?'Kaydet':'Grubu oluştur')+'</button></form>'
}
// The id is chosen here, so sending the form twice cannot create two groups.
function openGroupCreate(){
 const groupId=id()
 groupSheet('Yeni grup',groupsCreateForm())
 groupForm(async f=>{
  await groupsApi({action:'create',groupId,name:f.name,description:f.description,nickname:f.nickname,access:f.access})
  await enterGroup(groupId,f.nickname)
  if(f.access==='private')openInvite()
 },'Grup oluşturulamadı. Yeniden dene.')
}
function enterGroup(groupId,nickname){
 rememberGroups(1);setGroupStore('groupName',nickname)
 Object.assign(groupState,{list:'home',home:null,discover:null})
 dlg.close()
 flushGroupCredits()
 return openGroup(groupId)
}
function openGroupJoin(group,code=''){
 const {access}=group,needsCode=access==='private'&&!code
 groupSheet(group.name,'<div class="group-preview">'+groupEmblem(group.id)+'<div><b>'+tr(group.memberCount)+' üye</b><small>'+groupAccess[access][0]+'</small></div></div>'+(group.description?'<p class="group-about">'+esc(group.description)+'</p>':'')+
  (groupsFull()?'<p class="group-hint">Üç gruba üyesin. Katılmak için önce birinden ayrılman gerekir.</p>':'<form>'+(needsCode?codeField:'')+nicknameField()+groupShareNote+groupError+'<button class="primary">'+(access==='approval'?'Başvur':'Katıl')+'</button></form>'))
 if(groupsFull())return
 groupForm(async f=>{
  const {status}=await groupsApi({action:'join',groupId:group.id,inviteCode:code||readCode(f.code),nickname:f.nickname})
  if(status==='member')return enterGroup(group.id,f.nickname)
  dlg.close();toast('Başvurun gönderildi')
  groupState.home=null
  return showGroupList('home')
 },'Gruba katılınamadı. Bilgileri kontrol et.')
}
// Accepts the code itself or a whole invite link.
const readCode=value=>String(value||'').trim().split('/').pop()
const codeField='<label>Davet kodu<input name="code" maxlength="200" required autocomplete="off" autocapitalize="characters" spellcheck="false" class="group-code-input"></label>'
async function openInviteCode(code=''){
 if(code){
  groupSheet('Davet','<p class="group-hint" role="status">Davet açılıyor…</p>')
  const open=sheetWatch()
  try{
   if(!groupState.home)await loadHome()
   const {group}=await groupsApi({action:'resolveInvite',inviteCode:code})
   if(!open())return
   if(groupState.home?.groups.some(g=>g.id===group.id)){dlg.close();return openGroup(group.id)}
   return openGroupJoin(group,code)
  }catch(err){if(open())groupSheet('Davet','<p>'+esc(groupFail(err,'Davet açılamadı. Yeniden dene.'))+'</p>');return}
 }
 groupSheet('Davet koduyla katıl','<form>'+codeField+groupError+'<button class="primary">Devam et</button></form>')
 groupForm(async(f,open)=>{
  const code=readCode(f.code),{group}=await groupsApi({action:'resolveInvite',inviteCode:code})
  if(open())openGroupJoin(group,code)
 },'Davet açılamadı. Yeniden dene.')
}
const inviteLink=code=>location.origin+'/#gruplar/'+code
async function openInvite(back='',renew=false){
 if(!renew)groupSheet('Davet et',groupSkeleton(1),back)
 const open=sheetWatch()
 let body
 try{
  const {code}=await groupsApi({action:'invite',groupId:groupState.id,renew})
  groupState.code=code
  body='<div class="group-code">'+esc(code.slice(0,4)+' '+code.slice(4))+'</div><div class="two">'+btn('groups-invite-share',ic('share')+'Bağlantıyı paylaş','primary')+btn('groups-invite-copy',ic('copy')+'Kodu kopyala')+'</div>'+groupError+btn('groups-invite-renew:'+back,'Kodu yenile','text')+'<p class="group-hint">Yenilersen eski kod ve bağlantı çalışmaz.</p>'
 }catch(err){body='<p class="red" role="alert">'+esc(groupFail(err,'Davet kodu alınamadı. Yeniden dene.'))+'</p>'}
 if(open())groupSheet('Davet et',body,back)
}
const settingsRow=(action,key,label,note='',tone='')=>'<button type="button" class="group-setting '+tone+'" data-act="'+action+'">'+ic(key)+'<span class="grow">'+label+'</span>'+(note?'<small>'+esc(note)+'</small>':'')+ic('next')+'</button>'
function openGroupSettings(){
 const {me,requests,goal,announcements,transfer,group}=groupState.detail,founder=me.role==='founder'
 groupSheet('Ayarlar',(transfer?.offered?'<div class="group-offer"><p>Kuruculuk devri yanıt bekliyor.</p>'+btn('groups-transfer-cancel','İptal et')+'</div>':'')+groupError+
  (isStaff()&&requests.length?settingsRow('groups-requests','gruplar','Başvurular',String(requests.length),'hot'):'')+(founder?settingsRow('groups-info','edit','Grup bilgileri',groupAccess[group.access][0]):'')+
  (isStaff()?settingsRow('groups-invite:menu','adduser','Davet et'):'')+settingsRow('groups-goal:menu','goal','Haftalık hedef',goal?duration(goal.targetMs):'Yok')+settingsRow('groups-news:menu','horn','Duyurular',announcements.length?String(announcements.length):'Yok')+settingsRow('groups-nickname','user','Takma adın',myMember()?.nickname)+
  '<div class="group-setting-end">'+settingsRow('groups-report:group','flag','Grubu bildir')+(founder?settingsRow('groups-delete','trash','Grubu sil','','red'):settingsRow('groups-leave','door','Gruptan ayrıl','','red'))+'</div>')
}
function openGroupRequests(){
 const rows=groupState.detail.requests
 groupSheet('Başvurular',(rows.map(row=>'<div class="row group-request">'+renderAvatar(row.requestId)+'<b>'+esc(row.nickname)+'</b><div class="left">'+btn('groups-reject:'+row.requestId,'Reddet','text')+btn('groups-approve:'+row.requestId,'Kabul et','primary')+'</div></div>').join('')||empty('Bekleyen başvuru yok.'))+groupError,'groups-settings')
}
function openGroupNews(back='',editing=null){
 const {announcements}=groupState.detail
 groupSheet('Duyurular',(isStaff()?'<form><label>'+(editing?'Duyuruyu düzenle':'Yeni duyuru')+'<textarea name="body" maxlength="280" rows="3" required>'+esc(editing?.body)+'</textarea></label>'+groupError+'<button class="primary">'+(editing?'Kaydet':'Yayınla')+'</button></form>':groupError)+
  (announcements.map(item=>'<article class="group-post"><p>'+esc(item.body)+'</p><div class="row"><small>'+groupAgo(item.created)+'</small><div class="left">'+(isStaff()?icon('groups-news-edit:'+item.id,'edit','Düzenle')+icon('groups-news-delete:'+item.id,'trash','Sil'):icon('groups-report:announcement:'+item.id,'flag','Duyuruyu bildir'))+'</div></div></article>').join('')||empty('Duyuru yok.')),back)
 if(isStaff())groupForm(async(f,open)=>{await groupsApi({action:'announceSet',groupId:groupState.id,id:editing?.id,body:f.body});await refreshGroups();if(open())openGroupNews(back)},'Duyuru kaydedilemedi.')
}
const groupMedals={first_step:['İlk Adım','İlk haftalık hedef tamamlanır.'],together:['Birlikte Başardık','İki haftanın hedefi tamamlanır.'],steady:['Düzenli Takım','Üç haftanın hedefi tamamlanır.'],team_spirit:['Takım Ruhu','Hedefe birden fazla üye katkı verir.']}
// Small groups choose by the hour, large ones in bigger steps.
const goalStep=hours=>hours<10?1:hours<100?5:hours<500?25:100
function openGroupGoal(back='',editing=false){
 const {goal,achievements,weekMs,total}=groupState.detail,staff=isStaff()
 if(staff&&(editing||!goal)){
  const least=Math.floor(weekMs/3600000)+1
  let hours=Math.max(least,goal?Math.round(goal.targetMs/3600000):Math.min(500,total*10))
  groupSheet('Haftalık hedef','<form><div class="group-stepper"><button type="button" class="soft" aria-label="Azalt">'+ic('minus')+'</button><output aria-live="polite"></output><button type="button" class="soft" aria-label="Artır">'+ic('plus')+'</button></div><p class="group-hint">'+(weekMs?'Bu hafta şu ana kadar '+duration(weekMs)+' çalışıldı. ':'')+'Bütün üyelerin süresi birlikte sayılır. Hedef her pazartesi yeniden başlar.</p>'+groupError+'<button class="primary">Kaydet</button></form>',goal?'groups-goal:'+back:back?'groups-settings':'')
  const show=()=>{dlg.querySelector('output').innerHTML='<b>'+tr(hours)+'</b> saat';less.disabled=hours<=least}
  const [less,more]=dlg.querySelectorAll('.group-stepper button')
  less.onclick=()=>{const step=goalStep(hours-1);hours=Math.max(least,(Math.ceil(hours/step)-1)*step);show()}
  more.onclick=()=>{const step=goalStep(hours);hours=Math.min(10000,(Math.floor(hours/step)+1)*step);show()}
  show()
  return groupForm(async()=>{await groupsApi({action:'goalSet',groupId:groupState.id,targetMs:hours*3600000});dlg.close();toast('Haftalık hedef kaydedildi');await refreshGroups()},'Hedef kaydedilemedi.')
 }
 const left=goal?Math.max(0,goal.targetMs-goal.progressMs):0
 groupSheet('Haftalık hedef',(goal?'<div class="group-goal-sum"><b>'+duration(goal.progressMs)+'</b><span>/ '+duration(goal.targetMs)+'</span></div><div class="meter group-meter"><i style="width:'+Math.min(100,goal.progressMs*100/goal.targetMs)+'%"></i></div><p class="group-hint">'+(goal.done?'Bu haftanın hedefi tamamlandı.':'Pazar gününe kadar '+duration(left)+' kaldı.')+(groupState.detail.studyingCount?' Süren oturumlar bitince eklenir.':'')+'</p>'+(staff?'<div class="row">'+btn('groups-goal-clear','Hedefi kaldır','text')+btn('groups-goal-edit:'+back,'Hedefi değiştir')+'</div>':''):'<p class="group-hint">Bu hafta için hedef belirlenmedi.</p>')+groupError+
  '<h3 class="group-sub">Başarımlar</h3><div class="group-medals">'+Object.entries(groupMedals).map(([key,[name,text]])=>{const won=achievements.includes(key);return '<div class="'+(won?'won':'')+'"><span>'+ic(won?'medal':'lock')+'</span><b>'+name+'</b><small>'+text+'</small></div>'}).join('')+'</div>',back?'groups-settings':'')
}
async function openGroupMember(memberId){
 const member=groupState.detail.members.find(row=>row.memberId===memberId)
 if(!member)return
 const {me}=groupState.detail,self=memberId===me.memberId
 const head='<div class="group-person">'+renderAvatar(memberId,member.status+' big')+'<b>'+esc(member.nickname)+'</b><small>'+roleName(member.role)+'</small></div>'
 const show=html=>groupSheet('',head+html,'',member.nickname)
 show(groupSkeleton(2))
 const open=sheetWatch()
 let profile
 try{profile=await groupsApi({action:'memberProfile',groupId:groupState.id,memberId})}
 catch(err){if(open())show('<p>'+esc(groupFail(err,'Üye bilgileri açılamadı.'))+'</p>');return}
 if(!open())return
 // The sheet shows the same totals as the ranking, including the running session.
 const {last7}=profile,[today,week,month]=profile.totals.map((ms,i)=>ms+liveIn(member,groupPeriods[i])),live=liveMs(member)
 last7.at(-1).ms+=liveIn(member,'day')
 if(live)profile.subjects[member.live.lesson]=(profile.subjects[member.live.lesson]||0)+live
 const high=Math.max(1,...last7.map(row=>row.ms)),lessons=Object.entries(profile.subjects).filter(([key,ms])=>ms>0&&subjects[key]).sort((a,b)=>b[1]-a[1]),all=sum(lessons.map(row=>row[1]))
 const manage=(me.role==='founder'&&member.role!=='founder'?settingsRow('groups-role:'+memberId+':'+(member.role==='admin'?'member':'admin'),'medal',member.role==='admin'?'Yöneticilikten al':'Yönetici yap')+settingsRow('groups-transfer:'+memberId,'crown','Kuruculuğu devret'):'')+
  (isStaff()&&(me.role==='founder'||member.role==='member')?settingsRow('groups-kick:'+memberId,'door','Gruptan çıkar','','red'):'')
 show('<div class="group-stats"><div><b>'+duration(today)+'</b><small>Bugün</small></div><div><b>'+duration(week)+'</b><small>Bu hafta</small></div><div><b>'+duration(month)+'</b><small>Bu ay</small></div></div>'+
  '<h3 class="group-sub">Son 7 gün</h3><div class="group-week">'+last7.map(row=>'<div title="'+esc(fmt(row.day)+' · '+duration(row.ms))+'"><span>'+(row.ms?(row.ms/3600000).toLocaleString('tr-TR',{maximumFractionDigits:1}):'')+'</span><i style="--r:'+(row.ms/high).toFixed(3)+'"></i><small>'+esc(fmt(row.day,{weekday:'short'}))+'</small></div>').join('')+'</div>'+
  (lessons.length?'<h3 class="group-sub">Bu ayın dersleri</h3><div class="group-split">'+lessons.map(([key,ms])=>'<i style="--c:'+colors[key]+';flex:'+ms+'"></i>').join('')+'</div>'+lessons.map(([key,ms])=>'<div class="row group-lesson"><span>'+dot(key)+esc(subjects[key])+'</span><span>'+duration(ms)+' · %'+Math.round(ms*100/all)+'</span></div>').join(''):'')+
  (profile.achievements.length?'<h3 class="group-sub">Grup başarımları</h3><div class="group-badges">'+profile.achievements.map(key=>'<span class="pill">'+groupMedals[key][0]+'</span>').join('')+'</div>':'')+
  (self?'':'<div class="group-setting-end">'+groupError+manage+settingsRow('groups-report:member:'+memberId,'flag','Bildir')+settingsRow('groups-block:'+memberId,'ban','Engelle')+'</div>'))
}
function groupConfirm(heading,text,label,run,fallback){
 groupSheet(heading,'<form><p>'+esc(text)+'</p>'+groupError+'<div class="row"><button type="button" class="soft" data-act="close">Vazgeç</button><button class="primary danger">'+esc(label)+'</button></div></form>')
 groupForm(async()=>{await run();dlg.close()},fallback)
}
function openGroupReport(kind,target){
 const reasons=['Uygunsuz ad veya içerik','Rahatsız edici davranış','Gerçek olmayan süre','Diğer']
 groupSheet('Bildir','<form><fieldset class="group-options"><legend>Sorun nedir?</legend>'+reasons.map((reason,i)=>'<label><input type="radio" name="reason" value="'+reason+'" '+(i?'':'checked')+'><span><b>'+reason+'</b></span></label>').join('')+'</fieldset>'+groupError+'<button class="primary">Gönder</button></form>')
 groupForm(async f=>{await groupsApi({action:'report',groupId:groupState.id,kind,memberId:kind==='member'?target:undefined,announcementId:kind==='announcement'?target:undefined,reason:f.reason});dlg.close();toast('Bildirimin alındı')},'Bildirim gönderilemedi.')
}

/* Data */
async function loadHome(){
 groupState.home=await groupsApi({action:'list'});groupState.homeAt=Date.now()
 rememberGroups(groupState.home.groups.length)
 if(waitingCredits())groupsPresenceChanged()
}
function acceptDetail(detail){
 const seen=monoNow()
 for(const member of detail.members)if(member.live)member.live.seen=seen
 groupState.detail=Object.assign(detail,{day:now()})
 groupState.tints=detail.members.length<detail.total?new Map():spreadTints(detail.members)
 // Approved while studying: the room does not know about the running timer yet.
 if(active()&&myMember()?.status==='idle'&&Date.now()-groupLive.sentAt>10000)groupsPresenceChanged()
}
// A quiet refresh follows a live change. If it fails, the screen stays as it is.
async function refreshGroups(more=false,quiet=false){
 if(page!=='gruplar'||!db)return
 const seq=++groupState.seq,{view}=groupState
 groupState.error='';groupState.offline=!navigator.onLine
 if(groupState.offline)return render()
 try{
  if(view==='detail'){
   const detail=await groupsApi({action:'get',groupId:groupState.id,period:groupState.period,limit:groupState.limit})
   if(seq!==groupState.seq)return
   acceptDetail(detail)
  }else{
   if(!groupState.home||view==='home')await loadHome()
   if(view==='discover'){
    const next=more?groupState.discover.page+1:1,data=await groupsApi({action:'discover',page:next,pageSize:20,q:groupState.query})
    if(seq!==groupState.seq)return
    groupState.discover=more?{...data,groups:[...groupState.discover.groups,...data.groups.filter(g=>!groupState.discover.groups.some(old=>old.id===g.id))]}:data
   }
  }
 }catch(err){
  if(seq!==groupState.seq)return
  if(view==='detail'&&err.status===403)return leaveRoom()
  if(quiet&&navigator.onLine&&(view==='detail'?groupState.detail:groupState.home))return
  groupState.offline=err.message==='offline'||!navigator.onLine
  groupState.error=groupState.offline?'':err.message==='auth'?'Gruplar için yeniden giriş yapman gerekiyor.':'Gruplar yüklenemedi.'
 }
 if(seq===groupState.seq&&page==='gruplar')quiet?drawRoom():render()
}
// An open group is a step in the browser history, so the back button and the back
// swipe return to the list and a reload stays in the group.
function openGroup(groupId){
 if(history.state?.group!==groupId)history.pushState({group:groupId},'')
 return showGroup(groupId)
}
function showGroup(groupId){
 Object.assign(groupState,{view:'detail',id:groupId,detail:null,period:'day',limit:50,error:'',descOpen:false})
 render();main.scrollTop=0;window.scrollTo(0,0)
 return refreshGroups()
}
function showGroupList(view){
 Object.assign(groupState,{view,list:view,detail:null,error:''})
 render()
 if(!groupState.home||(view==='home'?Date.now()-groupState.homeAt>30000:!groupState.discover))return refreshGroups()
}
window.addEventListener('popstate',({state})=>{
 // Coming from another page, the hash change draws the group page itself.
 if(!db||page!=='gruplar'||routePage(location.hash)!=='gruplar')return
 dlg.close()
 if(state?.group)showGroup(state.group)
 else if(groupState.view==='detail')showGroupList(groupState.list)
})
if(history.state?.group)Object.assign(groupState,{view:'detail',id:history.state.group})
// Signing out leaves nothing of the account on the screen, connected or in the history.
function resetGroups(){
 stopGroupRoom()
 Object.assign(groupState,emptyGroups());groupState.seq++
 if(history.state?.group)history.replaceState(null,'')
}
function bindGroupForms(){
 const search=$('#group-search')
 if(search)search.onsubmit=e=>{
  e.preventDefault()
  groupState.query=String(new FormData(search).get('q')||'').trim();groupState.discover=null
  render();refreshGroups()
 }
}

/* Timer events. Nothing is sent while the timer simply runs. */
const groupLive={socket:null,id:'',retry:0,timer:null,clock:null,refresh:null,draw:null,pressedAt:0,away:null,hiddenAt:0,sentAt:0,failed:false,chain:Promise.resolve()}
const groupKey=name=>'odak.'+name+'.'+(typeof workspaceUid==='string'?workspaceUid:'')
function groupStore(name,fallback){try{return JSON.parse(localStorage.getItem(groupKey(name)))??fallback}catch{return fallback}}
function setGroupStore(name,value){try{localStorage.setItem(groupKey(name),JSON.stringify(value))}catch{}}
function clearGroupStore(){try{for(const name of ['groupName','groupMember','groupCredits'])localStorage.removeItem(groupKey(name))}catch{}}
// Accounts without a group ask at most once a day.
const rememberGroups=n=>setGroupStore('groupMember',{n,d:now()})
const outsideGroups=()=>{const known=groupStore('groupMember',null);return known?.n===0&&known.d===now()}
// Sessions wait here even without a group, because another device may have joined
// one today. The next request sends or drops them.
function queueGroupCredit(timerRun,parts,lesson,remove=false){
 if(!timerRun||!parts.length)return
 const longest=parts.length>100?[...parts].sort((a,b)=>b[1]-b[0]-a[1]+a[0]).slice(0,100).sort((a,b)=>a[0]-b[0]):parts
 setGroupStore('groupCredits',[...groupStore('groupCredits',[]).filter(row=>row.timerRun!==timerRun),{timerRun,parts:longest.map(([a,b])=>[a,b]).filter(([a,b])=>b>a),lesson,...(remove?{remove}:{})}].slice(-20))
}
// A timer session deleted from the own history leaves the ranking too.
function removeGroupCredit(session){
 if(!session?.timerRun||!session.spans?.length)return
 const start=new Date(session.d+'T00:00').getTime()
 queueGroupCredit('sil:'+session.id,session.spans.map(([a,b])=>[start+a,start+b]),session.s,true)
 groupsPresenceChanged()
}
const timerTotal=()=>Math.min(groupMaxSession,Math.round(sum(capture().map(row=>row.ms))))
function groupsPresenceChanged(){
 if(!db||typeof getFirebaseToken!=='function')return Promise.resolve()
 groupLive.sentAt=Date.now()
 groupLive.chain=groupLive.chain.then(sendTimerEvents).then(()=>{groupLive.failed=false},()=>{groupLive.failed=true})
 return groupLive.chain
}
async function sendTimerEvents(){
 if(!db||!navigator.onLine||outsideGroups())return
 for(let i=0;i<21;i++){
  const credit=groupStore('groupCredits',[])[0]||null,status=db.timer.start?'studying':active()?'break':'idle'
  const elapsed=status==='idle'?credit&&!credit.remove?sum(credit.parts.map(([a,b])=>b-a)):0:timerTotal(),lesson=status==='idle'?null:db.timer.s
  if(groupState.detail)applyPresence({member:groupState.detail.me.memberId,status,elapsed,lesson},true)
  const sent=await groupsApi({action:'timer',status,elapsed,lesson,credit:credit||undefined,now:Date.now()})
  rememberGroups(sent.groups)
  if(!credit)return
  if(!sent.groups)return setGroupStore('groupCredits',[])
  if(sent.credit==='rejected'&&!credit.remove){
   toast('Bu oturum sıralamaya eklenmedi. En fazla 12 saatlik oturumlar sayılır.')
   refreshGroups(false,true)
  }
  setGroupStore('groupCredits',groupStore('groupCredits',[]).filter(row=>row.timerRun!==credit.timerRun))
  if(!groupStore('groupCredits',[]).length)return
 }
}
const waitingCredits=()=>groupStore('groupCredits',[]).length>0
function flushGroupCredits(){
 if(waitingCredits()||db&&active())return groupsPresenceChanged()
}
function applyPresence({member:memberId,status,elapsed,lesson,totals,goal},own=false){
 const detail=groupState.detail,member=detail?.members.find(row=>row.memberId===memberId)
 if(goal&&detail?.goal){
  const reached=goal.done&&!detail.goal.done
  detail.goal=goal
  if(reached){toast('Haftalık hedefe ulaştınız');refreshGroups()}
 }
 if(member&&!member.blocked){
  // The own finish shows at once; the room then sends the exact totals.
  if(own&&status==='idle'&&member.live)totals=member.totals.map((ms,i)=>ms+(i?elapsed:Math.min(elapsed,sinceMidnight())))
  if(totals){detail.weekMs+=totals[1]-member.totals[1];member.totals=totals}
  member.live=status==='idle'?null:{elapsed,lesson,seen:monoNow()}
  detail.studyingCount+=(status==='studying')-(member.status==='studying')
  member.status=status
  detail.studying=[...detail.studying.filter(row=>row.memberId!==memberId),...(status==='studying'?[{memberId,nickname:member.nickname}]:[])].slice(0,8)
 }
 drawRoom()
}
// Live changes are drawn together, never in the middle of a tap, and leave the
// keyboard focus where it was.
function drawRoom(){
 groupLive.draw??=setTimeout(()=>{
  groupLive.draw=null
  if(!db||page!=='gruplar')return
  if(Date.now()-groupLive.pressedAt<800)return drawRoom()
  const act=document.activeElement?.dataset?.act
  render()
  if(act)main.querySelector('[data-act="'+act+'"]')?.focus({preventScroll:true})
 },100)
}
document.addEventListener('pointerdown',()=>{groupLive.pressedAt=Date.now()})
for(const end of ['click','pointercancel'])document.addEventListener(end,()=>{groupLive.pressedAt=0})
function stopGroupRoom(){
 const socket=groupLive.socket
 groupLive.socket=null;groupLive.id='';clearTimeout(groupLive.timer);clearTimeout(groupLive.refresh)
 if(typeof clearInterval==='function')clearInterval(groupLive.clock)
 groupLive.clock=null
 if(socket)try{socket.close(1000,'inactive')}catch{}
}
async function connectGroupRoom(){
 const groupId=groupState.id
 groupLive.id=groupId
 const retry=()=>{
  if(groupLive.id!==groupId)return
  groupLive.socket=null
  groupLive.timer=setTimeout(async()=>{if(groupLive.id===groupId){await refreshGroups(false,true);if(groupLive.id===groupId)connectGroupRoom()}},[2,5,15,30,60,120][Math.min(5,groupLive.retry++)]*1000)
 }
 try{
  const token=await getFirebaseToken()
  if(groupLive.id!==groupId)return
  if(!token)return retry()
  const endpoint=new URL('/api/groups/live',location.href)
  endpoint.protocol=endpoint.protocol==='https:'?'wss:':'ws:'
  endpoint.searchParams.set('group',groupId)
  const socket=groupLive.socket=new WebSocket(endpoint.href,['odak-groups-v1',token])
  socket.onopen=()=>{groupLive.retry=0}
  socket.onmessage=event=>{
   if(groupLive.socket!==socket)return
   const message=JSON.parse(event.data)
   if(message.type==='presence')applyPresence(message)
   else if(message.type==='left'){stopGroupRoom();toast('Artık bu grubun üyesi değilsin');leaveRoom()}
   // A room that moved on before the socket opened is read again.
   else if(message.type==='changed'||message.version!==groupState.detail?.version){
    clearTimeout(groupLive.refresh)
    groupLive.refresh=setTimeout(refreshGroups,200+Math.random()*1200,false,true)
   }
  }
  socket.onclose=()=>{if(groupLive.socket===socket)retry()}
 }catch{retry()}
}
function leaveRoom(){
 if(history.state?.group)history.replaceState(null,'')
 if(dlg.open)dlg.close()
 groupState.home=null
 return showGroupList('home')
}
function tickGroupRoom(){
 const detail=groupState.detail,members=detail?.members||[]
 if(document.hidden||!detail)return
 if(detail.day!==now()){detail.day=now();refreshGroups(false,true)}
 for(const node of main.querySelectorAll('.group-member.studying .group-time')){
  const member=members.find(row=>row.memberId===node.dataset.member)
  if(member)node.textContent=memberClock(member)
 }
 const clock=db.timer.start&&main.querySelector('.group-clock')
 if(clock)clock.textContent=digital(timerTotal())
 // Someone just overtook another member.
 if(groupState.order&&orderKey(groupOrder(detail))!==groupState.order)drawRoom()
}
function syncGroupRoom(){
 const invite=page==='gruplar'&&groupInvite()
 if(invite){
  history.replaceState(null,'','#gruplar')
  let code='';try{code=decodeURIComponent(invite)}catch{}
  if(code)openInviteCode(code)
 }
 const open=page==='gruplar'&&groupState.view==='detail'&&groupState.detail&&navigator.onLine&&typeof WebSocket==='function'
 if(!open||groupLive.id!==groupState.id)stopGroupRoom()
 if(open){
  if(!groupLive.id&&!document.hidden)connectGroupRoom()
  if(!groupLive.clock)groupLive.clock=setInterval(tickGroupRoom,1000)
 }
 // While the app is in use, a long session confirms itself at most hourly and
 // a failed event is sent again after five minutes.
 if(db&&(groupLive.failed||db.timer.start)&&Date.now()-groupLive.sentAt>(groupLive.failed?300000:3600000))groupsPresenceChanged()
}
// A short look at another app keeps the room open; a longer one closes it.
document.addEventListener('visibilitychange',()=>{
 clearTimeout(groupLive.away)
 if(document.hidden){groupLive.hiddenAt=Date.now();groupLive.away=setTimeout(stopGroupRoom,60000);return}
 const fresh=groupState.view==='detail'?groupLive.socket?.readyState===1&&Date.now()-groupLive.hiddenAt<60000:Date.now()-groupState.homeAt<30000
 if(!fresh)resumeGroups()
})
window.addEventListener('online',()=>{if(db)flushGroupCredits();resumeGroups()})
// Coming back to the app or the network. A list that is being browsed stays in place.
function resumeGroups(){
 const {view,discover,offline,error}=groupState,failed=offline||!!error
 if(db&&page==='gruplar'&&(failed||view!=='discover'||!discover))refreshGroups(false,!failed)
}

/* Actions */
async function groupAction(payload,after,fallback){
 const open=dlg.open?sheetWatch():()=>false
 try{await groupsApi({groupId:groupState.id,...payload});await after(open)}
 catch(err){showGroupError(err,fallback)}
}
async function groupsAct(a,k,j){
 const detail=groupState.detail,name=detail?.members.find(row=>row.memberId===k)?.nickname||'Bu üye'
 switch(a){
  case'groups-reload':return refreshGroups()
  case'groups-view':return showGroupList(k)
  case'groups-back':return history.state?.group?history.back():showGroupList(groupState.list)
  case'groups-open':return openGroup(k)
  case'groups-create':return openGroupCreate()
  case'groups-code':return openInviteCode()
  case'groups-pending':{
   const group=groupState.home?.pending.find(row=>row.id===k)
   return group&&groupSheet(group.name,'<p class="group-hint">Başvurun yöneticilerin onayını bekliyor. Kabul edilince grup burada açılır.</p>'+groupError+btn('groups-withdraw:'+k,'Başvuruyu geri çek'))
  }
  case'groups-withdraw':return groupAction({action:'withdraw',groupId:k},()=>{dlg.close();groupState.home=null;render();return refreshGroups()},'Başvuru geri çekilemedi.')
  case'groups-preview':{const group=groupState.discover?.groups.find(row=>row.id===k);return group&&openGroupJoin(group)}
  case'groups-more':return refreshGroups(true)
  case'groups-search-clear':groupState.query='';groupState.discover=null;render();return refreshGroups()
  case'groups-members-more':groupState.limit+=50;return refreshGroups()
  case'groups-period':groupState.period=k;render();return detail.members.length<detail.total?refreshGroups():undefined
  case'groups-desc':groupState.descOpen=!groupState.descOpen;return render()
  case'groups-member':return openGroupMember(k)
  case'groups-settings':return openGroupSettings()
  case'groups-requests':return openGroupRequests()
  case'groups-invite':return openInvite(k?'groups-settings':'')
  case'groups-goal':return openGroupGoal(k||'')
  case'groups-goal-edit':return openGroupGoal(k||'',true)
  case'groups-news':return openGroupNews(k?'groups-settings':'')
  case'groups-news-edit':return openGroupNews('',detail.announcements.find(row=>row.id===k))
  case'groups-report':return openGroupReport(k,j)
  case'groups-info':
   groupSheet('Grup bilgileri',groupsCreateForm(detail.group),'groups-settings')
   return groupForm(async f=>{
    await groupsApi({action:'updateGroup',groupId:groupState.id,name:f.name,description:f.description,access:f.access})
    dlg.close();toast('Grup bilgileri kaydedildi');groupState.home=null;await refreshGroups()
   },'Bilgiler kaydedilemedi.')
  case'groups-nickname':
   groupSheet('Takma adın','<form>'+nicknameField(myMember()?.nickname)+groupError+'<button class="primary">Kaydet</button></form>','groups-settings')
   return groupForm(async f=>{
    await groupsApi({action:'setNickname',groupId:groupState.id,nickname:f.nickname})
    dlg.close();toast('Takma adın değişti');await refreshGroups()
   },'Takma ad kaydedilemedi.')
  case'groups-invite-copy':case'groups-invite-share':{
   const {code}=groupState,link=inviteLink(code)
   try{
    if(a==='groups-invite-share'&&navigator.share)return await navigator.share({title:'Odak · '+detail.group.name,text:detail.group.name+' grubuna katıl',url:link})
    await navigator.clipboard.writeText(a==='groups-invite-share'?link:code)
    dlg.close();toast(a==='groups-invite-share'?'Bağlantı kopyalandı':'Kod kopyalandı')
   }catch(err){if(err?.name!=='AbortError')error('Kopyalanamadı. Kodu elle seçebilirsin.')}
   return
  }
  case'groups-invite-renew':return openInvite(k,true)
  case'groups-goal-clear':return groupAction({action:'goalSet',targetMs:0},()=>{dlg.close();return refreshGroups()},'Hedef kaldırılamadı.')
  case'groups-news-delete':return groupAction({action:'announceDelete',id:k},async open=>{await refreshGroups();if(open())openGroupNews()},'Duyuru silinemedi.')
  case'groups-approve':case'groups-reject':return groupAction({action:a.slice(7),requestId:k},async open=>{await refreshGroups();if(open())openGroupRequests()},'Başvuru yanıtlanamadı. Listeyi yenileyip tekrar dene.')
  case'groups-role':return groupAction({action:'setRole',memberId:k,role:j},()=>{dlg.close();toast('Rol değişti');return refreshGroups()},'Rol değiştirilemedi.')
  case'groups-transfer-accept':case'groups-transfer-cancel':return groupAction({action:a==='groups-transfer-accept'?'transferAccept':'transferCancel'},()=>{dlg.close();return refreshGroups()},'İşlem tamamlanamadı.')
  case'groups-transfer':return groupConfirm('Kuruculuğu devret',name+' kabul ederse grubun kurucusu olur.','Öner',async()=>{await groupsApi({action:'transferOffer',groupId:groupState.id,memberId:k});await refreshGroups()},'Devir önerilemedi.')
  case'groups-kick':return groupConfirm('Gruptan çıkar',name+' gruptan çıkarılsın mı? Yeniden katılmak isterse onayınız gerekir.','Çıkar',async()=>{await groupsApi({action:'kick',groupId:groupState.id,memberId:k});await refreshGroups()},'Üye çıkarılamadı.')
  case'groups-block':return groupConfirm('Engelle',name+' ile birbirinizin süresini ve bilgilerini görmezsiniz.','Engelle',async()=>{await groupsApi({action:'block',groupId:groupState.id,memberId:k});await refreshGroups()},'Üye engellenemedi.')
  case'groups-unblock':return groupConfirm('Engeli kaldır','Bu üye ile birbirinizi yeniden görürsünüz.','Engeli kaldır',async()=>{await groupsApi({action:'unblock',groupId:groupState.id,memberId:k});await refreshGroups()},'Engel kaldırılamadı.')
  case'groups-leave':return groupConfirm('Gruptan ayrıl','Kişisel çalışma kayıtların silinmez.','Ayrıl',async()=>{stopGroupRoom();await groupsApi({action:'leave',groupId:groupState.id});await leaveRoom()},'Gruptan ayrılamadın.')
  case'groups-delete':return groupConfirm('Grubu sil',detail.group.name+' bütün üyeler için kapanır. Kişisel çalışma kayıtları silinmez. Bu işlem geri alınamaz.','Grubu sil',async()=>{stopGroupRoom();await groupsApi({action:'deleteGroup',groupId:groupState.id});await leaveRoom()},'Grup silinemedi.')
 }
}
