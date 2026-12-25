Object.assign(paths,{
 back:'M15 5l-7 7 7 7',next:'M9 5l7 7-7 7',lock:'M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3M12 15v2',search:'M18 11a7 7 0 1 1-14 0 7 7 0 0 1 14 0M16 16l5 5',
 door:'M10 4H5v16h5M14 8l4 4-4 4M18 12H9',flag:'M5 21V4M5 5c5-3 8 3 14 0v9c-6 3-9-3-14 0',horn:'M4 10v4h4l9 5V5l-9 5zM20 10v4',invite:'M4 7h16v10H4zM4 8l8 6 8-6',adduser:'M10 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7M3.5 20c0-3.8 2.6-6 6.5-6s6.5 2.2 6.5 6M19 8v6M16 11h6',user:'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8M4.5 20.5c.4-4 3.3-6 7.5-6s7.1 2 7.5 6',
 copy:'M8 8h12v12H8zM4 16V4h12',share:'M12 15V3M8 7l4-4 4 4M5 12v8h14v-8',medal:'M8 4h8v5a4 4 0 0 1-8 0zM8 5H4v1a4 4 0 0 0 4 4M16 5h4v1a4 4 0 0 1-4 4M12 13v4M8 20h8M10 17h4v3h-4z',ban:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M6 6l12 12',crown:'M4 18h16M4 15l-1-8 5 4 4-6 4 6 5-4-1 8z',
 globe:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M3 12h18M12 3c5 5 5 13 0 18-5-5-5-13 0-18'})
const groupMaxSession=12*3600000
const groupPeriods=['day','week','month']
const emptyGroups=()=>({view:'home',list:'home',id:'',home:null,homeAt:0,discover:null,query:'',detail:null,period:'day',limit:50,error:'',offline:false,descOpen:false,code:'',order:'',opening:'',arrival:null,tints:new Map()})
const groupState={...emptyGroups(),seq:0}
const monoNow=()=>performance.now()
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
// A member is a star in the own colour, on the stage and in every list.
const memberStar='<span class="group-star" aria-hidden="true"></span>'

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
const groupErrors={group_limit:'En fazla 3 gruba üye olabilirsin.',member_limit:'Bu kişi zaten üç gruba üye.',nickname:'Takma ad en fazla 24 karakter olabilir ve @ içeremez.',invite_limited:'Çok fazla deneme yaptın. 15 dakika sonra yeniden dene.',invite_invalid:'Bu davet kodu geçerli değil.',invite_required:'Bu gruba davet koduyla girilir.',report_limited:'Çok fazla bildirim gönderdin.',announce_limit:'En fazla 8 duyuru tutulur. Önce birini sil.',founder_must_transfer:'Ayrılmadan önce kuruculuğu devret.',offline:'İnternet bağlantısı gerekiyor.'}
const groupFail=(err,fallback)=>groupErrors[err?.data?.error]||groupErrors[err?.message]||fallback
const groupAccess={
 open:['Herkese açık','İsteyen hemen katılır. Grubun içini herkes görür.','globe'],
 approval:['Onaylı','Katılmak isteyenleri siz onaylarsınız. Grubun içini herkes görür.','check'],
 private:['Özel','Yalnız davet koduyla girilir. İçini yalnız üyeler görür.','lock']}
const isStaff=()=>['founder','admin'].includes(groupState.detail?.me.role)
const isVisitor=()=>!!groupState.detail&&!groupState.detail.me.memberId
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
 const failed=groupState.offline||groupState.error,room=groupState.view==='detail'
 if(room&&!failed)return groupRoomView()
 const home=groupState.view==='home'
 const body=groupState.offline?groupNotice('Çevrimdışısın','Kişisel çalışman devam eder. Gruplar bağlantı gelince açılır.')
  :groupState.error?groupNotice(groupState.error):home?groupHomeView():groupDiscoverView()
 return '<div class="groups"><div class="group-head">'+(room?btn('groups-back',ic('back')+'Gruplar','text'):
  '<h1 class="group-tabs">'+[['home','Gruplarım'],['discover','Keşfet']].map(([view,label])=>'<button type="button" data-act="groups-view:'+view+'" aria-pressed="'+(groupState.view===view)+'" class="'+(groupState.view===view?'chosen':'')+'">'+label+'</button>').join('')+'</h1>'+
  (home||failed?'':groupSearch())+(groupState.home&&!groupsFull()?btn('groups-create',ic('plus')+'<span>Grup kur</span>','soft','Grup kur'):''))+'</div>'+body+'</div>'
}
function groupNotice(heading,text=''){
 return '<section class="group-notice"><b>'+esc(heading)+'</b>'+(text?'<p>'+esc(text)+'</p>':'')+btn('groups-reload','Yeniden dene')+'</section>'
}
const groupWait=(n,rows='')=>'<div class="group-wait '+rows+'" role="status" aria-label="Yükleniyor">'+'<i></i>'.repeat(n)+'</div>'
const groupCredit='<button type="button" class="group-credit" data-act="groups-photos">Galaksi fotoğrafları: ESA/Hubble, NASA, ESO</button>'
const sumDays=group=>sum(group.days)
const groupBars=days=>{const top=Math.max(1,...days);return '<span class="group-bars" aria-hidden="true">'+days.map(ms=>'<i style="--r:'+(ms/top).toFixed(2)+'"></i>').join('')+'</span>'}
// Running sessions count too: what the list brought plus the time since then.
const coverLive=group=>group.studyingCount?group.liveMs+group.studyingCount*(Date.now()-groupState.homeAt):group.liveMs||0
function groupHomeView(){
 if(!groupState.home)return groupWait(2)
 const {groups,pending}=groupState.home,code=btn('groups-code',ic('invite')+'Davet kodun mu var?','text')
 if(!groups.length&&!pending.length)return '<section class="group-welcome">'+galaxyCover('bos',4*hourMs)+'<h2>Birlikte çalışın</h2><p>Arkadaşlarınla bir grup kur ya da Keşfet’ten bir gruba katıl. Çalışmaya başlayınca aynı anda çalışan herkesi grubunun galaksisinde görürsün.</p><div class="pair">'+
  btn('groups-create','Grup kur','primary')+btn('groups-view:discover','Grupları keşfet')+'</div>'+code+'</section><div class="group-foot">'+groupCredit+'</div>'
 const covers=[...groups.map(group=>{
  const away=Date.now()-groupState.homeAt,people=(group.studying||[]).map(([memberId,ms])=>({tint:memberTint(memberId),ms:ms+away})),live=coverLive(group),days=[...group.days.slice(0,6),group.days[6]+live]
  return '<button type="button" class="group-cover" data-act="groups-open:'+esc(group.id)+'">'+galaxyCover(group.id,sumDays(group)+live,false,people)+
   '<span class="group-cover-text"><b>'+esc(group.name)+(group.requests?'<i class="group-badge" aria-label="'+group.requests+' başvuru">'+group.requests+'</i>':'')+'</b><span class="group-people">'+groupPeople(group.studyingCount,group.memberCount)+'</span>'+groupTotal(days,sumDays(group)+live)+'</span></button>'
 }),...pending.map(group=>'<button type="button" class="group-cover pending" data-act="groups-open:'+esc(group.id)+'">'+galaxyCover(group.id,sumDays(group))+'<span class="group-cover-text"><b>'+esc(group.name)+'</b><span class="group-people">Onay bekleniyor</span>'+groupTotal(group.days,sumDays(group))+'</span></button>')]
 return '<div class="group-covers" data-n="'+covers.length+'" style="--n:'+Math.min(3,covers.length)+'">'+covers.join('')+'</div><div class="group-foot">'+(groupsFull()?'<p class="group-hint">Üç grup hakkının hepsi dolu.</p>':code)+groupCredit+'</div>'
}
const groupPeople=(studying,members)=>studying?'<span class="live">'+studying+' kişi çalışıyor</span> · '+tr(members)+' üye':tr(members)+' üye'
const groupTotal=(days,ms)=>'<span class="group-total">'+groupBars(days)+'<span><b>'+duration(ms)+'</b><small>son 7 gün</small></span></span>'
const groupSearch=({query}=groupState)=>'<form id="group-search" class="group-search" role="search">'+ic('search')+'<input name="q" maxlength="40" value="'+esc(query)+'" placeholder="Grup ara" aria-label="Grup ara" enterkeyhint="search" autocomplete="off">'+(query?icon('groups-search-clear','close','Aramayı temizle'):'')+'</form>'
function groupDiscoverView(){
 const {discover:data,home,query}=groupState
 const list=!data||!home?groupWait(6,'rows'):!data.groups.length?'<section class="group-notice"><b>'+(query?'Bu ada uyan grup yok':'Henüz grup yok')+'</b></section>'
  :(query?'':'<p class="group-hint">Son 7 günde en çok çalışan gruplar</p>')+'<div class="group-atlas">'+data.groups.map((group,i)=>{
   const {access}=group,ms=sumDays(group),mine=home.groups.some(row=>row.id===group.id),asked=!mine&&home.pending.some(row=>row.id===group.id),locked=access==='private'&&!mine
   // Size and light follow the study time.
   return '<button type="button" class="group-cover" data-act="'+(locked?'groups-locked:':'groups-open:')+esc(group.id)+'" style="--size:'+(.62+.38*Math.min(1,Math.log10(1+ms/hourMs)/3)).toFixed(2)+'"><span class="group-sky">'+galaxyCover(group.id,ms,true)+'</span><span class="group-cover-text"><b>'+(query?'':'<em>'+(i+1)+'</em>')+esc(group.name)+'</b><strong>'+duration(ms)+'</strong><small>'+tr(group.memberCount)+' üye · '+(mine?'Üyesin':asked?'Başvuruldu':groupAccess[access][0])+'</small></span>'+groupBars(group.days)+'</button>'
  }).join('')+'</div>'
 return list+(data?.hasMore?'<div class="group-more">'+btn('groups-more','Daha fazla göster')+'</div>':'')+'<div class="group-foot">'+groupCredit+'</div>'
}
// What is already known about a group before its page answers.
function groupBrief(groupId=groupState.id){
 const {home,discover}=groupState,last=groupStore('groupLast',null)
 return [...home?.groups||[],...home?.pending||[],...discover?.groups||[]].find(row=>row.id===groupId)||(last?.id===groupId?last:null)
}
function groupRoomView(){
 const {detail}=groupState,group=detail?.group||groupBrief(),visitor=isVisitor(),pending=detail?.requests.length||0,galaxy=galaxyOf(groupState.id)
 const tools=!detail?'':visitor?icon('groups-report:group','flag','Grubu bildir'):(isStaff()?icon('groups-invite','adduser','Davet et'):'')+
  '<button type="button" class="icon" data-act="groups-settings" aria-label="'+(pending?'Ayarlar, '+pending+' başvuru bekliyor':'Ayarlar')+'" title="Ayarlar">'+ic('settings')+(pending?'<i class="group-badge">'+pending+'</i>':'')+'</button>'
 const top='<div class="group-top">'+icon('groups-back','back','Gruplara dön')+'<div class="group-name"><h1>'+esc(group?.name)+'</h1><p class="group-people">'+(group?groupPeople(detail?.studyingCount,group.memberCount):'')+'</p></div><div class="left">'+tools+'</div></div>'
 const notes=!detail?'':(detail.transfer?.mine?'<section class="group-offer"><p>Kurucu, grubu sana devretmek istiyor.</p>'+btn('groups-transfer-accept','Kabul et','primary')+'</section>':'')+groupNews(detail)+
  (group.description.trim()?'<button type="button" class="group-desc '+(groupState.descOpen?'open':'')+'" data-act="groups-desc" aria-expanded="'+groupState.descOpen+'">'+esc(group.description.trim())+'</button>':'')
 return '<div class="group-room">'+top+'<div class="group-stage" aria-hidden="true"></div><div class="group-now">'+(visitor?groupDoor(detail):groupTimer())+'</div>'+
  '<div class="group-facts">'+(detail?groupFacts(detail):'')+'</div><div class="group-side"><div class="group-notes">'+notes+'</div>'+
  '<section class="group-board"><div class="row"><h2>Sıralama</h2><div class="group-periods">'+[['day','Bugün'],['week','7 gün'],['month','30 gün']].map(([key,label])=>'<button type="button" data-act="groups-period:'+key+'" aria-pressed="'+(groupState.period===key)+'" class="'+(groupState.period===key?'chosen':'')+'">'+label+'</button>').join('')+'</div></div><div class="group-scroll">'+(detail?groupBoard(detail):groupWait(5,'rows'))+'</div></section>'+
  '<button type="button" class="group-credit" data-act="groups-photos">'+galaxy.name+' · '+galaxy.distance+' milyon ışık yılı uzakta</button></div></div>'
}
const groupTimer=()=>(active()?'<div class="digits group-clock">'+digital(timerTotal())+'</div>':'')+'<div class="pair">'+btn('start',ic(db.timer.start?'pause':'play')+(db.timer.start?'Duraklat':active()?'Devam et':'Çalışmaya başla'),'primary')+(active()?btn('finish',ic('stop')+'Bitir'):'')+'</div>'
// A visitor sees the group like a member and finds the way in where the timer would be.
function groupDoor({group,me}){
 if(me.asked)return '<p class="group-hint">Başvurun yöneticilerin onayını bekliyor.</p>'+btn('groups-withdraw:'+group.id,'Başvuruyu geri çek')
 if(groupsFull())return '<p class="group-hint">Üç gruba üyesin. Katılmak için önce birinden ayrılman gerekir.</p>'
 return '<div class="pair">'+btn('groups-join',group.access==='approval'?'Katılmak için başvur':'Gruba katıl','primary')+'</div>'
}
function groupNews({announcements:list}){
 return list.length?'<button type="button" class="group-news" data-act="groups-news">'+ic('horn')+'<span class="grow"><p>'+esc(list[0].body)+'</p><small>'+groupAgo(list[0].created)+(list.length>1?' · '+list.length+' duyuru':'')+'</small></span></button>':''
}
// The whole group with the sessions that are still running.
function groupSums(detail){
 const live=period=>sum(detail.members.filter(member=>member.live).map(member=>liveIn(member,period)))
 return {day:detail.group.days[6]+live('day'),week:sumDays(detail.group)+live('week')}
}
function groupFacts(detail){
 const {day,week}=groupSums(detail),hours=starHours(week/hourMs)
 return '<div class="group-total">'+groupBars([...detail.group.days.slice(0,6),day])+'<span><b>'+duration(week)+'</b><small>son 7 gün</small></span><span><b>'+duration(day)+'</b><small>bugün</small></span></div><p class="group-legend">'+(hours>1?'Her yıldız, son 7 günde çalışılan '+hours+' saat':'Her yıldız, son 7 günde çalışılan bir saat')+'</p>'
}
const groupOrder=detail=>[...detail.members].sort((a,b)=>(a.blocked?1:0)-(b.blocked?1:0)||(a.blocked?0:memberMs(b)-memberMs(a))||a.memberId.localeCompare(b.memberId))
const orderKey=members=>members.map(member=>member.memberId).join()
function groupBoard(detail){
 // With every member at hand, switching the period needs no request.
 const complete=detail.members.length>=detail.total
 groupState.order=''
 if(!complete&&detail.period!==groupState.period)return groupWait(5,'rows')
 const members=groupOrder(detail)
 groupState.order=orderKey(members)
 const top=Math.max(1,...members.filter(member=>!member.blocked).map(member=>memberMs(member)))
 return '<ol class="group-members">'+members.map((member,i)=>{
  if(member.blocked)return '<li><button type="button" class="group-member off" '+(member.blockedByMe?'data-act="groups-unblock:'+esc(member.memberId)+'"':'disabled')+'><span class="group-rank"></span>'+memberStar+'<span class="grow">Engellenen üye</span>'+(member.blockedByMe?'<small>Engeli kaldır</small>':'')+'</button></li>'
  const self=member.memberId===detail.me.memberId,lesson=member.live&&member.live.lesson!==19?subjects[member.live.lesson]:'',ms=memberMs(member)
  const note=member.status==='studying'?lesson||'':member.status==='break'?'Mola':member.role==='member'?'':roleName(member.role)
  // Beyond the loaded part only the own row and whoever studies are listed.
  return '<li><button type="button" class="group-member '+member.status+(self?' self':'')+'" data-act="groups-member:'+esc(member.memberId)+'" style="--tint:'+memberTint(member.memberId)+';--part:'+(ms/top*100).toFixed(1)+'%">'+
   '<span class="group-rank">'+(!ms?'':complete||i<groupState.limit?i+1:member.rank||'')+'</span>'+memberStar+'<span class="grow"><b>'+esc(member.nickname)+'</b>'+(self?'<em>Sen</em>':'')+(note?'<small>'+esc(note)+'</small>':'')+'</span><span class="group-time" data-member="'+esc(member.memberId)+'">'+memberClock(member)+'</span></button></li>'
 }).join('')+'</ol>'+(complete?detail.total===1&&isStaff()?'<button type="button" class="group-invite" data-act="groups-invite">'+ic('adduser')+'Arkadaşlarını davet et</button>':'':groupState.limit<500?'<div class="group-more">'+btn('groups-members-more','Daha fazla göster')+'</div>':'')
}
function groupAgo(created){
 const hours=Math.floor((Date.now()/1000-created)/3600)
 return hours<1?'Az önce':hours<24?hours+' saat önce':hours<48?'Dün':fmt(day(new Date(created*1000)))
}

/* Stage: one canvas outlives every redraw of the page. */
let groupStage=null
const stagePeople=({members,me})=>members.filter(member=>!member.blocked).map(member=>{
 const self=member.memberId===me.memberId,own=self&&active()
 return {id:member.memberId,name:member.nickname,tint:memberTint(member.memberId),me:self,week:member.totals[1],live:own?db.timer.start?'studying':'break':member.status==='idle'?'':member.status,ms:own?timerTotal:()=>liveMs(member)}
})
function mountStage(){
 const slot=main.querySelector('.group-stage')
 if(typeof slot?.append!=='function'||typeof ResizeObserver!=='function')return
 groupStage??=new GalaxyStage(memberId=>openGroupMember(memberId))
 groupStage.mount(slot,groupState.id,groupState.arrival)
 groupState.arrival=null
 if(groupState.detail)groupStage.show(stagePeople(groupState.detail))
}
// Where the tapped galaxy stands now; it flies to the middle from there.
function coverPose(groupId){
 const node=main.querySelector('[data-act="groups-open:'+groupId+'"] .galaxy')
 if(typeof node?.getBoundingClientRect!=='function')return null
 const box=node.getBoundingClientRect(),{tilt,roll}=galaxyOf(groupId)
 return {x:box.left+box.width/2,y:box.top+box.height/2,R:box.width/2.24,tilt,roll:roll*Math.PI/180}
}
// Pages blend into each other where the browser offers it.
function glide(update,clock=false){
 if(typeof document.startViewTransition!=='function'||matchMedia('(prefers-reduced-motion:reduce)').matches)return update()
 const root=document.documentElement
 root.classList.toggle('clock-flight',clock)
 const change=document.startViewTransition(update)
 change.ready.catch(()=>{})
 change.finished.finally(()=>root.classList.remove('clock-flight'))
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
const groupShareNote=access=>'<p class="group-hint">'+(access==='private'?'Takma adını ve çalışma sürelerini gruptaki herkes görür.':access?'Takma adını ve çalışma sürelerini Odak’taki herkes görebilir.':'Grubun içini gören herkes takma adını ve çalışma sürelerini de görür.')+'</p>'
function accessPicker(selected='open'){
 return '<fieldset class="group-options"><legend>Kimler katılabilir?</legend>'+Object.entries(groupAccess).map(([value,[label,text,key]])=>'<label><input type="radio" name="access" value="'+value+'" '+(value===selected?'checked':'')+'>'+ic(key)+'<span><b>'+label+'</b><small>'+text+'</small></span></label>').join('')+'</fieldset>'
}
function groupsCreateForm(group=null){
 return '<form>'+'<label>Grup adı<input name="name" maxlength="40" required autocomplete="off" value="'+esc(group?.name)+'"></label>'+(group?'':nicknameField())+accessPicker(group?.access)+
  '<label>Açıklama (isteğe bağlı)<textarea name="description" rows="3" maxlength="8000">'+esc(group?.description)+'</textarea></label>'+(group?'':groupShareNote())+groupError+'<button class="primary">'+(group?'Kaydet':'Grubu oluştur')+'</button></form>'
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
 return visiting(groupId)?refreshGroups():openGroup(groupId)
}
const visiting=groupId=>groupState.view==='detail'&&groupState.id===groupId&&isVisitor()
function openGroupJoin(group,code=''){
 const {access}=group,needsCode=access==='private'&&!code,inside=visiting(group.id)
 groupSheet(group.name,(inside?'':'<div class="group-preview"><span class="group-sky">'+galaxyCover(group.id,sumDays(group),true)+'</span><div><b>'+duration(sumDays(group))+'</b><small>son 7 gün</small><small>'+tr(group.memberCount)+' üye · '+groupAccess[access][0]+'</small></div></div>'+(group.description?'<p class="group-about">'+esc(group.description)+'</p>':''))+
  (groupsFull()?'<p class="group-hint">Üç gruba üyesin. Katılmak için önce birinden ayrılman gerekir.</p>':'<form>'+(needsCode?codeField:'')+nicknameField()+groupShareNote(access)+groupError+'<button class="primary">'+(access==='approval'?'Başvur':'Katıl')+'</button></form>'))
 if(groupsFull())return
 groupForm(async f=>{
  const {status}=await groupsApi({action:'join',groupId:group.id,inviteCode:code||readCode(f.code),nickname:f.nickname})
  if(status==='member')return enterGroup(group.id,f.nickname)
  dlg.close();toast('Başvurun gönderildi')
  setGroupStore('groupName',f.nickname);groupState.home=null
  return visiting(group.id)?refreshGroups():showGroupList('home')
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
 if(!renew)groupSheet('Davet et',groupWait(1,'rows'),back)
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
 const {me,requests,announcements,transfer,group}=groupState.detail,founder=me.role==='founder'
 groupSheet('Ayarlar',(transfer?.offered?'<div class="group-offer"><p>Kuruculuk devri yanıt bekliyor.</p>'+btn('groups-transfer-cancel','İptal et')+'</div>':'')+groupError+
  (isStaff()&&requests.length?settingsRow('groups-requests','gruplar','Başvurular',String(requests.length),'hot'):'')+(founder?settingsRow('groups-info','edit','Grup bilgileri',groupAccess[group.access][0]):'')+
  (isStaff()?settingsRow('groups-invite:menu','adduser','Davet et'):'')+settingsRow('groups-news:menu','horn','Duyurular',announcements.length?String(announcements.length):'Yok')+settingsRow('groups-nickname','user','Takma adın',myMember()?.nickname)+
  '<div class="group-setting-end">'+settingsRow('groups-report:group','flag','Grubu bildir')+(founder?settingsRow('groups-delete','trash','Grubu sil','','red'):settingsRow('groups-leave','door','Gruptan ayrıl','','red'))+'</div>')
}
function openGroupRequests(){
 const rows=groupState.detail.requests
 groupSheet('Başvurular',(rows.map(row=>'<div class="row group-request"><b>'+esc(row.nickname)+'</b><div class="left">'+btn('groups-reject:'+row.requestId,'Reddet','text')+btn('groups-approve:'+row.requestId,'Kabul et','primary')+'</div></div>').join('')||empty('Bekleyen başvuru yok.'))+groupError,'groups-settings')
}
function openGroupNews(back='',editing=null){
 const {announcements}=groupState.detail
 groupSheet('Duyurular',(isStaff()?'<form><label>'+(editing?'Duyuruyu düzenle':'Yeni duyuru')+'<textarea name="body" maxlength="280" rows="3" required>'+esc(editing?.body)+'</textarea></label>'+groupError+'<button class="primary">'+(editing?'Kaydet':'Yayınla')+'</button></form>':groupError)+
  (announcements.map(item=>'<article class="group-post"><p>'+esc(item.body)+'</p><div class="row"><small>'+groupAgo(item.created)+'</small><div class="left">'+(isStaff()?icon('groups-news-edit:'+item.id,'edit','Düzenle')+icon('groups-news-delete:'+item.id,'trash','Sil'):icon('groups-report:announcement:'+item.id,'flag','Duyuruyu bildir'))+'</div></div></article>').join('')||empty('Duyuru yok.')),back)
 if(isStaff())groupForm(async(f,open)=>{await groupsApi({action:'announceSet',groupId:groupState.id,id:editing?.id,body:f.body});await refreshGroups();if(open())openGroupNews(back)},'Duyuru kaydedilemedi.')
}
async function openGroupMember(memberId){
 const member=groupState.detail.members.find(row=>row.memberId===memberId)
 if(!member)return
 const {me}=groupState.detail,self=memberId===me.memberId,tint='style="--tint:'+memberTint(memberId)+'"'
 const head='<div class="group-person"><span class="'+member.status+'" '+tint+'>'+memberStar+'</span><b>'+esc(member.nickname)+'</b><small>'+roleName(member.role)+'</small></div>'
 const show=html=>groupSheet('',head+html,'',member.nickname)
 show(groupWait(3,'rows'))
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
 show('<div class="group-stats"><div><b>'+duration(today)+'</b><small>Bugün</small></div><div><b>'+duration(week)+'</b><small>Son 7 gün</small></div><div><b>'+duration(month)+'</b><small>Son 30 gün</small></div></div>'+
  '<div class="group-days" '+tint+'>'+last7.map(row=>'<div title="'+esc(fmt(row.day)+' · '+duration(row.ms))+'"><span>'+(row.ms?(row.ms/3600000).toLocaleString('tr-TR',{maximumFractionDigits:1}):'')+'</span><i style="--r:'+(row.ms/high).toFixed(3)+'"></i><small>'+esc(fmt(row.day,{weekday:'short'}))+'</small></div>').join('')+'</div>'+
  (lessons.length?'<h3 class="group-sub">Son 30 günün dersleri</h3><div class="group-split">'+lessons.map(([key,ms])=>'<i style="--c:'+colors[key]+';flex:'+ms+'"></i>').join('')+'</div>'+lessons.map(([key,ms])=>'<div class="row group-lesson"><span>'+dot(key)+esc(subjects[key])+'</span><span>'+duration(ms)+' · %'+Math.round(ms*100/all)+'</span></div>').join(''):'')+
  (self?'':'<div class="group-setting-end">'+groupError+manage+settingsRow('groups-report:member:'+memberId,'flag','Bildir')+(me.memberId?settingsRow('groups-block:'+memberId,'ban','Engelle'):'')+'</div>'))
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

// The licence of the photographs asks for their owners to be named.
function openGroupPhotos(){
 groupSheet('Galaksi fotoğrafları','<p class="group-hint">Her grubun galaksisi gerçek bir teleskop fotoğrafıdır. Fotoğraflar CC BY 4.0 lisanslıdır; kırpıldı, düzleştirildi ve kenarları yumuşatıldı.</p><ul class="group-photos">'+
  [...galaxyPhotos,skyPhoto].map(([,photo,name,,credit])=>'<li><a href="'+photoPage(photo)+'" target="_blank" rel="noopener">'+esc(name)+'</a><small>'+esc(credit)+'</small></li>').join('')+'</ul>')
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
 groupState.detail=Object.assign(detail,{day:now(),at:Date.now()})
 if(detail.members.length>=detail.total)for(const [memberId,tint] of spreadTints(detail.members))groupState.tints.set(memberId,tint)
 if(detail.me.memberId)setGroupStore('groupLast',{id:detail.group.id,name:detail.group.name,memberCount:detail.group.memberCount})
 // Approved while studying: the room does not know about the running timer yet.
 if(active()&&myMember()?.status==='idle'&&Date.now()-groupLive.sentAt>10000)groupsPresenceChanged()
}
// A room that has just come with the start of a session is not read again.
const enterGroups=()=>{if(!(groupState.detail&&Date.now()-groupState.detail.at<5000))return refreshGroups()}
// A quiet refresh follows a live change. If it fails, the screen stays as it is.
async function refreshGroups(more=false,quiet=false){
 // The answer to the start of a session brings its room along.
 if(page!=='gruplar'||!db||groupState.opening)return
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
 groupState.arrival=coverPose(groupId)
 if(history.state?.group!==groupId)history.pushState({group:groupId},'')
 return showGroup(groupId)
}
const roomOf=groupId=>({view:'detail',id:groupId,detail:null,period:'day',limit:50,error:'',descOpen:false})
const toTop=()=>{main.scrollTop=0;window.scrollTo(0,0)}
function showGroup(groupId){
 Object.assign(groupState,roomOf(groupId))
 glide(()=>{render();toTop()})
 return refreshGroups()
}
function showGroupList(view){
 const leaving=groupState.view==='detail'
 Object.assign(groupState,{view,list:view,detail:null,error:''})
 if(leaving)glide(()=>{render();toTop()});else render()
 if(!groupState.home||(view==='home'?Date.now()-groupState.homeAt>30000:!groupState.discover))return refreshGroups()
}
/* A session started in Bugün opens the group, so nobody studies alone. The timer
   event already goes to the server; its answer carries the room and saves a request. */
function openGroupForSession(){
 if(page!=='bugun'||!navigator.onLine||outsideGroups())return false
 const last=groupStore('groupLast',null)?.id,own=groupState.home?.groups,groupId=own?own.some(row=>row.id===last)?last:own[0]?.id:last
 // A device that does not know the group yet learns it from the answer.
 groupState.opening=groupId||'any'
 if(groupId)enterSessionRoom(groupId)
 return !!groupId
}
function enterSessionRoom(groupId){
 history.pushState({group:groupId,session:true},'','#gruplar')
 Object.assign(groupState,roomOf(groupId),{list:'home',offline:false})
}
function sessionRoomArrived(room){
 const asked=groupState.opening
 groupState.opening=''
 if(asked==='any'){
  if(!room||page!=='bugun'||dlg.open||!db.timer.start)return
  enterSessionRoom(room.group.id);acceptDetail(room)
  return glide(()=>{render();toTop()},true)
 }
 if(page!=='gruplar'||groupState.view!=='detail'||groupState.id!==asked)return
 if(!room)return refreshGroups()
 if(room.group.id!==asked){groupState.id=room.group.id;history.replaceState({group:room.group.id,session:true},'')}
 acceptDetail(room);render()
}
window.addEventListener('popstate',({state})=>{
 if(!db||routePage(location.hash)!=='gruplar')return
 // Coming from another page, the hash change draws the group page itself.
 if(page!=='gruplar'){if(state?.group&&state.group!==groupState.id)Object.assign(groupState,roomOf(state.group));return}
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
 paintSky();mountStage()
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
function clearGroupStore(){try{for(const name of ['groupName','groupMember','groupCredits','groupLast'])localStorage.removeItem(groupKey(name))}catch{}}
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
 groupLive.chain=groupLive.chain.then(sendTimerEvents).then(()=>{groupLive.failed=false},()=>{groupLive.failed=true}).then(()=>{
  // The start did not get through: the room is read the usual way.
  if(groupState.opening){groupState.opening='';return refreshGroups()}
 })
 return groupLive.chain
}
async function sendTimerEvents(){
 if(!db||!navigator.onLine||outsideGroups())return
 for(let i=0;i<21;i++){
  const credit=groupStore('groupCredits',[])[0]||null,status=db.timer.start?'studying':active()?'break':'idle'
  const elapsed=status==='idle'?credit&&!credit.remove?sum(credit.parts.map(([a,b])=>b-a)):0:timerTotal(),lesson=status==='idle'?null:db.timer.s
  if(groupState.detail)applyPresence({member:groupState.detail.me.memberId,status,elapsed,lesson},true)
  const sent=await groupsApi({action:'timer',status,elapsed,lesson,credit:credit||undefined,open:groupState.opening||undefined,now:Date.now()})
  rememberGroups(sent.groups)
  if(groupState.opening)sessionRoomArrived(sent.room)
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
function applyPresence({member:memberId,status,elapsed,lesson,totals,who},own=false){
 const detail=groupState.detail
 let member=detail?.members.find(row=>row.memberId===memberId)
 // Of a large group only the first part is loaded. Whoever starts now joins the screen.
 if(detail&&!member&&who&&status!=='idle'){
  const [nickname,role,...sums]=who
  detail.members.push(member={memberId,nickname,role,status:'idle',totals:sums,live:null,rank:0})
 }
 if(member&&!member.blocked){
  // The own finish shows at once; the room then sends the exact totals.
  if(own&&status==='idle'&&member.live)totals=member.totals.map((ms,i)=>ms+(i?elapsed:Math.min(elapsed,sinceMidnight())))
  if(totals){detail.group.days[6]=Math.max(0,detail.group.days[6]+totals[1]-member.totals[1]);member.totals=totals}
  member.live=status==='idle'?null:{elapsed,lesson,seen:monoNow()}
  detail.studyingCount+=(status==='studying')-(member.status==='studying')
  member.status=status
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
 if(groupStore('groupLast',null)?.id===groupState.id)setGroupStore('groupLast',null)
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
 // The sums of the group move with the running sessions, once a minute is enough.
 const facts=main.querySelector('.group-facts'),minute=Math.floor(Date.now()/60000)
 if(facts&&detail.minute!==minute&&detail.studyingCount){detail.minute=minute;facts.innerHTML=groupFacts(detail)}
 groupStage?.tick()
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
  if(!groupLive.id&&!document.hidden){
   // Whoever only looks into a group for a moment opens no live connection.
   groupLive.id=groupState.id
   if(isVisitor())groupLive.timer=setTimeout(connectGroupRoom,5000)
   else connectGroupRoom()
  }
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
  case'groups-back':
   // The step before a room that a session opened is Bugün, not the list.
   if(history.state?.session)history.replaceState(null,'')
   return history.state?.group?history.back():showGroupList(groupState.list)
  case'groups-open':return openGroup(k)
  case'groups-create':return openGroupCreate()
  case'groups-code':return openInviteCode()
  case'groups-withdraw':return groupAction({action:'withdraw',groupId:k},()=>{groupState.home=null;return refreshGroups()},'Başvuru geri çekilemedi.')
  case'groups-join':return openGroupJoin(detail.group)
  case'groups-locked':{const group=groupState.discover?.groups.find(row=>row.id===k);return group&&openGroupJoin(group)}
  case'groups-photos':return openGroupPhotos()
  case'groups-more':return refreshGroups(true)
  case'groups-search-clear':groupState.query='';groupState.discover=null;render();return refreshGroups()
  case'groups-members-more':groupState.limit+=50;return refreshGroups()
  case'groups-period':groupState.period=k;render();return detail.members.length<detail.total?refreshGroups():undefined
  case'groups-desc':groupState.descOpen=!groupState.descOpen;return render()
  case'groups-member':return openGroupMember(k)
  case'groups-settings':return openGroupSettings()
  case'groups-requests':return openGroupRequests()
  case'groups-invite':return openInvite(k?'groups-settings':'')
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
// The own tab leads back from a group to the list, as in other apps.
document.addEventListener('click',e=>{
 if(page!=='gruplar'||groupState.view!=='detail'||!e.target.closest?.('#primary-nav a[href="#gruplar"]'))return
 e.preventDefault();groupsAct('groups-back')
})
// Pointing at a row lights up that member's orbit and stars.
for(const [event,on] of [['pointerover',true],['pointerout',false]])main.addEventListener(event,e=>{
 const row=e.pointerType==='mouse'&&e.target.closest?.('.group-member')
 if(row)groupStage?.highlight(on?row.querySelector('.group-time')?.dataset.member||'':'')
})
