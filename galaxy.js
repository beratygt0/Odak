/* The night behind Gruplar and the companion that stands for a member.
   Everything is flat SVG drawn from the numbers below; nothing is loaded. */
const fullTurn=Math.PI*2,hourMs=3600000
const randomFrom=seed=>()=>{seed=(seed+0x6D2B79F5)>>>0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}
const mixTone=(a,b,k)=>'#'+[1,3,5].map(i=>Math.round(parseInt(a.slice(i,i+2),16)*(1-k)+parseInt(b.slice(i,i+2),16)*k).toString(16).padStart(2,'0')).join('')

/* Sky */
// A quiet landscape in flat layers. The colours follow the hour, the hills pass by
// slowly; each hill repeats after half its width, so the movement has no seam.
const dayPart=(hour=new Date().getHours())=>hour<6||hour>20?'night':hour<11?'morning':hour<17?'day':'evening'
function hill(height,waves,seed){
 const random=randomFrom(seed),parts=waves.map(([n,size])=>[n,size,random()*fullTurn])
 const at=x=>height+sum(parts.map(([n,size,shift])=>size*Math.sin(x/600*fullTurn*n+shift)))
 return '<svg class="sky-hill" viewBox="0 0 1200 400" preserveAspectRatio="none"><path d="M0 400V'+at(0).toFixed(1)+Array.from({length:120},(_,i)=>'L'+(i+1)*10+' '+at((i+1)*10).toFixed(1)).join('')+'V400Z"/></svg>'
}
function skyScene(){
 const random=randomFrom(5)
 return Array.from({length:42},(_,i)=>'<i style="left:'+(random()*100).toFixed(1)+'%;top:'+(random()*52).toFixed(1)+'%;--s:'+(1.2+1.8*random()**3).toFixed(1)+'px;opacity:'+(.15+.45*random()).toFixed(2)+(i%6?'"':';animation-delay:-'+(i*.4).toFixed(1)+'s" class="alive"')+'></i>').join('')+
  hill(120,[[1,34],[2,22],[5,6]],4)+hill(205,[[1,30],[3,16],[6,4]],9)+hill(290,[[2,26],[3,12]],2)
}
function paintSky(){
 const sky=$('#sky')
 if(!sky)return
 document.body.dataset.sky=dayPart()
 if(!sky.innerHTML)sky.innerHTML=skyScene()
}

