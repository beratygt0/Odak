/* The drawn sky behind Gruplar and the planets that stand for the members.
   Everything is plain SVG in Odak's own flat style; nothing is loaded from outside. */
const fullTurn=Math.PI*2,hourMs=3600000
const hashOf=text=>{let n=2166136261;for(const c of String(text))n=Math.imul(n^c.charCodeAt(0),16777619)>>>0;return n}
const randomFrom=seed=>()=>{seed=(seed+0x6D2B79F5)>>>0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}
const sparkPath='M0-1Q.1-.1 1 0Q.1.1 0 1Q-.1.1-1 0Q-.1-.1 0-1'

/* Sky */
// Two wide arms and two thin ones between them. Each tone is a narrower ribbon on
// the darker one below it, like cut paper.
const galaxyTones=[['#231a4d',1.5],['#35296a',1.08],['#503b87',.68],['#7a529f',.32]]
function ribbon(from,to,start,width,seed){
 const random=randomFrom(seed),[p,q,u,v]=Array.from({length:4},()=>random()*fullTurn),sides=[[],[]]
 for(let i=0;i<=70;i++){
  const k=i/70,r=(from+(to-from)*k**1.08)*430,a=start+k*4.7,taper=Math.sin(Math.PI*Math.min(1,.16+k*.84))**.75
  ;[[-1,p,u],[1,q,v]].forEach(([side,m,n],s)=>{
   const w=width*taper*(1+.2*Math.sin(k*13+m)+.13*Math.sin(k*29+n)),d=r+side*w
   sides[s].push((d*Math.cos(a)).toFixed()+' '+(d*Math.sin(a)).toFixed())
  })
 }
 return 'M'+sides[0].join('L')+'L'+sides[1].reverse().join('L')+'Z'
}
function galaxyArms(arms,seed){
 const random=randomFrom(seed),stars=Array.from({length:110},()=>{const r=430*Math.sqrt(random()),a=random()*fullTurn;return '<circle cx="'+(r*Math.cos(a)).toFixed()+'" cy="'+(r*Math.sin(a)).toFixed()+'" r="'+(1+2.2*random()**4).toFixed(1)+'"/>'})
 return galaxyTones.map(([tone,size],i)=>'<path fill="'+tone+'" stroke="'+tone+'" stroke-width="6" stroke-linejoin="round" d="'+arms.map(([from,to,start,width],n)=>ribbon(from,to,start+i*.03,width*size,seed+n*9+i)).join('')+'"/>').join('')+'<g fill="#fff3e4" opacity=".8">'+stars.join('')+'</g>'
}
const skyLayer=(name,body)=>'<svg class="'+name+'" viewBox="-460 -460 920 920">'+body+'</svg>'
function skyScene(){
 const random=randomFrom(5),place=()=>'left:'+(random()*100).toFixed(1)+'%;top:'+(random()*100).toFixed(1)+'%;'
 const core=[[104,'#503b87'],[82,'#7a529f'],[61,'#ab6cb4'],[41,'#e595b3'],[22,'#ffcfb0']].map(([r,tone])=>'<circle r="'+r+'" fill="'+tone+'"/>').join('')
 return '<div class="sky-stars">'+Array.from({length:120},()=>'<i style="'+place()+'--s:'+(1+1.8*random()**4).toFixed(1)+'px;opacity:'+(.2+.6*random()).toFixed(2)+'"></i>').join('')+'</div>'+
  '<div class="sky-galaxy"><div>'+skyLayer('sky-outer',galaxyArms([[.2,1,0,52],[.2,1,Math.PI,52]],3))+skyLayer('sky-inner',galaxyArms([[.14,.74,1.6,30],[.14,.74,1.6+Math.PI,30]],8))+skyLayer('sky-core',core)+'</div></div>'+
  '<div class="sky-sparks">'+Array.from({length:9},(_,i)=>'<svg viewBox="-1 -1 2 2" style="'+place()+'--s:'+(8+random()*8).toFixed()+'px;animation-delay:-'+(i*1.7).toFixed(1)+'s"><path d="'+sparkPath+'"/></svg>').join('')+'</div>'+
  '<b class="sky-comet"></b><b class="sky-comet"></b>'
}
function paintSky(){
 const sky=$('#sky')
 if(sky&&!sky.innerHTML)sky.innerHTML=skyScene()
}

