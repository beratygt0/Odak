/* The night behind Gruplar and the companion that stands for a member.
   Everything is flat SVG drawn from the numbers below; nothing is loaded. */
const fullTurn=Math.PI*2,hourMs=3600000
const randomFrom=seed=>()=>{seed=(seed+0x6D2B79F5)>>>0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}
const mixTone=(a,b,k)=>'#'+[1,3,5].map(i=>Math.round(parseInt(a.slice(i,i+2),16)*(1-k)+parseInt(b.slice(i,i+2),16)*k).toString(16).padStart(2,'0')).join('')

/* Sky */
function skyScene(){
 const random=randomFrom(5)
 return Array.from({length:64},(_,i)=>'<i style="left:'+(random()*100).toFixed(1)+'%;top:'+(random()*100).toFixed(1)+'%;--s:'+(1.2+1.8*random()**3).toFixed(1)+'px;opacity:'+(.15+.45*random()).toFixed(2)+(i%6?'"':';animation-delay:-'+(i*.4).toFixed(1)+'s" class="alive"')+'></i>').join('')
}
function paintSky(){
 const sky=$('#sky')
 if(sky&&!sky.innerHTML)sky.innerHTML=skyScene()
}

/* Companions */
// Each hour studied today takes the companion one step further, up to ten. Another
// companion needs a name and a draw(step, resting) of its own.
const lastStep=10,stepOf=ms=>Math.min(lastStep,Math.floor(ms/hourMs))
const starShape='M0-5Q.8-.8 5 0Q.8.8 0 5Q-.8.8-5 0Q-.8-.8 0-5'
const spokes=(n,draw)=>Array.from({length:n},(_,i)=>'<path transform="rotate('+i*360/n+')" d="'+draw(i)+'"/>').join('')
// The Moon: a pale disc at first. Its colour warms up, then stars, a halo, a small
// satellite, rays and at the tenth hour a whole burst of light join in.
const moonStars=[[37,-30,1],[-40,-21,.75],[-34,33,.95],[42,24,.7],[4,-49,.8],[-8,50,.65]]
function drawMoon(step,resting){
 const tone=step<6?mixTone('#7d81a3','#ebe6e6',step/6):mixTone('#ebe6e6','#fff2b8',(step-6)/4),shade=mixTone(tone,'#5b5487',.26)
 const back=(step>8?'<g class="mate-spin" fill="#ffe18a" opacity="'+(step>9?.85:.45)+'">'+spokes(step>9?16:12,i=>step>9&&i%2===0?'M-5.5-36L0-61L5.5-36Z':'M-4.5-36L0-51L4.5-36Z')+'</g>':'')+
  (step>5?'<circle r="44" fill="'+tone+'" opacity=".16"/>':'')+(step>2?'<circle r="37.5" fill="'+tone+'" opacity="'+(step>9?.55:.22)+'"/>':'')+
  (step>6&&step<9?'<g class="mate-spin" stroke="'+tone+'" stroke-width="3" stroke-linecap="round">'+spokes(step>7?16:8,i=>'M0-43V'+(step>7&&i%2?-46:-49))+'</g>':'')+
  (step>4&&step<9?'<g class="mate-orbit"><circle r="50" fill="none" stroke="#ffffff30" stroke-width="1.2" stroke-dasharray="2 5" stroke-linecap="round"/><circle cx="50" r="4" fill="#a9c8ff"/></g>':'')
 const stars=moonStars.slice(0,step>9?6:Math.floor(step/2)).map(([x,y,size],i)=>'<path class="mate-star" style="animation-delay:-'+(i*1.3).toFixed(1)+'s" d="'+starShape+'" transform="translate('+x+' '+y+') scale('+size*1.35+')"/>').join('')
 const body=resting?'<path fill="'+tone+'" d="M9-28.6A30 30 0 1 0 28.6 9A24 24 0 0 1 9-28.6Z"/><g fill="'+shade+'"><circle cx="-16" cy="-6" r="5"/><circle cx="-5" cy="13" r="6.5"/><circle cx="-18" cy="10" r="2.6"/></g>'
  :'<circle r="30" fill="'+tone+'"/><path fill="'+shade+'" opacity=".55" d="M23-19.3A30 30 0 0 1-15 26A33 33 0 0 0 23-19.3Z"/><g fill="'+shade+'"><circle cx="-11" cy="-10" r="7.5"/><circle cx="9" cy="-17" r="3.6"/><circle cx="7" cy="7" r="5.4"/><circle cx="-15" cy="11" r="3.4"/><circle cx="-3" cy="20" r="2.4"/></g>'
 return back+'<g class="mate-body">'+body+'</g><g fill="#fff3cf">'+stars+'</g>'
}
const companions={moon:{name:'Ay',draw:drawMoon}}
const companion=(ms=0,status='idle',{round=false,risen=0,kind='moon'}={})=>{
 const step=stepOf(ms)
 return '<span class="mate '+status+'" data-step="'+step+'" style="--t:-'+(Date.now()/1000%720).toFixed(1)+'s"><svg viewBox="-43 -43 86 86" aria-hidden="true">'+companions[kind].draw(step,status==='break')+
  (round?'<g class="mate-round"><circle r="53"/><circle r="53" pathLength="1"/></g>':'')+'</svg>'+(risen?'<i class="mate-rise" style="animation-delay:-'+(Date.now()-risen)+'ms"></i>':'')+'</span>'
}