/* Companions */
// Each hour studied today takes the companion one step further, up to eight. Another
// companion needs a name, a draw(step) and a rest() of its own, and its kind in _worker.js.
const lastStep=8,stepOf=ms=>Math.min(lastStep,Math.floor(ms/hourMs))
const starShape='M0-5Q.8-.8 5 0Q.8.8 0 5Q-.8.8-5 0Q-.8-.8 0-5'
// The Moon is whole from the start: small and pale at first, larger, brighter and with
// more craters and stars every hour. From the fifth on it gets visitors.
const moonTones=['#a9add2','#b4b7d6','#bfc1da','#cbcbdf','#d6d4e1','#dcd8df','#e7e0d8','#f6eac6','#fff3bf']
const moonCraters=[[-11,-9,7.2],[7,7,5.4],[9,-15,3.6],[-15,11,3.4],[-4,20,2.4]]
const moonDisc=(tone,shade,craters=5)=>'<circle r="30" fill="'+tone+'"/><path fill="'+shade+'" opacity=".5" d="M23-19.3A30 30 0 0 1-15 26A33 33 0 0 0 23-19.3Z"/><g fill="'+shade+'">'+moonCraters.slice(0,craters).map(([x,y,r])=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'"/>').join('')+'</g>'
// While nobody studies it is split in the middle, the halves lean apart at the top.
const moonSplit='L4.5-20L-3-11L4.5-2L-4 6L3.5 15L-1.5 23L1 30'
const splitBody=(tone,insides)=>insides.map((inside,right)=>'<g transform="rotate('+(right?7:-7)+' 0 30)"><path d="M-2-29.9'+moonSplit+'A30 30 0 '+(right?'1 0':'0 1')+'-2-29.9Z" fill="'+tone+'"/>'+inside+'</g>').join('')
const restMoon=()=>splitBody('#a9adc6',[[[-14,-9,7],[-16,11,3.4],[-7,20,2.4]],[[13,6,5.4],[12,-15,3.6]]].map(craters=>'<g fill="#7d809f">'+craters.map(([x,y,r])=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'"/>').join('')+'</g>'))
const mateStars=[[39,-24],[-41,17],[31,36],[-27,40],[-47,-9],[8,47]]
const mateSizes=[.76,.82,.88,.94,1]
const starsOf=step=>'<g fill="#fff3cf">'+mateStars.slice(0,[0,1,2,3,3,3,4,5,6][step]).map(([x,y],i)=>'<path class="mate-star" style="animation-delay:-'+(i*1.3).toFixed(1)+'s" d="'+starShape+'" transform="translate('+x+' '+y+')'+(i%2?' scale(.75)':'')+'"/>').join('')+'</g>'
const mateGlow=(step,tone)=>step<4?'':'<g class="mate-glow">'+[[[35,.13]],[[36,.14]],[[41,.1],[36,.17]],[[45,.12],[37,.24]],[[54,.09],[46,.17],[38,.36]]][step-4].map(([r,opacity])=>'<circle r="'+r+'" fill="'+tone+'" opacity="'+opacity+'"/>').join('')+'</g>'
const mateOrbit=(right,left)=>'<g class="mate-orbit"><circle r="47" fill="none" stroke="#ffffff30" stroke-width="1" stroke-dasharray="1.5 5" stroke-linecap="round"/><g transform="translate(47 0)">'+right+'</g>'+(left&&'<g transform="translate(-47 0)">'+left+'</g>')+'</g>'
// Stands on the edge, turned away from the top.
const onEdge=(turn,shape)=>'<g transform="rotate('+turn+') translate(0-29.5)">'+shape+'</g>'
const alien=(turn,skin,extra='')=>'<g transform="rotate('+turn+') translate(0-29.5)"><g class="mate-visitor"><path d="M-3.4 1Q-4-7 0-7T3.4 1Z" fill="'+skin+'"/><path d="M0-13V-17M3.2-4.6L7-8" stroke="'+skin+'" stroke-width="1.5" stroke-linecap="round"/><circle cy="-17.6" r="1.5" fill="'+skin+'"/><ellipse cy="-9.6" rx="5.6" ry="4.6" fill="'+skin+'"/><g fill="#23213f"><ellipse cx="-2.2" cy="-9.4" rx="1.3" ry="1.8"/><ellipse cx="2.2" cy="-9.4" rx="1.3" ry="1.8"/></g></g></g>'
function drawMoon(step){
 const tone=moonTones[step],shade=mixTone(tone,'#565080',.27)
 if(step<5)return mateGlow(step,tone)+'<g class="mate-body"><g transform="scale('+mateSizes[step]+')">'+moonDisc(tone,shade,step+1)+'</g></g>'+starsOf(step)
 const satellite='<g transform="rotate(-24)"><path d="M-9-2.2H-3.4V2.2H-9ZM3.4-2.2H9V2.2H3.4Z" fill="#7fb2ff"/><rect x="-2.6" y="-3.2" width="5.2" height="6.4" rx="1.4" fill="#eef1ff"/></g>'
 const rocket='<path d="M0-8Q4.4-3 3.4 4H-3.4Q-4.4-3 0-8Z" fill="#f4f2ff"/><path d="M-3.2 1L-6 6L-3 4.4ZM3.2 1L6 6L3 4.4Z" fill="#ff8fa8"/><circle cy="-1.6" r="1.6" fill="#6f7ff0"/><path d="M-2 4.6H2L0 10Z" fill="#ffc46b"/>'
 const flag=onEdge(-24,'<path d="M0 1V-13" stroke="#eef1ff" stroke-width="1.5" stroke-linecap="round"/><path d="M.6-13H10L7.4-10L10-7H.6Z" fill="#ff8fa8"/>')
 const saucer='<g transform="translate(-36-37)"><g class="mate-saucer"><path d="M-5 0Q-5-7 0-7T5 0Z" fill="#c9e4ff"/><ellipse rx="11" ry="3.6" cy="1" fill="#8d9bff"/><g fill="#fff3bf"><circle cx="-6" cy="1.2" r="1"/><circle cy="2" r="1"/><circle cx="6" cy="1.2" r="1"/></g></g></g>'
 return mateGlow(step,tone)+mateOrbit(satellite,step>5?rocket:'')+
  '<g class="mate-body">'+(step>5?flag:'')+(step>6?alien(14,'#8fe3a8'):'')+(step>7?alien(52,'#d0a8ff'):'')+
  moonDisc(tone,shade)+'</g>'+(step>7?saucer:'')+
  starsOf(step)
}
// The Earth comes alive: pale at first, then deserts, ice and clouds, a moon and a
// plane around it, trees, a city, a windmill and a balloon. Outlines: Natural Earth.
const earthLand='M29.5-4.8A30 30 0 0 012.9-26.7Q12.6-23.9 11.9-23.1Q11.2-22.3 9.1-21.4Q7.1-20.5 3.9-20Q.6-19.5 .2-17.5Q-.3-15.4-2.7-15.1Q-5.2-14.8-6.7-14Q-8.2-13.1-8.4-11.9Q-8.7-10.7-9.8-10.9Q-11-11.1-11.5-10.1Q-12-9.1-11.6-8.5Q-11.2-7.8-10.6-7.7Q-9.9-7.6-8.5-9Q-7.1-10.4-5.2-10.8Q-3.3-11.2-1.7-9.5Q-.1-7.8 1-8.4Q2-9 2.6-10.3Q3.1-11.7 4.3-11.8Q5.5-12 6.5-10.7Q7.5-9.4 4.7-8.9Q1.9-8.3 2.2-7.6Q2.5-6.8 4.2-6.8Q5.8-6.8 5.7-5.4Q5.5-3.9 2.6-4.2Q-.3-4.5-.8-3.9Q-1.4-3.2-3.1-4.1Q-4.8-4.9-5-5.9Q-5.3-6.9-8.4-6.9Q-11.5-6.9-14.4-4.1Q-17.4-1.3-17.6 1.3Q-17.9 4-16.4 6.1Q-14.9 8.3-12 8.4Q-9.1 8.5-7.8 9.3Q-6.4 10.1-6.5 11.3Q-6.6 12.6-5.4 14.8Q-4.1 17-4.5 18.4Q-4.9 19.8-3.2 22.6Q-1.4 25.3 .1 25.3Q1.6 25.3 3.1 24.4Q4.6 23.6 5.4 22.7Q6.3 21.8 6.2 21.1Q6.2 20.4 7.6 19.5Q9 18.7 8.8 16.5Q8.5 14.3 11.3 10.2Q14.1 6.1 13.8 5.7Q13.4 5.3 12.3 5.8Q11.1 6.2 9.8 5Q8.5 3.8 7 .7Q5.6-2.4 8.4 1.2Q11.2 4.8 13.3 3.2Q15.5 1.6 16.2 .2Q16.8-1.2 16.1-1.7Q15.3-2.2 14.4-1.9Q13.4-1.6 12.6-3Q11.7-4.4 13-3.8Q14.2-3.2 16.6-3.5Q19.1-3.9 20.4-3.2Q21.8-2.5 23-.3Q24.2 1.8 24.9-2Q25.6-5.9 26-6Q26.3-6.2 27.5-4.8Q28.7-3.5 29.5-4.8ZM10.6 21.4Q11.1 21.7 12 20.2Q13 18.8 12.8 18.4Q12.7 18 11.8 18.4Q10.9 18.9 10.5 20Q10.2 21.1 10.6 21.4ZM8.1-26.5Q7-25.5 7.3-24.2Q7.7-22.8 9.1-24.2Q10.5-25.7 9.8-26.6Q9.1-27.5 8.1-26.5ZM-2.7-19.1Q-4-18.6-2.9-17.5Q-1.7-16.4-1.5-18Q-1.3-19.5-2.7-19.1ZM-4.5-29.3A30 30 0 0 0-8.1-28.7Q-8-27.8-6.3-27.6Q-4.6-27.4-4.5-29.3ZM-21.8-20.4Q-21.2-19-20.6-19.6Q-20-20.1-19.1-20Q-18.3-20-17-21.7Q-15.6-23.5-17.4-24.3L-17.4-24.3A30 30 0 0 0-21.8-20.4ZM-29.5 4.6A30 30 0 0 0-25.5 14.5Q-25.2 9.2-27.1 6.6Q-28.9 4-29.5 4.6Z'
const earthHalves=['M-8.1-28.6Q-4.6-27.4-4.5-29.3L-4.5-29.3A30 30 0 0 0-8.1-28.6ZM-21.9-20.4Q-21.2-19-19.7-19.5Q-18.3-20-17-21.7Q-15.6-23.5-17.4-24.3L-17.4-24.3A30 30 0 0 0-21.9-20.4ZM-2.7-19.1Q-4-18.6-2.9-17.5Q-1.7-16.4-1.5-18Q-1.4-19.6-2.7-19.1ZM-.6 25.5L-1.5 23L3.5 15L-4 6L4.5-2L3.2-3.6Q.2-4.4-.5-3.8Q-1.2-3.2-2-3.5Q-2.8-3.8-3.8-4.4Q-4.8-5-5-5.9Q-5.3-6.9-8.3-6.9Q-11.4-6.9-14.4-4.1Q-17.4-1.3-17.5 1.5Q-17.7 4.3-16.3 6.3Q-14.9 8.3-12 8.4Q-9.1 8.5-7.8 9.3Q-6.4 10.1-6.5 11.3Q-6.6 12.6-5.4 14.8Q-4.1 17-4.6 18.4Q-5 19.8-.6 25.5ZM-3-11Q4.2-19.9 2.4-19.7Q.6-19.5 .1-17.5Q-.3-15.4-1.9-15.5Q-3.6-15.5-5.7-14.4Q-7.8-13.3-8.3-12Q-8.7-10.7-10-10.8Q-11.2-10.9-11.6-9.6Q-11.9-8.3-10.9-8Q-9.9-7.6-8.5-9Q-7.1-10.4-3-11ZM-28.9 7.8A30 30 0 0 0-25.5 14.5Q-25.2 9.2-27.1 6.6Q-28.9 4-28.9 7.8Z','M8.1-26.4Q7.1-25.4 7.4-24.1Q7.7-22.8 9.1-24.4Q10.5-25.9 9.8-26.7Q9-27.5 8.1-26.4ZM-.6 25.5Q3.5 24.5 4.9 23.2Q6.2 21.9 6.2 21.2Q6.2 20.4 7.6 19.6Q9 18.7 8.7 16.5Q8.5 14.3 11.3 10.3Q14 6.2 13.8 5.8Q13.5 5.3 12.3 5.8Q11 6.2 9.8 5Q8.5 3.8 7 .7Q5.6-2.4 8.4 1.2Q11.2 4.8 13.3 3.2Q15.5 1.6 16.2 .2Q16.8-1.2 16.1-1.7Q15.3-2.2 14.4-1.9Q13.4-1.6 12.6-3Q11.7-4.4 13-3.8Q14.2-3.2 16.6-3.5Q19.1-3.9 20.4-3.2Q21.8-2.5 23-.3Q24.2 1.8 24.9-2Q25.6-5.9 27.1-4.7Q28.6-3.6 29.5-4L29.5-4A30 30 0 0 013.3-26.7Q11.8-22.7 4.4-19.9L4.4-19.9L-3-11L-.2-7.8Q2-9 2.6-10.3Q3.2-11.7 4.4-11.8Q5.5-12 6.6-10.9Q7.6-9.8 4.8-9.2Q2-8.7 2.2-7.8Q2.5-6.8 4.1-6.8Q5.8-6.8 5.7-5.4Q5.6-4.1 3.2-3.6L3.2-3.6L4.5-2L-4 6L3.5 15L-1.5 23ZM10.8 21.3Q11.4 21.5 12.2 20.1Q13 18.8 12.8 18.4Q12.6 18 11.7 18.5Q10.8 18.9 10.5 20Q10.2 21.2 10.8 21.3Z']
const earthEdge='<circle r="29.4" fill="none" stroke="#d9f1ff" stroke-width="1.2" opacity=".45"/>'
function drawEarth(step){
 const share=step/lastStep,sea=mixTone('#8a9dc6','#2f97f7',share),land=mixTone('#a3b8b0','#6cd671',share)
 const cloud=(x,y,size=1)=>'<path transform="translate('+x+' '+y+') scale('+size+')" d="M-5 0H5M-1.5-2.6H2" stroke="#fff" stroke-width="4.4" stroke-linecap="round"/>'
 const tree=turn=>onEdge(turn,'<path d="M0 1V-4" stroke="#b98a63" stroke-width="1.6"/><path d="M-3.8-2.6L0-11.5L3.8-2.6Z" fill="#57c97b"/>')
 const world='<circle r="30" fill="'+sea+'"/><path fill-rule="evenodd" fill="'+land+'" d="'+earthLand+'"/>'+
  (step>1?'<path fill="'+mixTone(land,'#ffdf94',.75)+'" d="M-14-4.2Q-8-6.5-3.5-3.5Q2-2.6 4.5-.8Q3 2.6-3 1.9Q-9 3.6-14 1.7Q-16.5-1.2-14-4.2ZM8.5-1.5Q11.5-1.8 13.6-.4Q12.5 2 10.8 1.9Z"/>':'')+
  (step>2?'<path fill="#f4faff" d="M-9.5-28.5A30 30 0 0 1 9.5-28.5Q5-25.6 0-26.2Q-5-25.2-9.5-28.5ZM-9.1-25.2Q-12-23.5-11.8-23Q-11.6-22.5-9.5-22.7Q-7.3-22.9-5.3-24.5Q-3.2-26.1-4.7-26.5Q-6.2-26.9-9.1-25.2Z"/>':'')+
  '<path fill="#12285e" opacity=".2" d="M23-19.3A30 30 0 0 1-15 26A33 33 0 0 0 23-19.3Z"/>'+earthEdge+
  (step>3?'<g opacity=".92">'+cloud(-22,12)+cloud(17,-15,.8)+cloud(16,16,.9)+'</g>':'')
 if(step<5)return mateGlow(step,'#8fd2ff')+'<g class="mate-body"><g transform="scale('+mateSizes[step]+')">'+world+'</g></g>'+starsOf(step)
 const moon='<circle r="6" fill="#e6e2ee"/><g fill="#b9b4cd"><circle cx="-2" cy="-1.5" r="1.5"/><circle cx="1.9" cy="1.6" r="1.2"/></g>'
 const plane='<path d="M0-9Q1.9-7 1.9-3L9 2.4V4.8L1.9 2.8V6.2L4.2 8.2V9.8L0 8.7L-4.2 9.8V8.2L-1.9 6.2V2.8L-9 4.8V2.4L-1.9-3Q-1.9-7 0-9Z" fill="#f4f2ff"/>'
 const city=onEdge(5,'<path d="M-8 1.5V-7H-3.2V-14H2.2V-9.5H7.5V1.5Z" fill="#e3e8ff"/><path d="M-6.3-4.5H-4.9M-1.5-11.3H.4M-1.5-7.8H.4M-1.5-4.3H.4M4-6.5H5.7M4-3.3H5.7" stroke="#f0a04b" stroke-width="1.5"/>')
 const mill=onEdge(34,'<path d="M0 1.5V-14" stroke="#f4f2ff" stroke-width="1.7"/><g transform="translate(0-14)"><g class="mate-mill" fill="#f4f2ff">'+[20,140,260].map(turn=>'<path transform="rotate('+turn+')" d="M0 0Q2.6-4 .3-9.5Q-1-5 0 0Z"/>').join('')+'</g><circle r="1.5" fill="#ff8fa8"/></g>')
 const balloon='<g transform="translate(-35-37)"><g class="mate-saucer"><path d="M-7.5-3A7.5 7.5 0 0 1 7.5-3Q7 2 2 6.5H-2Q-7 2-7.5-3Z" fill="#ff8fa8"/><path d="M-2.8-3Q-2.8-9 0-10.5Q2.8-9 2.8-3Q2.6 2 .8 6.5H-.8Q-2.6 2-2.8-3Z" fill="#fff3cf"/><path d="M-1.8 6.5L-1.5 9M1.8 6.5L1.5 9" stroke="#e9e6f7" stroke-width=".7"/><rect x="-2.2" y="8.8" width="4.4" height="3.4" rx=".8" fill="#c98f5f"/></g></g>'
 return mateGlow(step,'#8fd2ff')+mateOrbit(moon,step>5?plane:'')+
  '<g class="mate-body">'+(step>5?tree(-32)+tree(-20):'')+(step>6?city:'')+(step>7?mill:'')+world+'</g>'+(step>7?balloon:'')+starsOf(step)
}
const restEarth=()=>splitBody('#8799bd',earthHalves.map(half=>'<path fill="#abc0b4" d="'+half+'"/>'))
const companions={moon:{name:'Ay',draw:drawMoon,rest:restMoon},earth:{name:'Dünya',draw:drawEarth,rest:restEarth}}
// Whoever does not study looks the same, on a break or away and whatever the hours.
const companion=(ms=0,status='idle',{round=false,risen=0,kind='moon'}={})=>{
 const step=stepOf(ms),{draw,rest}=companions[kind]||companions.moon,split=!['studying','still'].includes(status)
 return '<span class="mate '+(split?'idle':status)+'" data-step="'+step+'" style="--t:-'+(Date.now()/1000%720).toFixed(1)+'s"><svg viewBox="-43 -43 86 86" aria-hidden="true">'+(split?rest():draw(step))+
  (round?'<g class="mate-round"><circle r="56"/><circle r="56" pathLength="1"/></g>':'')+'</svg>'+(risen?'<i class="mate-rise" style="animation-delay:-'+(Date.now()-risen)+'ms"></i>':'')+'</span>'
}
