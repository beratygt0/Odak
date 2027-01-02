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
 for(const r of db.sessions)for(const piece of r.sources||r.subjects||[r])insert(r.d,piece.s,piece.ms)
 for(const row of capture())for(const piece of row.subjects)insert(row.d,piece.s,piece.ms)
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
 <p class="sub">${hint}</p>
 <div class="streak-help"><p><b>60 dakika</b> çalıştığın her gün serine eklenir. Günlük hedefin bu kuralı değiştirmez.</p>
 <p>Serin başladıktan sonra haftada <b>2 gün mola</b> verebilirsin. Mola günlerinde serin korunur. Üçüncü eksik günde sıfırlanır.</p>
 <p>Mola hakların pazartesi yenilenir. Bir gün 06.00’da başlar, ertesi sabah 05.59’da biter.</p></div>`
}
function showStreak(){
 const data=dailyData()
 dlg.innerHTML=title('Seri nasıl işler?',icon('close','close','Kapat'))+streakView(series(data),data.get(now())?.total||0)
 dlg.showModal()
}
function setHTML(el,value){if(el._last!==value){el.innerHTML=value;el._last=value}}
function tick(){
 if(lastDay!==now()){lastDay=now();render();return}
 clockTick()
 if(page!=='bugun')return
 const data=dailyData(),today=data.get(now()),n=today?.total||0,goal=db.goal*60000
 const st=series(data)
 $('#timer').textContent=digital(sum(Object.values(split())))
 $('#studied').textContent=duration(n)
 $('#streak').textContent=st.count+' günlük seri'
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
// A member's records come without the parts that only the owner may change.
function timeline(rows,{chosen=false,own=true,none='Çalışma kaydı yok.'}={}){
 const items=rows.flatMap(r=>r.spans?.length?r.spans.map(([a,b],i)=>({r,a,b,i})):[{r}])
 items.sort((x,y)=>y.r.d.localeCompare(x.r.d)||(x.a??Infinity)-(y.a??Infinity))
 return items.map(({r,a,b,i})=>{
  const short=b-a<60000,many=r.spans?.length>1
  const label=a==null?r.note||'Saat kaydı yok':wall(a,short)+' – '+wall(b,short)
  const source=r.sources?'':sourceLabel(r)
  const courses=[...new Set((r.sources||r.subjects||[r]).map(x=>x.s))]
  const detail=r.exam?'':r.sources&&!i?r.sources.map(x=>`<div class="time-book"><small>${dot(x.s)}${esc(x.src)}${r.sources.length>1?' · '+digital(x.ms):''}</small>${x.worked.map(w=>'<small>'+esc(w)+'</small>').join('')}</div>`).join(''):r.subjects&&!i?r.subjects.map(x=>`<small>${dot(x.s)}${subjects[x.s]} · ${digital(x.ms)}</small>`).join(''):''
  return `<div class="session-row" style="--c:${colors[r.s]||'var(--lav)'}"><div class="grow"><small>${chosen?'':fmt(r.d)+' · '}${label}${many?' · '+(i+1)+'. aralık':''}</small>
  <b>${r.exam?esc(r.exam):r.live?'Açık oturum':courses.map(s=>subjects[s]||'Çalışma').join(' · ')}</b>${detail}${source?'<small>'+esc(source)+'</small>':''}${i?'':(r.worked||[]).map(label=>'<small>'+esc(label)+'</small>').join('')}</div>
  <span>${digital(many?b-a:r.ms)}</span>${!own||r.live||i?'':icon('del:session:'+r.id,'close',many?'Oturumu tüm aralıklarıyla sil':'Oturumu sil')}</div>`
 }).join('')||empty(none)
}
function stats(){
 const exam=clockExam()
 return heading('İstatistikler','',plus('manual','Süre ekle'))+
  studyStats({data:dailyData(),sessions:[...db.sessions,...capture().map(r=>({...r,s:db.timer.s,live:true,...(exam?{exam:examLabel(clockShape(exam))}:{})}))],period,anchor,selected:selectedDay})
}
// The own week or month beside the one before it. An unfinished period is held against as many days.
function comparison(data,{from,dates},period,total){
 const days=dates.filter(d=>d<=now()).length,start=periodStart(period,from,-1),whole=days===dates.length
 const before=sum(calendar(period,start).dates.slice(0,whole?undefined:days).map(d=>data.get(d)?.total||0))
 const diff=Math.round((total-before)/60000)*60000
 if(!days||!before||!diff)return ''
 return `<small><b class="${diff>0?'up':''}">${diff>0?'+':'−'}${duration(Math.abs(diff))}</b> ${whole?'önceki '+(period?'aya':'haftaya')+' göre':'geçen '+(period?'ayın':'haftanın')+' aynı günlerine göre'}</small>`
}
// How the time splits between the exams.
function examShares(parts){
 const left=new Map(parts),take=ids=>sum(ids.map(id=>{const ms=left.get(id)||0;left.delete(id);return ms}))
 const shares=groups().map(([name,ids])=>[name==='TYT/AYT'?'Geometri':name,take(ids)])
 shares.push(['Diğer',take([...left.keys()])])
 const shown=shares.filter(([,ms])=>ms)
 return shown.length>1?'<p class="exam-shares">'+shown.map(([name,ms])=>'<span>'+name+' <b>'+duration(ms)+'</b></span>').join('')+'</p>':''
}
// The same screen shows the own records and those of a group member; `act` leads the buttons to their page.
function studyStats({data,sessions,period,anchor,selected,act='',own=true,none}){
 const {from,end,next,count,dates,label}=calendar(period,anchor||now())

 const totalBySubject=new Map()
 const groups=dates.map(d=>{
  const bucket=data.get(d)
  const parts=ordered(bucket?.parts)
  for(const [s,n] of parts)totalBySubject.set(s,(totalBySubject.get(s)||0)+n)
  return {d,n:bucket?.total||0,parts}
 })
 const high=Math.max(1,...groups.map(x=>x.n)),by=ordered(totalBySubject),n=sum(by.map(x=>x[1]))
 const chosen=groups.find(g=>g.d===selected)
 const rows=sessions.filter(r=>r.d>=from&&r.d<=end&&(!chosen||r.d===chosen.d)).sort((a,b)=>b.d.localeCompare(a.d))
 const bars=groups.map(({d,n,parts},i)=>{
  const short=!period?fmt(d,{weekday:'short'})+'<small>'+date(d).getDate()+'</small>':i===0||i===count-1||((i+1)%5===0&&i<count-3)?i+1:''
  const label=fmt(d)+' · '+duration(n)+parts.map(([s,t])=>' · '+subjects[s]+' '+duration(t)).join('')
  return `<button ${d>now()?'disabled':''} class="bar-day ${d===now()?'current':''} ${chosen?.d===d?'selected':''}" data-act="${act}day:${d}" aria-pressed="${chosen?.d===d}" aria-label="${esc(label)}" title="${esc(label)}">
   <div class="bar-space"><span class="bar-total">${!period&&n?duration(n).replace(/ (?=\d)/,'<i></i>'):''}</span>
   <div class="segments" style="height:${100*n/high}%">${parts.map(([s,t])=>`<i style="background:${colors[s]};flex:${t/n} 1 0"></i>`).join('')}</div></div>
   <span class="day-label">${short}</span></button>`
 }).join('')
 const named=chosen?.parts||by,denom=chosen?.n??n,daysPassed=Math.max(1,dates.filter(d=>d<=now()).length)
 // The latest days stand open, the rest waits behind one line.
 let cut=chosen?-1:rows.findIndex((r,i)=>i>5&&r.d!==rows[i-1].d)
 if(cut<0)cut=rows.length
 const view={chosen:!!chosen,own,none:(chosen?chosen.n:n)?none:undefined},rest=rows.slice(cut)
 const log=`<section class="card">${title(chosen?'Çalışma saatleri':'Oturumlar')}${timeline(rows.slice(0,cut),view)}${rest.length?`<details class="more-sessions"><summary>Önceki oturumlar (${rest.length})</summary>${timeline(rest,view)}</details>`:''}</section>`
 const extras=own?sourceBreakdown(rows)+periodExams(chosen?.d||from,chosen?.d||end):''
 const distribution=`<section class="card">${title(chosen?'Günün ders dağılımı':'Ders dağılımı')}${own?examShares(named):''}${named.map(([s,x])=>`<div class="mt"><div class="row"><span>${dot(s)}${subjects[s]}</span><b>${duration(x)}</b></div><div class="bar"><div style="--c:${colors[s]};width:${x/denom*100}%"></div></div></div>`).join('')||empty('Çalışma kaydı yok.')}${extras}</section>`
 const panels=own&&!denom?emptyStudy(chosen,from,end)+(extras?'<section class="card">'+extras+'</section>':''):distribution+log
 return `<section class="card"><div class="row auto study-head">${tabs(act+'period',['Haftalık','Aylık'],period)}<div class="study-sum"><strong>${duration(n)}</strong>${own?comparison(data,{from,dates},period,n):''}</div></div>
 <div class="calendar-nav"><button data-act="${act}shift:-1" class="soft" aria-label="Önceki ${period?'ay':'hafta'}">‹</button>
 <b>${label}</b><button data-act="${act}shift:1" class="soft" aria-label="Sonraki ${period?'ay':'hafta'}" ${next>now()?'disabled':''}>›</button></div>
 <div class="study-plot ${period?'month':'workweek'}">${bars}</div>
 <div class="row auto"><small>Günlük ortalama · ${duration(n/daysPassed)}</small>${next<=now()?btn(act+'shift:reset',period?'Bu aya dön':'Bu haftaya dön','text'):'<small>Çalışma saatleri için bir gün seç.</small>'}</div></section>
 ${chosen?`<div class="row mt" id="detail"><b>${fmt(chosen.d,{day:'numeric',month:'long',weekday:'long'})} · ${duration(chosen.n)}</b>${icon(act+'day:clear','close','Gün filtresini kaldır')}</div>`:''}
 <div class="stack mt stats-panels">${panels}</div>`
}

// Attribute only time recorded with a source. A task check is not a timed session.
function sourceDurations(rows){
 const totals=new Map(),names=new Map(db.books.map(b=>[b.id,b.name]))
 for(const row of rows)for(const part of row.sources||[row]){
  const key=part.bookId?'id:'+part.bookId:part.src?'name:'+part.src:''
  if(!totals.has(key))totals.set(key,{name:names.get(part.bookId)||part.src||(key?'Eski kaynak':'Kaynak belirtilmemiş'),ms:0})
  totals.get(key).ms+=part.ms
 }
 return totals.size===1&&totals.has('')?[]:[...totals.values()].sort((a,b)=>b.ms-a.ms)
}
function sourceBreakdown(rows){
 const list=sourceDurations(rows),total=sum(list.map(x=>x.ms))
 if(!total)return ''
 return '<details class="stat-fold"><summary>Kaynak dağılımı</summary>'+list.map(x=>
  '<div class="stat-line"><span>'+esc(x.name)+'</span><b>'+duration(x.ms)+'</b><small>%'+Math.round(100*x.ms/total)+'</small></div>').join('')+'</details>'
}
function periodExams(from,end){
 const lines=[]
 for(const tab of [...paperTabs(),branchTab])for(const series of examSeries(tab)){
  const rows=series.list.filter(t=>t.d>=from&&t.d<=end)
  if(!rows.length)continue
  const values=rows.map(score),latest=values.at(-1),last=values.slice(-3)
  const diff=values.length>1?netChange(latest-values.at(-2)):''
  const info=last.length>1?'Son '+last.length+' ort. '+netText(sum(last)/last.length)+' · En iyi '+netText(Math.max(...values)):''
  lines.push('<div class="stat-line"><span>'+esc(series.name)+(info?'<small>'+info+'</small>':'')+'</span><b>'+netText(latest)+' net</b>'+diff+'</div>')
 }
 return lines.length?'<details class="stat-fold"><summary>Deneme gelişimi</summary>'+lines.join('')+'<a href="#calisma/denemeler">Denemelere git</a></details>':''
}
function emptyStudy(chosen,from,end){
 const current=chosen?chosen.d===now():from<=now()&&now()<=end
 const start=current?'<a class="text" href="#bugun">'+(active()?'Çalışmaya dön':'Bugün’e git')+'</a>':''
 return '<section class="card study-empty"><b>'+(chosen?'Bu gün':'Bu dönemde')+' çalışma kaydı yok.</b><div>'+start+btn('manual','Süre ekle','soft')+'</div></section>'
}
