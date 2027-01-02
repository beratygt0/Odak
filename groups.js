Object.assign(paths,{
 back:'M15 5l-7 7 7 7',next:'M9 5l7 7-7 7',lock:'M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3M12 15v2',search:'M18 11a7 7 0 1 1-14 0 7 7 0 0 1 14 0M16 16l5 5',
 door:'M10 4H5v16h5M14 8l4 4-4 4M18 12H9',flag:'M5 21V4M5 5c5-3 8 3 14 0v9c-6 3-9-3-14 0',horn:'M4 10v4h4l9 5V5l-9 5zM20 10v4',invite:'M4 7h16v10H4zM4 8l8 6 8-6',adduser:'M10 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7M3.5 20c0-3.8 2.6-6 6.5-6s6.5 2.2 6.5 6M19 8v6M16 11h6',user:'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8M4.5 20.5c.4-4 3.3-6 7.5-6s7.1 2 7.5 6',
 dots:'M5 12h.01M12 12h.01M19 12h.01',copy:'M8 8h12v12H8zM4 16V4h12',share:'M12 15V3M8 7l4-4 4 4M5 12v8h14v-8',medal:'M8 4h8v5a4 4 0 0 1-8 0zM8 5H4v1a4 4 0 0 0 4 4M16 5h4v1a4 4 0 0 1-4 4M12 13v4M8 20h8M10 17h4v3h-4z',ban:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M6 6l12 12',crown:'M4 18h16M4 15l-1-8 5 4 4-6 4 6 5-4-1 8z',
 globe:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M3 12h18M12 3c5 5 5 13 0 18-5-5-5-13 0-18'})
const groupMaxSession=12*3600000
const emptyGroups=()=>({cheeredAt:0,view:'home',list:'home',id:'',home:null,homeAt:0,discover:null,query:'',detail:null,limit:50,error:'',offline:false,descOpen:false,code:'',order:'',opening:'',person:null,says:new Map(),rises:new Map(),event:null})
const groupState={...emptyGroups(),seq:0}
const monoNow=()=>performance.now()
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
// The running session on top of the credited totals. Only its part after six in the morning counts for today.
const liveMs=member=>member.live?member.live.elapsed+(member.status==='studying'?monoNow()-member.live.seen:0):0
const sinceDayStart=()=>Date.now()-new Date(now()+'T06:00')
const liveToday=member=>Math.min(liveMs(member),sinceDayStart())
const memberMs=member=>member.totals[0]+liveToday(member)
const memberClock=member=>digital(memberMs(member))

/* Pages */
function renderGroupsPage(){
 const failed=groupState.offline||groupState.error,room=groupState.view==='detail'
 if(room&&!failed)return groupState.person?groupPersonView():groupRoomView()
 const home=groupState.view==='home'
 const body=groupState.offline&&groupState.view!=='mate'?groupNotice('Çevrimdışısın','Kişisel çalışman devam eder. Gruplar bağlantı gelince açılır.')
  :groupState.error?groupNotice(groupState.error):home?groupHomeView():groupState.view==='mate'?groupMateView():groupDiscoverView()
 return '<div class="groups"><div class="group-head">'+(room?btn('groups-back',ic('back')+'Gruplar','text'):
  '<h1 class="group-tabs">'+[['home','Gruplarım'],['discover','Keşfet'],['mate','Yoldaş']].map(([view,label])=>'<button type="button" data-act="groups-view:'+view+'" aria-pressed="'+(groupState.view===view)+'" class="'+(groupState.view===view?'chosen':'')+'">'+label+'</button>').join('')+'</h1>'+
  (groupState.view!=='discover'||failed?'':groupSearch())+(home&&groupState.home&&!groupsFull()?btn('groups-create',ic('plus')+'<span>Grup kur</span>','soft','Grup kur'):''))+'</div>'+body+'</div>'
}
function groupNotice(heading,text=''){
 return '<section class="group-notice"><b>'+esc(heading)+'</b>'+(text?'<p>'+esc(text)+'</p>':'')+btn('groups-reload','Yeniden dene')+'</section>'
}
const groupWait=(n,rows='')=>'<div class="group-wait '+rows+'" role="status" aria-label="Yükleniyor">'+'<i></i>'.repeat(n)+'</div>'
const sumDays=group=>sum(group.days)
function groupHomeView(){
 if(!groupState.home)return groupWait(2)
 const {groups,pending}=groupState.home,code=btn('groups-code',ic('invite')+'Davet kodun mu var?','text')
 if(!groups.length&&!pending.length)return '<section class="group-welcome"><div class="group-crew">'+companion(2*hourMs,'still')+companion(8*hourMs,'studying',{kind:'earth'})+companion(5*hourMs,'still')+'</div><h2>Birlikte çalışın</h2><p>Arkadaşlarınla bir grup kur ya da Keşfet’ten bir gruba katıl. Çalışmaya başlayınca kimin çalıştığını burada canlı görürsün.</p><div class="pair">'+
  btn('groups-create','Grup kur','primary')+btn('groups-view:discover','Grupları keşfet')+'</div>'+code+'</section>'
 const away=Date.now()-groupState.homeAt
 const card=(group,crew,note,days)=>'<button type="button" class="group-card" data-act="groups-open:'+esc(group.id)+'"><span class="group-crew">'+crew+'</span><span class="group-card-text"><b>'+esc(group.name)+(group.requests?'<i class="group-badge" aria-label="'+group.requests+' başvuru">'+group.requests+'</i>':'')+'</b><span class="group-people">'+note+'</span></span>'+groupTotal(sum(days))+'</button>'
 const cards=[...groups.map(group=>{
  // Whoever studies now is on the card. If nobody does, the own companion waits there.
  const crew=(group.studying||[]).slice(0,5).map(([,ms,kind])=>companion(ms+away,'studying',{kind})).join('')||companion(ownDayMs(),'idle',{kind:ownMate()})
  return card(group,crew,groupPeople(group.studyingCount,group.memberCount),group.days)
 }),...pending.map(group=>card(group,companion(0,'idle',{kind:ownMate()}),'Onay bekleniyor',group.days))]
 return '<div class="group-cards" data-n="'+cards.length+'">'+cards.join('')+'</div><div class="group-foot">'+(groupsFull()?'<p class="group-hint">En fazla üç gruba katılabilirsin.</p>':code)+'</div>'
}
// The own day as the groups count it: finished timer sessions plus the open one.
const ownDayMs=()=>sum(db.sessions.filter(row=>row.timerRun&&row.d===now()).map(row=>row.ms))+(capture().find(row=>row.d===now())?.ms||0)
const groupPeople=(studying,members)=>studying?'<span class="live">'+studying+' kişi çalışıyor</span> · '+tr(members)+' üye':tr(members)+' üye'
const groupTotal=ms=>'<span class="group-total"><b>'+duration(ms)+'</b><small>son 7 gün</small></span>'
const groupSearch=({query}=groupState)=>'<form id="group-search" class="group-search" role="search">'+ic('search')+'<input name="q" maxlength="40" value="'+esc(query)+'" placeholder="Grup ara" aria-label="Grup ara" enterkeyhint="search" autocomplete="off">'+(query?icon('groups-search-clear','close','Aramayı temizle'):'')+'</form>'
// The light beside a group compares the last 7 days: the first of the list shines most.
function groupDiscoverView(){
 const {discover:data,home,query}=groupState
 if(!data||!home)return groupWait(5,'rows')
 if(!data.groups.length)return '<section class="group-notice"><b>'+(query?'Bu ada uyan grup yok':'Henüz grup yok')+'</b></section>'
 const most=Math.max(1,...data.groups.map(sumDays))
 return '<div class="group-ranks">'+data.groups.map((group,i)=>{
  const {access}=group,ms=sumDays(group),mine=home.groups.some(row=>row.id===group.id),asked=!mine&&home.pending.some(row=>row.id===group.id),locked=access==='private'&&!mine,about=group.description.trim()
  return '<button type="button" class="group-card'+(i||query?'':' first')+'" data-act="'+(locked?'groups-locked:':'groups-open:')+esc(group.id)+'">'+companion(Math.round(lastStep*ms/most)*hourMs,'still')+
   '<span class="group-card-text"><b>'+esc(group.name)+'</b>'+(about?'<span class="group-line">'+esc(about)+'</span>':'')+
   '<small>'+(ms?'<strong>'+duration(ms)+'</strong> · ':'')+tr(group.memberCount)+' üye · '+(mine?'Üyesin':asked?'Başvuruldu':access==='open'?'Açık':groupAccess[access][0])+'</small></span>'+ic(locked?'lock':'next')+'</button>'
 }).join('')+'</div>'+(data.hasMore?'<div class="group-more">'+btn('groups-more','Daha fazla göster')+'</div>':'')
}
// The companion that stands for the user in every group. The server keeps the choice.
const ownMate=()=>groupStore('groupMate','moon')
const groupMateView=()=>'<div class="group-mates">'+Object.entries(companions).map(([kind,{name}])=>'<button type="button" data-act="groups-mate:'+kind+'"'+(kind===ownMate()?' class="chosen" aria-current="true"':'')+'>'+companion(ownDayMs(),'studying',{kind})+'<b>'+(kind===ownMate()?ic('check'):'')+name+'</b></button>').join('')+'</div>'
function openCompanion(kind){
 const now=stepOf(ownDayMs())
 groupSheet(companions[kind].name,'<p class="group-hint">Bugün çalıştığın her saatte büyür, sabah 06.00’da baştan başlar. Çalışmaya ara verdiğinde ikiye ayrılır, devam edince birleşir.</p><ol class="group-steps">'+Array.from({length:lastStep},(_,i)=>i+1).map(step=>'<li class="'+(step===now?'now':'')+'">'+companion(step*hourMs,'studying',{kind})+'<b>'+step+' saat</b></li>').join('')+'</ol>'+(kind===ownMate()?'':groupError+btn('groups-mate-pick:'+kind,'Yoldaşım yap','primary')))
}
// What is already known about a group before its page answers.
function groupBrief(groupId=groupState.id){
 const {home,discover}=groupState,last=groupStore('groupLast',null)
 return [...home?.groups||[],...home?.pending||[],...discover?.groups||[]].find(row=>row.id===groupId)||(last?.id===groupId?last:null)
}
function groupRoomView(){
 const {detail}=groupState,group=detail?.group||groupBrief(),visitor=isVisitor(),pending=detail?.requests.length||0
 const tools=!detail?'':visitor?icon('groups-report:group','flag','Grubu bildir'):(isStaff()?icon('groups-invite','adduser','Davet et'):'')+
  '<button type="button" class="icon" data-act="groups-settings" aria-label="'+(pending?'Ayarlar, '+pending+' başvuru bekliyor':'Ayarlar')+'" title="Ayarlar">'+ic('settings')+(pending?'<i class="group-badge">'+pending+'</i>':'')+'</button>'
 const notes=!detail?'':(detail.transfer?.mine?'<section class="group-offer"><p>Kurucu, grubu sana devretmek istiyor.</p>'+btn('groups-transfer-accept','Kabul et','primary')+'</section>':'')+groupNews(detail)
 const about=visitor&&group.description.trim()?'<button type="button" class="group-desc '+(groupState.descOpen?'open':'')+'" data-act="groups-desc" aria-expanded="'+groupState.descOpen+'">'+esc(group.description.trim())+'</button>':''
 return '<div class="group-room"><div class="group-top">'+icon('groups-back','back','Gruplara dön')+'<div class="group-name"><h1>'+esc(group?.name)+'</h1></div><div class="left">'+tools+'</div></div>'+
  '<div class="group-notes">'+notes+about+'</div>'+(detail?groupBar(detail):'')+(detail?groupCrew(detail):groupWait(6,'crew'))+
  '<div class="group-now"><div class="group-pulse" role="status">'+groupPulse()+'</div><div class="group-dock">'+(visitor?groupDoor(detail)+(active()?groupTimer():''):groupTimer())+'</div></div></div>'
}
const groupTimer=()=>(active()?'<div class="digits group-clock">'+digital(timerTotal())+'</div>':'')+'<div class="pair">'+btn('start',ic(db.timer.start?'pause':'play')+(db.timer.start?'Duraklat':active()?'Devam et':'Çalışmaya başla'),'primary')+(active()?btn('finish',ic('stop')+'Bitir'):'')+'</div>'
// Joining a shared round starts the own timer; the ring around the companions closes together.
const roundLeft=round=>round.left-(monoNow()-round.seen)
const inRound=(round,memberId)=>!!round&&round.members.includes(memberId)
const openRound=detail=>detail?.round&&roundLeft(detail.round)>0?detail.round:null
const roundRuns=round=>!!round&&!round.waiting
// A shared round waits until the one who opened it starts it; the others join meanwhile.
function groupBar(detail){
 const round=openRound(detail),me=detail.me.memberId,people='<div class="group-bar"><p class="group-people">'+groupPeople(detail.studyingCount,detail.group.memberCount)+'</p>'
 if(!round)return people+(me&&detail.total>1?btn('groups-round-new',ic('clock')+'Ortak tur','soft'):'')+'</div>'
 const inside=inRound(round,me),minutes=round.ms/60000,names=round.members.filter(id=>id!==me).map(id=>detail.members.find(row=>row.memberId===id&&!row.blocked)?.nickname).filter(Boolean)
 const who=[...(inside?['Sen']:[]),...names],list=who.slice(0,3).join(', ')+(who.length>3?' ve '+(who.length-3)+' kişi':'')
 return people+'<div class="group-round"><span class="grow"><b>'+minutes+' dakikalık ortak tur</b><small>'+esc(list)+'</small></span>'+(round.waiting?'':'<span class="group-round-left">'+roundClock(round)+'</span>')+
  (me?(inside?btn('groups-round:0','Ayrıl','text'):btn('groups-round:'+minutes,'Katıl','primary'))+(round.waiting&&round.by===me?btn('groups-round:'+minutes+':start','Başlat','primary'):''):'')+'</div></div>'
}
const roundClock=round=>{const s=Math.max(0,Math.ceil(roundLeft(round)/1000));return pad(Math.floor(s/60))+':'+pad(s%60)}
/* What just happened, with an answer to it, shows for a moment above the timer. */
const eventMs=11000
function groupEvent(text,act='',label=''){groupState.event={text,act,label,at:Date.now()}}
function groupPulse(){
 const {event}=groupState
 return event&&Date.now()-event.at<eventMs?'<span>'+esc(event.text)+'</span>'+(event.act&&canCheer()?btn(event.act,event.label,'text'):''):''
}
// A visitor sees the group like a member and finds the way in where the timer would be.
function groupDoor({group,me}){
 if(me.asked)return '<p class="group-hint">Başvurun yöneticilerin onayını bekliyor.</p>'+btn('groups-withdraw:'+group.id,'Başvuruyu geri çek')
 if(groupsFull())return '<p class="group-hint">Üç gruba üyesin. Katılmak için önce birinden ayrılman gerekir.</p>'
 return '<div class="pair">'+btn('groups-join',group.access==='approval'?'Katılmak için başvur':'Gruba katıl','primary')+'</div>'
}
function groupNews({announcements:list}){
 return list.length?'<button type="button" class="group-news" data-act="groups-news">'+ic('horn')+'<span class="grow"><p>'+esc(list[0].body)+'</p><small>'+groupAgo(list[0].created)+(list.length>1?' · '+list.length+' duyuru':'')+'</small></span></button>':''
}
// The ranking of the day: the longest time stands first, whoever studies climbs live.
const groupOrder=({members})=>[...members].sort((a,b)=>!!a.blocked-!!b.blocked||(a.blocked?0:memberMs(b)-memberMs(a))||a.memberId.localeCompare(b.memberId))
const orderKey=members=>members.map(member=>member.memberId).join()
// Up to three stand in one row, four in two pairs, then three and from eight on four.
const crewColumns=n=>n<4?n:n===4?2:n<8?3:4
const presenceLabel=member=>member.status==='studying'?'Çalışıyor':member.status==='break'?'Molada':'Şu an çalışmıyor'
function groupCrew(detail){
 const complete=detail.members.length>=detail.total
 groupState.order=''
 const members=groupOrder(detail),round=openRound(detail)
 groupState.order=orderKey(members)
 const invite=isStaff()&&detail.total===1,cells=members.length+(invite?1:0)
 return '<ol class="group-crew-list" style="--round:'+roundShare(round)+';--c:'+crewColumns(cells)+'" data-columns="'+crewColumns(cells)+'">'+members.map(member=>{
  const {memberId}=member
  if(member.blocked)return '<li><button type="button" class="group-member off" '+(member.blockedByMe?'data-act="groups-unblock:'+esc(memberId)+'"':'disabled')+'>'+companion()+'<b>Engellenen üye</b>'+(member.blockedByMe?'<small>Engeli kaldır</small>':'')+'</button></li>'
  const self=memberId===detail.me.memberId,said=groupState.says.get(memberId),say=said&&Date.now()-said.at<sayMs?said:null,risen=groupState.rises.get(memberId)
  const note=say?say.text:''
  return '<li><button type="button" class="group-member '+member.status+(self?' self':'')+'" data-act="groups-member:'+esc(memberId)+'" title="'+presenceLabel(member)+'"><span class="status-reader">'+presenceLabel(member)+'</span>'+companion(memberMs(member),member.status,{kind:member.companion,round:member.status==='studying'&&roundRuns(round)&&inRound(round,memberId),risen:risen&&Date.now()-risen<riseMs?risen:0})+
   '<b>'+(self?'Sen':esc(member.nickname))+'</b><span class="group-time" data-member="'+esc(memberId)+'">'+memberClock(member)+'</span>'+(note?'<small'+(say?' class="said"':'')+'>'+esc(note)+'</small>':'')+'</button></li>'
 }).join('')+(invite?'<li><button type="button" class="group-member group-seat" data-act="groups-invite"><span class="mate">'+ic('plus')+'</span><b>Davet et</b></button></li>':'')+'</ol>'+
  (complete||groupState.limit>=500?'':'<div class="group-more">'+btn('groups-members-more','Daha fazla göster')+'</div>')
}
const roundShare=round=>roundRuns(round)?(1-roundLeft(round)/round.ms).toFixed(4):0
function groupAgo(created){
 const hours=Math.floor((Date.now()/1000-created)/3600)
 return hours<1?'Az önce':hours<24?hours+' saat önce':hours<48?'Dün':fmt(day(new Date(created*1000)))
}

/* Short words between members: they show for a moment and nothing is stored. */
const sayMs=6000,riseMs=2600,cheerMs=60000,cheers=['Kolay gelsin','Biraz mola ver']
const canCheer=()=>Date.now()-(groupState.cheeredAt||0)>=cheerMs
function groupSay(memberId,text){groupState.says.set(memberId,{text,at:Date.now()});setTimeout(drawRoom,sayMs)}
// A light travels from one companion to the other and the word appears under it.
function showCheer({from,to,kind}){
 const sender=groupState.detail?.members.find(row=>row.memberId===from),text=cheers[kind]
 if(!text||page!=='gruplar'||groupState.view!=='detail')return
 const land=()=>{
  const me=groupState.detail?.me.memberId,name=from===me?'Sen':sender?.nickname||'Bir üye'
  groupSay(to,name+': '+text);groupState.rises.set(to,Date.now())
  if(to===me&&sender?.live)groupEvent(name+': '+text,'groups-cheer:'+from+':0','Karşılık ver')
  drawRoom()
 }
 const spot=memberId=>main.querySelector('[data-act="groups-member:'+memberId+'"] .mate')?.getBoundingClientRect?.(),a=spot(from),b=spot(to)
 if(!a||!b||typeof document.body.animate!=='function'||matchMedia('(prefers-reduced-motion:reduce)').matches)return land()
 const node=document.createElement('i'),at=box=>[box.left+box.width/2,box.top+box.height/2],[x,y]=at(a),[u,v]=at(b),bend=Math.min(y,v)-70
 node.className='group-comet';document.body.append(node)
 const steps=Array.from({length:13},(_,i)=>{const k=i/12,q=1-k;return {transform:'translate('+(q*q*x+2*q*k*(x+u)/2+k*k*u).toFixed(1)+'px,'+(q*q*y+2*q*k*bend+k*k*v).toFixed(1)+'px) scale('+(.6+.8*Math.sin(Math.PI*k)).toFixed(2)+')'}})
 node.animate(steps,{duration:900,easing:'ease-in-out'}).onfinish=()=>{node.remove();land()}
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
const groupShareNote=access=>'<p class="group-hint">'+(access==='private'?'Takma adını, çalışma saatlerini ve sürelerini gruptaki herkes görür.':access?'Takma adını, çalışma saatlerini ve sürelerini Hubble’daki herkes görebilir.':'Grubun içini gören herkes takma adını, çalışma saatlerini ve sürelerini de görür.')+'</p>'
// Three choices side by side; the line below explains the one that is chosen.
function accessPicker(selected='open'){
 return '<fieldset class="group-access"><legend>Kimler katılabilir?</legend>'+Object.entries(groupAccess).map(([value,[label,,key]])=>'<label><input type="radio" name="access" value="'+value+'" '+(value===selected?'checked':'')+'>'+ic(key)+'<b>'+label+'</b></label>').join('')+'<p class="group-hint">'+groupAccess[selected][1]+'</p></fieldset>'
}
// The card on top is the one others will see in Keşfet; it follows the typing.
const groupPreview=({name='',description='',access='open'}={})=>companion(lastStep*hourMs,'still')+'<span class="group-card-text"><b>'+(esc(name.trim())||'Grubunun adı')+'</b>'+(description.trim()?'<span class="group-line">'+esc(description.trim())+'</span>':'')+'<small>'+groupAccess[access][0]+'</small></span>'
function bindGroupPreview(){
 const form=dlg.querySelector('form')
 form.oninput=()=>{
  const fields=Object.fromEntries(new FormData(form))
  form.querySelector('.group-card').innerHTML=groupPreview(fields)
  form.querySelector('.group-access .group-hint').textContent=groupAccess[fields.access][1]
 }
}
function groupsCreateForm(group=null){
 return '<form><div class="group-ranks"><div class="group-card first">'+groupPreview(group||{})+'</div></div><label>Grup adı<input name="name" maxlength="40" required autocomplete="off" value="'+esc(group?.name)+'"></label><label>Açıklama (isteğe bağlı)<textarea name="description" rows="2" maxlength="8000">'+esc(group?.description)+'</textarea></label>'+
  accessPicker(group?.access)+(group?'':nicknameField()+groupShareNote())+groupError+'<button class="primary">'+(group?'Kaydet':'Grubu oluştur')+'</button></form>'
}
// The id is chosen here, so sending the form twice cannot create two groups.
function openGroupCreate(){
 const groupId=id()
 groupSheet('Yeni grup',groupsCreateForm())
 bindGroupPreview()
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
 groupSheet(group.name,(inside?'':'<div class="group-preview">'+groupTotal(sumDays(group))+'<small>'+tr(group.memberCount)+' üye · '+groupAccess[access][0]+'</small></div>'+(group.description?'<p class="group-about">'+esc(group.description)+'</p>':''))+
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
 groupSheet('Ayarlar',(group.description.trim()?'<p class="group-about">'+esc(group.description.trim())+'</p>':'')+(transfer?.offered?'<div class="group-offer"><p>Kuruculuk devri yanıt bekliyor.</p>'+btn('groups-transfer-cancel','İptal et')+'</div>':'')+groupError+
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
/* A member's page: the own statistics screen, filled with what the group may see. */
const newPerson=id=>({id,period:0,anchor:'',day:'',pages:new Map(),failed:''})
function openGroupMember(memberId){
 if(!groupState.detail?.members.some(row=>row.memberId===memberId&&!row.blocked))return
 history.pushState({...history.state,group:groupState.id,member:memberId},'')
 return showGroupMember(memberId)
}
function showGroupMember(memberId){
 groupState.person=memberId?newPerson(memberId):null
 glide(()=>{render();toTop()})
 return memberId?loadPerson():undefined
}
const personRange=({period,anchor})=>calendar(period,anchor||now())
async function loadPerson(again=false){
 const {person,id:groupId}=groupState
 if(!person)return
 const {from,end}=personRange(person)
 if(!again&&person.pages.has(from+end))return
 person.failed=''
 try{
  const page=await groupsApi({action:'memberProfile',groupId,memberId:person.id,from,to:end})
  if(again)person.pages.clear()
  person.pages.set(from+end,page)
 }
 catch(err){person.failed=groupFail(err,'İstatistikler açılamadı.')}
 if(groupState.person===person)drawRoom()
}
// The answer in the form of the own records. The running session is added on this device.
function personRecords(page,member){
 const data=new Map(page.days.map(({day,ms,subjects:lessons})=>[day,{total:ms,parts:new Map(Object.entries(lessons).filter(([key,part])=>part>0&&subjects[key]).map(([key,part])=>[+key,part]))}]))
 const sessions=page.sessions.flatMap(parts=>capture({parts:parts.map(([a,b])=>[a,b,0])}).map(({d,ms,spans})=>{
  const lessons=[...data.get(d)?.parts.keys()||[]]
  return {d,ms,spans,s:parts[0][2]??(lessons.length===1?lessons[0]:-1)}
 }))
 const live=liveToday(member),{d:today,s}={d:now(),s:member.live?.lesson}
 if(live>0){
  const bucket=data.get(today)||{total:0,parts:new Map()}
  data.set(today,{total:bucket.total+live,parts:subjects[s]?new Map(bucket.parts).set(s,(bucket.parts.get(s)||0)+live):bucket.parts})
  sessions.push({d:today,ms:live,s,live:true,note:member.status==='studying'?'Şu an çalışıyor':'Molada'})
 }
 return {data,sessions}
}
// When today began, when it ended and the longest stretch without a break.
function personFacts(page,member){
 const today=page.sessions.flat().filter(([a])=>day(new Date(a-dayStartMs))===now())
 if(!today.length)return ''
 const at=ms=>new Date(ms).toLocaleTimeString('tr-TR',{hour:'2-digit',minute:'2-digit'})
 return '<dl class="group-facts">'+[['Başlangıç',at(Math.min(...today.map(([a])=>a)))],['Bitiş',member.status==='studying'?'Çalışıyor':member.status==='break'?'Molada':at(Math.max(...today.map(([,b])=>b)))],['En uzun',duration(Math.max(...today.map(([a,b])=>b-a)))]].map(([name,value])=>'<div><dt>'+name+'</dt><dd>'+value+'</dd></div>').join('')+'</dl>'
}
function groupPersonView(){
 const {detail,person}=groupState,member=detail?.members.find(row=>row.memberId===person.id&&!row.blocked)
 const top=(name,tools='')=>'<div class="group-top">'+icon('groups-back','back','Gruba dön')+'<div class="group-name"><h1>'+esc(name)+'</h1></div><div class="left">'+tools+'</div></div>'
 if(!detail)return '<div class="group-room">'+top(groupBrief()?.name||'')+groupWait(3,'rows')+'</div>'
 if(!member)return '<div class="group-room">'+top('')+groupNotice('Bu üyeyi göremiyorsun')+'</div>'
 const {me}=detail,self=person.id===me.memberId,{from,end}=personRange(person),page=person.pages.get(from+end)
 const cheer=!self&&me.memberId&&member.live?'<div class="group-cheers">'+cheers.map((text,i)=>'<button type="button" class="soft" data-act="groups-cheer:'+person.id+':'+i+'"'+(canCheer()?'':' disabled')+'>'+text+'</button>').join('')+(canCheer()?'':'<small>Dakikada bir gönderebilirsin.</small>')+'</div>':''
 // The facts stay while another week is looked at.
 if(page&&from<=now()&&end>=now())person.facts=page
 return '<div class="group-room group-person">'+top(member.nickname,self?'':icon('groups-person-menu:'+person.id,'dots','Seçenekler'))+
  '<section class="group-hero '+member.status+'">'+companion(memberMs(member),member.status,{kind:member.companion})+'<div><b class="group-today">'+memberClock(member)+'</b><small>Bugün · '+presenceLabel(member)+'</small></div>'+(person.facts?personFacts(person.facts,member):'')+'</section>'+cheer+
  (page?studyStats({...personRecords(page,member),period:person.period,anchor:person.anchor,selected:person.day,act:'groups-',own:false,none:'Çalışma saatleri son 35 gün için tutulur.'})
   :person.failed?groupNotice(person.failed):groupWait(4,'rows'))+'</div>'
}
// Whoever was removed or blocked has no page any more.
const personGone=()=>{if(history.state?.member)history.back();return refreshGroups()}
function openPersonMenu(memberId){
 const {me,members}=groupState.detail,member=members.find(row=>row.memberId===memberId)
 if(!member)return
 groupSheet(member.nickname,(member.role==='member'?'':'<p class="group-hint">'+roleName(member.role)+'</p>')+
  (me.role==='founder'&&member.role!=='founder'?settingsRow('groups-role:'+memberId+':'+(member.role==='admin'?'member':'admin'),'medal',member.role==='admin'?'Yöneticilikten al':'Yönetici yap')+settingsRow('groups-transfer:'+memberId,'crown','Kuruculuğu devret'):'')+
  (isStaff()&&(me.role==='founder'||member.role==='member')?settingsRow('groups-kick:'+memberId,'door','Gruptan çıkar','','red'):'')+
  settingsRow('groups-report:member:'+memberId,'flag','Bildir')+(me.memberId?settingsRow('groups-block:'+memberId,'ban','Engelle'):'')+groupError)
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
 rememberGroups(groupState.home.groups.length);setGroupStore('groupMate',groupState.home.companion)
 if(waitingCredits())groupsPresenceChanged()
}
function acceptDetail(detail){
 const seen=monoNow()
 for(const member of detail.members)if(member.live)member.live.seen=seen
 groupState.detail=Object.assign(detail,{day:now(),at:Date.now()})
 if(detail.round)detail.round.seen=seen
 // The group that was looked at last is the one the next session opens. Somebody
 // else's group counts only as long as there is no own one.
 const visitor=!detail.me.memberId
 if(!visitor||(groupState.home?!groupState.home.groups.length:outsideGroups()))setGroupStore('groupLast',{id:detail.group.id,name:detail.group.name,memberCount:detail.group.memberCount,...(visitor?{visitor}:{})})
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
   const detail=await groupsApi({action:'get',groupId:groupState.id,limit:groupState.limit})
   if(seq!==groupState.seq)return
   acceptDetail(detail)
   if(groupState.person&&!groupState.person.pages.size)loadPerson()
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
const roomOf=groupId=>({view:'detail',id:groupId,person:null,detail:null,limit:50,error:'',descOpen:false})
const toTop=()=>{main.scrollTop=0;window.scrollTo(0,0)}
function showGroup(groupId){
 Object.assign(groupState,roomOf(groupId))
 glide(()=>{render();toTop()})
 return refreshGroups()
}
function showGroupList(view){
 const leaving=groupState.view==='detail'
 Object.assign(groupState,{view,list:view,person:null,detail:null,error:''})
 if(leaving)glide(()=>{render();toTop()});else render()
 if(view==='mate')return
 if(!groupState.home||(view==='home'?Date.now()-groupState.homeAt>30000:!groupState.discover))return refreshGroups()
}
/* A session started in Bugün opens the group, so nobody studies alone. The timer
   event already goes to the server; its answer carries the room and saves a request. */
function openGroupForSession(){
 if(page!=='bugun'||!navigator.onLine)return false
 const last=groupStore('groupLast',null),own=groupState.home?.groups
 if(own?!own.length:outsideGroups()){
  // Without an own group the one that was looked at last opens, as a visitor.
  if(!last?.visitor)return false
  enterSessionRoom(last.id);return true
 }
 const groupId=own?own.some(row=>row.id===last?.id)?last.id:own[0].id:last?.visitor?'':last?.id||''
 // A device that does not know the group yet learns it from the answer.
 groupState.opening=groupId||'any'
 if(groupId)enterSessionRoom(groupId)
 else if(groupStore('groupMember',null)?.n){history.pushState({session:true},'','#gruplar');Object.assign(groupState,{view:'home',list:'home',detail:null,error:''})}
 else return false
 return true
}
function enterSessionRoom(groupId){
 history[page==='gruplar'?'replaceState':'pushState']({group:groupId,session:true},'','#gruplar')
 Object.assign(groupState,roomOf(groupId),{list:'home',offline:false})
}
function sessionRoomArrived(room){
 const asked=groupState.opening
 groupState.opening=''
 if(asked==='any'){
  const waiting=page==='gruplar'&&groupState.view==='home'
  if(!room||page!=='bugun'&&!waiting||dlg.open||!db.timer.start)return waiting?refreshGroups():undefined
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
 if(page!=='gruplar'){if(state?.group&&(state.group!==groupState.id||!state.member!==!groupState.person))Object.assign(groupState,roomOf(state.group),state.member?{person:newPerson(state.member)}:{});return}
 dlg.close()
 // Between a room and one of its members nothing is read again.
 if(state?.group&&state.group===groupState.id&&groupState.view==='detail'&&groupState.detail)showGroupMember(state.member)
 else if(state?.group)showGroup(state.group)
 else if(groupState.view==='detail')showGroupList(groupState.list)
})
if(history.state?.group)Object.assign(groupState,{view:'detail',id:history.state.group},history.state.member?{person:newPerson(history.state.member)}:{})
// Signing out leaves nothing of the account on the screen, connected or in the history.
function resetGroups(){
 stopGroupRoom()
 Object.assign(groupState,emptyGroups());groupState.seq++
 if(history.state?.group)history.replaceState(null,'')
}
function bindGroupForms(){
 paintSky()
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
function clearGroupStore(){try{for(const name of ['groupName','groupMember','groupCredits','groupLast','groupMate'])localStorage.removeItem(groupKey(name))}catch{}}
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
 // Hours before six belong to the night after that day.
 const start=new Date(session.d+'T00:00').getTime(),night=a=>start+(a<dayStartMs?86400000:0)
 queueGroupCredit('sil:'+session.id,session.spans.map(([a,b])=>[night(a)+a,night(a)+b]),session.exam?19:session.s,true)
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
  const elapsed=status==='idle'?credit&&!credit.remove?sum(credit.parts.map(([a,b])=>b-a)):0:timerTotal(),lesson=status==='idle'?null:clockExam()?19:db.timer.s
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
  const [nickname,role,day,week,month,companion]=who
  detail.members.push(member={memberId,nickname,role,companion,status:'idle',totals:[day,week,month],live:null,rank:0})
 }
 if(member&&!member.blocked){
  // The own finish shows at once; the room then sends the exact totals.
  if(own&&status==='idle'&&member.live)totals=member.totals.map((ms,i)=>ms+(i?elapsed:Math.min(elapsed,sinceDayStart())))
  if(totals&&!own&&groupState.person?.id===memberId)loadPerson(true)
  if(totals){detail.group.days[6]=Math.max(0,detail.group.days[6]+totals[1]-member.totals[1]);member.totals=totals}
  member.live=status==='idle'?null:{elapsed,lesson,seen:monoNow()}
  detail.studyingCount+=(status==='studying')-(member.status==='studying')
  if(!own&&status==='studying'&&member.status==='idle'&&memberId!==detail.me.memberId)groupEvent(member.nickname+' çalışmaya başladı',...(detail.me.memberId?['groups-cheer:'+memberId+':0','Kolay gelsin de']:[]))
  member.status=status
 }
 drawRoom()
}
function applyRound({round}){
 const {detail}=groupState
 if(!detail)return
 const waited=openRound(detail)?.waiting
 detail.round=round&&{...round,seen:monoNow()}
 // Whoever joined agreed to this start; the others only see it.
 if(waited&&roundRuns(round)&&inRound(round,detail.me.memberId)){groupEvent('Ortak tur başladı');if(!db.timer.start)act('start')}
 drawRoom()
}
// Hours that are completed and rounds that end are noticed here, without a request.
function watchRoom(detail){
 const me=detail.me.memberId
 for(const member of detail.members){
  if(member.blocked)continue
  const level=stepOf(memberMs(member)),before=member.level
  member.level=level
  if(before===undefined||level<=before||member.status!=='studying')continue
  groupState.rises.set(member.memberId,Date.now())
  if(member.memberId===me)groupEvent('Bugünkü '+level+'. saatini doldurdun.')
  else groupEvent(member.nickname+' bugünkü '+level+'. saatini doldurdu',...(me?['groups-cheer:'+member.memberId+':0','Kolay gelsin de']:[]))
  drawRoom()
 }
 const {round}=detail
 if(round&&roundLeft(round)<=0){
  detail.round=null
  const stayed=detail.members.filter(member=>member.status==='studying'&&inRound(round,member.memberId))
  if(roundRuns(round))for(const {memberId} of stayed)groupState.rises.set(memberId,Date.now())
  if(roundRuns(round)&&stayed.length)groupEvent(round.ms/60000+' dakikalık turu '+(stayed.length>1?stayed.length+' kişi birlikte tamamladınız.':stayed[0].memberId===me?'tamamladın.':stayed[0].nickname+' tamamladı.'))
  drawRoom()
 }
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
   else if(message.type==='cheer')showCheer(message)
   else if(message.type==='round')applyRound(message)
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
 const person=groupState.person&&members.find(row=>row.memberId===groupState.person.id),today=person?.status==='studying'&&main.querySelector('.group-today')
 if(today)today.textContent=memberClock(person)
 const clock=db.timer.start&&main.querySelector('.group-clock')
 if(clock)clock.textContent=digital(timerTotal())
 watchRoom(detail)
 const round=openRound(detail)
 if(roundRuns(round)){main.querySelector('.group-crew-list')?.style?.setProperty('--round',roundShare(round));const left=main.querySelector('.group-round-left');if(left)left.textContent=roundClock(round)}
 // The line is replaced only when it changed and nobody is touching the screen.
 const pulse=main.querySelector('.group-pulse'),line=groupPulse()
 if(pulse&&groupState.pulse!==line&&Date.now()-groupLive.pressedAt>800){groupState.pulse=line;pulse.innerHTML=line}
 // Someone just overtook another member.
 if(!person&&groupState.order&&orderKey(groupOrder(detail))!==groupState.order)drawRoom()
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
// The own tap shows at once; the room confirms it to everybody.
async function joinRound(minutes,start=false){
 const groupId=groupState.id
 if(groupState.roundBusy)return
 groupState.roundBusy=true
 try{
  const {round}=await groupsApi({action:'round',groupId,minutes,start})
  if(groupState.detail&&groupState.id===groupId)groupState.detail.round=round&&{...round,seen:monoNow()}
  groupState.event=null
  if(dlg.open)dlg.close()
  if(minutes&&roundRuns(round)&&!db.timer.start)act('start')
  if(page==='gruplar')render()
 }catch(err){showGroupError(err,'Ortak tura ulaşılamadı. Yeniden dene.')}
 finally{groupState.roundBusy=false}
}
// The buttons rest for a minute after a greeting; the room keeps the same rule.
async function sendCheer(memberId,kind){
 if(!canCheer())return
 const before=groupState.cheeredAt
 groupState.cheeredAt=Date.now();groupState.event=null;drawRoom()
 try{
  await groupsApi({action:'cheer',groupId:groupState.id,memberId,kind})
  if(groupState.person)toast(cheers[kind]+' gönderildi')
  setTimeout(drawRoom,cheerMs)
 }catch(err){
  if(err.status!==429)groupState.cheeredAt=before
  drawRoom();showGroupError(err,err.status===429?'Dakikada bir gönderebilirsin.':'Gönderilemedi. Yeniden dene.')
 }
}
function openGroupRound(){
 groupSheet('Ortak tur','<p class="group-hint">Süreyi seç, arkadaşların katılsın, hazır olunca başlat.</p><div class="group-lengths">'+[25,50,75].map(n=>btn('groups-round:'+n,'<b>'+n+'</b> dakika')).join('')+'</div>'+groupError)
}
async function groupsAct(a,k,j){
 const detail=groupState.detail,name=detail?.members.find(row=>row.memberId===k)?.nickname||'Bu üye'
 switch(a){
  case'groups-reload':return refreshGroups()
  case'groups-view':return showGroupList(k)
  case'groups-back':
   // The step before a room that a session opened is Bugün, not the list.
   if(history.state?.session&&!history.state.member)history.replaceState(null,'')
   return history.state?.group?history.back():showGroupList(groupState.list)
  case'groups-open':return openGroup(k)
  case'groups-create':return openGroupCreate()
  case'groups-code':return openInviteCode()
  case'groups-withdraw':return groupAction({action:'withdraw',groupId:k},()=>{groupState.home=null;return refreshGroups()},'Başvuru geri çekilemedi.')
  case'groups-join':return openGroupJoin(detail.group)
  case'groups-locked':{const group=groupState.discover?.groups.find(row=>row.id===k);return group&&openGroupJoin(group)}
  case'groups-cheer':return sendCheer(k,+j)
  case'groups-round':return joinRound(+k,j==='start')
  case'groups-round-new':return openGroupRound()
  case'groups-mate':return openCompanion(k)
  case'groups-mate-pick':return groupAction({action:'companion',kind:k},open=>{
   setGroupStore('groupMate',k);groupState.homeAt=0
   if(open())dlg.close()
   toast('Yoldaşın artık '+companions[k].name);render()
  },'Yoldaşın değiştirilemedi.')
  case'groups-more':return refreshGroups(true)
  case'groups-search-clear':groupState.query='';groupState.discover=null;render();return refreshGroups()
  case'groups-members-more':groupState.limit+=50;return refreshGroups()
  case'groups-desc':groupState.descOpen=!groupState.descOpen;return render()
  case'groups-member':return openGroupMember(k)
  case'groups-person-menu':return openPersonMenu(k)
  case'groups-day':groupState.person.day=k==='clear'||k===groupState.person.day?'':k;render();if(groupState.person.day)$('#detail')?.scrollIntoView({block:'nearest'});return
  case'groups-period':Object.assign(groupState.person,{period:+k,anchor:'',day:''});render();return loadPerson()
  case'groups-shift':{const {person}=groupState;Object.assign(person,{day:'',anchor:k==='reset'?'':periodStart(person.period,person.anchor||now(),+k)});render();return loadPerson()}
  case'groups-settings':return openGroupSettings()
  case'groups-requests':return openGroupRequests()
  case'groups-invite':return openInvite(k?'groups-settings':'')
  case'groups-news':return openGroupNews(k?'groups-settings':'')
  case'groups-news-edit':return openGroupNews('',detail.announcements.find(row=>row.id===k))
  case'groups-report':return openGroupReport(k,j)
  case'groups-info':
   groupSheet('Grup bilgileri',groupsCreateForm(detail.group),'groups-settings')
   bindGroupPreview()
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
    if(a==='groups-invite-share'&&navigator.share)return await navigator.share({title:'Hubble · '+detail.group.name,text:detail.group.name+' grubuna katıl',url:link})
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
  case'groups-kick':return groupConfirm('Gruptan çıkar',name+' gruptan çıkarılsın mı? Yeniden katılmak isterse onayınız gerekir.','Çıkar',async()=>{await groupsApi({action:'kick',groupId:groupState.id,memberId:k});await personGone()},'Üye çıkarılamadı.')
  case'groups-block':return groupConfirm('Engelle',name+' ile birbirinizin süresini ve bilgilerini görmezsiniz.','Engelle',async()=>{await groupsApi({action:'block',groupId:groupState.id,memberId:k});await personGone()},'Üye engellenemedi.')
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
