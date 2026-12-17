'use strict'
function dailyData(){
 const map=new Map()
 function insert(d,s,ms){
  if(!ms)return
  if(!map.has(d))map.set(d,{total:0,parts:new Map()})
  const bucket=map.get(d)
  bucket.total+=ms
  bucket.parts.set(s,(bucket.parts.get(s)||0)+ms)
 }
 for(const r of db.sessions)for(const piece of r.sources||[r])insert(r.d,piece.s,piece.ms)
 for(const [d,ms] of Object.entries(split()))insert(d,db.timer.s,ms)
 return map
}
const ordered=m=>Array.from(m||[]).sort(([a,x],[b,y])=>y-x||a-b)
const monday=d=>add(d,-((date(d).getDay()+6)%7))
function rememberGoal(previous){
 if(previous===db.goal)return
 if(!db.goalLog?.length)db.goalLog=[{d:'2020-01-01',goal:previous}]
 db.goalLog=db.goalLog.filter(g=>g.d<now())
 db.goalLog.push({d:now(),goal:db.goal})
}
const streakThreshold=60*60000
function series(data,today=now()){
 const week=monday(today),states={}
 let count=0,used=0
 const first=[...data.keys()].filter(d=>d<=today&&d>='2020-01-01').sort()[0]
 for(let d=first&&first<week?first:week;d<=today;d=add(d,1)){
  if(date(d).getDay()===1)used=0
  const worked=data.get(d)?.total||0
  let status='idle'
  if(worked>=streakThreshold){count++;status='pass'}
  else if(d<today&&count){
   if(used<2){used++;status='rest'}
   else{status='lost';count=0}
  }
  if(d>=week)states[d]=status
 }
 return {count,used,states,week}
}
function streakView(state,n){
 const {count,used,states,week}=state
 const left=2-used,pass=states[now()]==='pass',need=Math.ceil((streakThreshold-n)/60000)
 const hint=pass?'Bugün 60 dakikayı tamamladın.':(count?'Serini sürdürmek':'Seri başlatmak')+' için '+need+' dakika'+(n?' daha':'')+' çalış.'
 return `<div class="week-head row"><b>${ic('fire')} ${count} günlük seri</b><span>${left} / 2 mola hakkı</span></div>
 <div class="week">${['Pzt','Sal','Çar','Per','Cum','Cmt','Paz'].map((l,i)=>{
  const d=add(week,i),st=states[d]||'later',t=({pass:'Tamamlandı',rest:'Mola',lost:'Seri kesildi',idle:d===now()?'Bugün':'Çalışılmadı',later:'Yaklaşan gün'})[st]
  return `<div class="${st} ${d===now()?'today':''}" aria-label="${fmt(d)} · ${t}" title="${fmt(d)} · ${t}"><small>${l}</small><i>${st==='pass'?ic('check'):st==='rest'?ic('moon'):st==='lost'?ic('close'):date(d).getDate()}</i></div>`
 }).join('')}</div>
 <p class="sub">${hint}</p><details class="rule"><summary>Seri nasıl işler?</summary><p class="sub">Günde toplam 60 dakika çalıştığında serin bir gün uzar. Günlük hedefin bu süreyi değiştirmez. Serin başladıktan sonra 60 dakikanın altında kaldığın ilk iki gün otomatik olarak mola sayılır. Mola günlerinde serin korunur ama uzamaz. Aynı haftadaki üçüncü eksik günde seri sıfırlanır. Mola hakların her pazartesi yenilenir.</p></details>`
}
function setHTML(el,value){if(el._last!==value){el.innerHTML=value;el._last=value}}
function tick(){
 if(lastDay!==now()){lastDay=now();render();return}
 if(page!=='bugun')return
 const data=dailyData(),today=data.get(now()),n=today?.total||0,goal=db.goal*60000
 const st=series(data)
 $('#timer').textContent=digital(sum(Object.values(split())))
 $('#studied').textContent=duration(n)
 $('#streak').textContent=st.count+' günlük seri'
 const ruleOpen=$('#weekly .rule')?.open
 setHTML($('#weekly'),streakView(st,n))
 if(ruleOpen)$('#weekly .rule').open=true
 setHTML($('#coach'),motivation(n,goal))
 updateSky(n)
 if(!goal)return
 const percent=Math.min(100,Math.floor(100*n/goal)),parts=ordered(today?.parts)
 $('#remain').textContent=n>=goal?'Hedef tamamlandı':duration(Math.ceil((goal-n)/60000)*60000)
 $('#pct').textContent='%'+percent
 let offset=0
 const arcs=parts.map(([s,ms])=>{
  const width=100*ms/Math.max(n,goal)
  const circle=`<circle cx="60" cy="60" r="52" pathLength="100" stroke="${colors[s]}" stroke-width="10" stroke-dasharray="${width} 100" stroke-dashoffset="${-offset}" fill="none"/>`
  offset+=width
  return circle
 }).join('')
 setHTML($('#arcs'),arcs)
 setHTML($('#ring-list'),parts.map(([s,ms])=>`<div class="row"><span>${dot(s)}${subjects[s]}</span><b>${duration(ms)}</b></div>`).join(''))
}
let selectedDay='',anchor=''
function periodStart(p,d,offset=0){
 if(!p)return add(monday(d),offset*7)
 const t=date(d);t.setDate(1);t.setMonth(t.getMonth()+offset)
 return day(t)
}
function calendar(p,d){
 const from=periodStart(p,d),next=periodStart(p,d,1),end=add(next,-1)
 const count=p?date(end).getDate():7
 const label=p?fmt(from,{month:'long',year:'numeric'}):fmt(from,date(from).getMonth()===date(end).getMonth()?{day:'numeric'}:{day:'numeric',month:'short'})+' – '+fmt(end,{day:'numeric',month:'long',year:'numeric'})
 return {from,end,next,count,label,dates:Array.from({length:count},(_,i)=>add(from,i))}
}
function wall(ms,seconds){
 return pad(Math.floor(ms/3600000))+':'+pad(Math.floor(ms/60000)%60)+(seconds?':'+pad(Math.floor(ms/1000)%60):'')
}
function timeline(rows){
 const items=rows.flatMap(r=>r.spans?.length?r.spans.map(([a,b],i)=>({r,a,b,i})):[{r}])
 items.sort((x,y)=>y.r.d.localeCompare(x.r.d)||(x.a??Infinity)-(y.a??Infinity))
 return items.map(({r,a,b,i})=>{
  const short=b-a<60000,many=r.spans?.length>1
  const label=a==null?'Saat kaydı yok':wall(a,short)+' – '+wall(b,short)
  const source=r.sources?'':sourceLabel(r)
  const courses=[...new Set((r.sources||[r]).map(x=>x.s))]
  const detail=r.sources&&!i?r.sources.map(x=>`<div class="time-book"><small>${dot(x.s)}${esc(x.src)}${r.sources.length>1?' · '+digital(x.ms):''}</small>${x.worked.map(w=>'<small>'+esc(w)+'</small>').join('')}</div>`).join(''):''
  return `<div class="session-row" style="--c:${colors[r.s]}"><div class="grow"><small>${selectedDay?'':fmt(r.d)+' · '}${label}${many?' · '+(i+1)+'. aralık':''}</small>
  <b>${r.live?'Açık oturum':courses.map(s=>subjects[s]).join(' · ')}</b>${detail}${source?'<small>'+esc(source)+'</small>':''}${i?'':(r.worked||[]).map(label=>'<small>'+esc(label)+'</small>').join('')}</div>
  <span>${digital(many?b-a:r.ms)}</span>${r.live||i?'':icon('del:session:'+r.id,'close',many?'Oturumu tüm aralıklarıyla sil':'Oturumu sil')}</div>`
 }).join('')||empty('Çalışma kaydı yok.')
}
function stats(){
 const {from,end,next,count,dates,label}=calendar(period,anchor||now()),data=dailyData()

 const totalBySubject=new Map()
 const groups=dates.map(d=>{
  const bucket=data.get(d)
  const parts=ordered(bucket?.parts)
  for(const [s,n] of parts)totalBySubject.set(s,(totalBySubject.get(s)||0)+n)
  return {d,n:bucket?.total||0,parts}
 })
 const high=Math.max(1,...groups.map(x=>x.n)),by=ordered(totalBySubject),n=sum(by.map(x=>x[1]))
 const chosen=groups.find(g=>g.d===selectedDay)
 const rows=[...db.sessions,...capture().map(r=>({...r,s:db.timer.s,live:true}))].filter(r=>r.d>=from&&r.d<=end&&(!chosen||r.d===chosen.d)).sort((a,b)=>b.d.localeCompare(a.d))
 const bars=groups.map(({d,n,parts},i)=>{
  const short=!period?fmt(d,{weekday:'short'})+'<small>'+date(d).getDate()+'</small>':i===0||i===count-1||((i+1)%5===0&&i<count-3)?i+1:''
  const label=fmt(d)+' · '+duration(n)+parts.map(([s,t])=>' · '+subjects[s]+' '+duration(t)).join('')
  return `<button ${d>now()?'disabled':''} class="bar-day ${d===now()?'current':''} ${chosen?.d===d?'selected':''}" data-act="day:${d}" aria-pressed="${chosen?.d===d}" aria-label="${esc(label)}" title="${esc(label)}">
   <div class="bar-space"><span class="bar-total">${!period&&n?duration(n):''}</span>
   <div class="segments" style="height:${100*n/high}%">${parts.map(([s,t])=>`<i style="background:${colors[s]};flex:${t/n} 1 0"></i>`).join('')}</div></div>
   <span class="day-label">${short}</span></button>`
 }).join('')
 const named=chosen?.parts||by,denom=chosen?.n??n,daysPassed=Math.max(1,dates.filter(d=>d<=now()).length)
 const log=`<section class="card">${title(chosen?'Çalışma saatleri':'Oturumlar')}${timeline(rows)}</section>`
 const distribution=`<section class="card">${title(chosen?'Günün ders dağılımı':'Ders dağılımı')}${named.map(([s,x])=>`<div class="mt"><div class="row"><span>${dot(s)}${subjects[s]}</span><b>${duration(x)}</b></div><div class="bar"><div style="--c:${colors[s]};width:${x/denom*100}%"></div></div></div>`).join('')||empty('Çalışma kaydı yok.')}</section>`
 return heading('İstatistikler','Çalışma süren ve oturumların',plus('manual','Süre ekle'))+
 `<section class="card"><div class="row auto">${tabs('period',['Haftalık','Aylık'],period)}<b>Toplam · ${duration(n)}</b></div>
 <div class="calendar-nav"><button data-act="shift:-1" class="soft" aria-label="Önceki ${period?'ay':'hafta'}">‹</button>
 <b>${label}</b><button data-act="shift:1" class="soft" aria-label="Sonraki ${period?'ay':'hafta'}" ${next>now()?'disabled':''}>›</button></div>
 <div class="study-plot ${period?'month':'workweek'}">${bars}</div>
 <div class="row auto"><small>Günlük ortalama · ${duration(n/daysPassed)}</small>${next<=now()?btn('shift:reset',period?'Bu aya dön':'Bu haftaya dön','text'):'<small>Çalışma saatleri için bir gün seç.</small>'}</div></section>
 ${chosen?`<div class="row mt" id="detail"><b>${fmt(chosen.d,{day:'numeric',month:'long',weekday:'long'})} · ${duration(chosen.n)}</b>${icon('day:clear','close','Gün filtresini kaldır')}</div>`:''}
 <div class="two mt stats-panels">${chosen?log+distribution:distribution+log}</div>`
}
function motivation(ms,goal,today=now()){
 const step=goal?Math.min(10,Math.floor(ms*10/goal)):ms?1:0
 const questions=[
  ['Bugün hangi sorunun sırrını çözmek istersin?', 'Bugün ilk sayfayı hangi dersten açıyorsun?'],
  ['İlk adımı attın. Şimdi hangi konuyu merak ediyorsun?', 'İlk adım tamam. Sırada hangi test var?'],
  ['Bugün öğrendiğin neyi bir arkadaşına anlatabilirsin?', 'Az önce çözdüğün sorunun daha kısa bir yolu var mı?'],
  ['Dün gözünde büyüyen hangi soru bugün daha kolay?', 'Bugünkü denemede karşına çıksa hangi soru seni sevindirir?'],
  ['Yarı yola az kaldı. Sıradaki küçük hedefin ne?', 'Bir yanlışını şimdi düzeltmek istesen hangisini seçerdin?'],
  ['Yolu yarıladın. Kısa bir molaya ne dersin?', 'Hedefin yarısı tamam. En çok hangi konuda ilerledin?'],
  ['Bugün hangi soruda “Şimdi anladım!” dedin?', 'Yarıyı geçtin. Hangi ders sana iyi gelir?'],
  ['Bugün hangi konuda kendine daha çok güveniyorsun?', 'Defterini kapatsan hangi çözümü baştan anlatabilirsin?'],
  ['Son beşte bir kaldı. Bugünü nasıl bitirmek istersin?', 'Bugünkü emeğinin karşılığını en çok nerede hissettin?'],
  ['Son yüzde on! Hangi soruyla noktayı koyacaksın?', 'Hedefe çok yakınsın. Son bir tekrara ne dersin?'],
  ['Hedef tamam! Bugün en çok neyle gurur duyuyorsun?', 'Bugün sözünü tuttun. Kendine nasıl bir mola vereceksin?']
 ]
 return esc(questions[step][Math.round(+date(today)/86400000)%2])
}