/* Planets */
// The id picks the kind, so a member looks the same to everybody.
let planetCount=0
const planetMoons=ms=>Math.min(4,Math.floor(ms/(2*hourMs)))
const planetDetails=[
 '',
 '<path d="M-40-13Q0-22 40-10V-3Q0-14-40-5ZM-40 13Q0 6 40 17V23Q0 13-40 20Z"/>',
 '<ellipse cx="-17" cy="-14" rx="6.5" ry="5"/><circle cx="12" cy="-20" r="4"/><circle cx="22" cy="-3" r="3"/><ellipse cx="-22" cy="11" rx="4" ry="5"/><circle cx="15" cy="20" r="4.5"/>',
 '<path d="M-34-10Q-22-25-8-21T4-30L-20-36ZM10-14Q24-20 34-8L32 8Q19 2 10-14ZM-32 10Q-18 8-14 20T2 32L-28 34Z"/>',
 '<path d="M-24-24Q-11-14 2-19T25-20L12-38H-16ZM-14 25Q0 18 15 25L8 36H-8Z"/>']
function planet(memberId,tint,status='idle',{ms=0,crown=false}={}){
 const seed=hashOf(memberId),kind=seed%planetDetails.length,clip='planet-'+(++planetCount%100000),awake=status==='studying'
 const ring=front=>kind?'':'<path class="planet-ring" d="M-47 0A47 12 0 0 '+(front?0:1)+' 47 0"/>'
 const moons=Array.from({length:planetMoons(ms)},(_,i)=>{const a=i*fullTurn/planetMoons(ms)+seed%6;return '<circle cx="'+(45*Math.cos(a)).toFixed(1)+'" cy="'+(45*Math.sin(a)).toFixed(1)+'" r="'+(3.4+i%2*1.2)+'"/>'}).join('')
 const eyes=awake?'<g class="planet-eyes"><ellipse cx="-9" cy="3" rx="2.9" ry="4"/><ellipse cx="9" cy="3" rx="2.9" ry="4"/><g fill="#fff"><circle cx="-8" cy="4.6" r="1.1"/><circle cx="10" cy="4.6" r="1.1"/></g></g>'
  :status==='break'?'<path class="planet-line" d="M-13 2Q-9-3-5 2M5 2Q9-3 13 2M-4 9Q0 13 4 9"/>':'<path class="planet-line" d="M-13 3Q-9 7-5 3M5 3Q9 7 13 3M-2 12H2"/>'
 const things=awake?'<g class="planet-book"><path fill="var(--deep)" d="M0 24Q-12 15-26 20V40Q-12 36 0 42Q12 36 26 40V20Q12 15 0 24Z"/><path fill="#fff6ea" d="M0 23Q-11 15-23 18V36Q-11 33 0 39Q11 33 23 36V18Q11 15 0 23Z"/><path class="planet-text" d="M0 23V39M-19 23Q-11 21-5 25M-19 28Q-11 26-5 30M19 23Q11 21 5 25M19 28Q11 26 5 30"/><path class="planet-page" d="M0 23Q11 15 23 18V36Q11 33 0 39Z"/></g><g fill="var(--tint)"><circle cx="-25" cy="33" r="4.6"/><circle cx="25" cy="33" r="4.6"/></g>'
  :status==='break'?'<g><path class="planet-steam" d="M17 11q-3-4 0-7t0-7M24 11q-3-4 0-7t0-7"/><path fill="none" stroke="#fff6ea" stroke-width="3" d="M30 19h3a5 5 0 0 1 0 10h-4"/><path fill="#fff6ea" d="M11 15H31V28Q31 34 25 34H17Q11 34 11 28Z"/><circle cx="11" cy="26" r="4.6" fill="var(--tint)"/></g>'
  :'<g class="planet-sleep"><path d="M27-27h7l-7 8h7"/><path d="M38-41h5l-5 6h5"/></g>'
 return '<span class="planet '+status+'" style="--tint:'+tint+';--t:-'+((Date.now()/1000+seed%97)%720).toFixed(1)+'s"><svg viewBox="-48 -50 96 96" aria-hidden="true"><clipPath id="'+clip+'"><circle r="31"/></clipPath><g class="planet-float"><g transform="rotate(-16)">'+ring(false)+'</g>'+
  '<g clip-path="url(#'+clip+')"><circle r="31" fill="var(--deep)"/><circle cx="-6" cy="-7" r="32" fill="var(--tint)"/><g class="planet-detail">'+planetDetails[kind]+'</g><circle cx="-15" cy="-17" r="15" fill="#fff" opacity=".2"/></g><g transform="rotate(-16)">'+ring(true)+'</g>'+
  '<g fill="#ff7d9b" opacity=".5"><ellipse cx="-17" cy="10" rx="4" ry="2.4"/><ellipse cx="17" cy="10" rx="4" ry="2.4"/></g><g fill="#191231">'+eyes+'</g>'+things+(crown?'<path class="planet-crown" d="M-13-29L-16-45L-7-38L0-49L7-38L16-45L13-29Q0-33-13-29Z"/>':'')+'</g>'+(moons?'<g class="planet-moons">'+moons+'</g>':'')+'</svg></span>'
}
