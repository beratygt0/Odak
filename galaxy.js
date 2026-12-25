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
// companion needs a name and a draw(step) of its own.
const lastStep=8,stepOf=ms=>Math.min(lastStep,Math.floor(ms/hourMs))
const starShape='M0-5Q.8-.8 5 0Q.8.8 0 5Q-.8.8-5 0Q-.8-.8 0-5'
// The Moon starts broken: the upper right side is gone and drifts beside it as rock.
// Every hour the next layer flies back; from the fourth on it is whole, from the
// fifth it shines and gets visitors. A layer lies between two jagged faults, u runs
// across the break and v along it.
const moonTones=['#adb0c8','#b7b9ce','#c0c1d4','#c9c9da','#d1cfdc','#d8d5de','#e7e0d8','#f6eac6','#fff3bf']
const moonTilt=-.62,moonFaults=[[1,[-2,3,-1,2.6,-2.4,2.2,-2]],[9,[1.5,-2,2.2,-1,2.4,-2.2,1]],[16.5,[-1.5,1.6,-2,2.2,-1,1.8,-1.5]],[23,[1,-1.4,1.5,-1.6,1.2,-1.2,1]]].map(([u,teeth])=>teeth.map((tooth,i)=>[u+tooth,(i-3)*10.4+tooth*.7]))
const moonPoint=([u,v],shift=0)=>{const x=u+shift,far=Math.max(1,Math.hypot(x,v)/30);return [(x*Math.cos(moonTilt)-v*Math.sin(moonTilt))/far,(x*Math.sin(moonTilt)+v*Math.cos(moonTilt))/far]}
// Whatever sticks out of the disc is pulled back to its rim.
const moonShape=(corners,shift=0)=>'M'+corners.flatMap(([u,v],i)=>{const [p,q]=corners[(i+1)%corners.length];return [0,1,2,3,4,5].map(k=>moonPoint([u+(p-u)*k/6,v+(q-v)*k/6],shift).map(n=>n.toFixed(1)).join(' '))}).join('L')+'Z'
const moonRest=moonFaults.map(fault=>[...fault,[-10,44],[-60,40],[-60,-40],[-10,-44]])
const moonRocks=moonFaults.map((fault,layer)=>{
 const outer=moonFaults[layer+1]||fault.map(([,v])=>[44,v*1.4])
 return [[0,2],[2,4],[4,6]].map(([from,to],i)=>{
  const corners=[...fault.slice(from,to+1),...outer.slice(from,to+1).reverse()],[x,y]=moonPoint([sum(corners.map(c=>Math.min(c[0],28)))/corners.length,sum(corners.map(c=>c[1]))/corners.length])
  return {shape:moonShape(corners),side:moonShape(corners,-2.4),x,y,turn:[-14,9,-11][i]*(layer%2?-1:1)}
 })
})
const moonDust=[[31,-29,1.9],[40,-6,1.4],[12,-40,1.5],[26,-9,1.2],[44,-21,1.1],[36,9,1.6]]
const moonCraters=[[-11,-9,7.2],[9,-15,3.6],[7,7,5.4],[-15,11,3.4],[-3,20,2.4]]
const moonStars=[[39,-24],[-41,17],[31,36],[-27,40],[-47,-9],[8,47]]
const alien=(turn,skin,extra='')=>'<g transform="rotate('+turn+') translate(0-29.5)"><g class="mate-visitor"><path d="M-3.4 1Q-4-7 0-7T3.4 1Z" fill="'+skin+'"/><path d="M0-13V-17M3.2-4.6L7-8" stroke="'+skin+'" stroke-width="1.5" stroke-linecap="round"/><circle cy="-17.6" r="1.5" fill="'+skin+'"/><ellipse cy="-9.6" rx="5.6" ry="4.6" fill="'+skin+'"/><g fill="#23213f"><ellipse cx="-2.2" cy="-9.4" rx="1.3" ry="1.8"/><ellipse cx="2.2" cy="-9.4" rx="1.3" ry="1.8"/></g></g></g>'
function drawMoon(step){
 const tone=moonTones[step],shade=mixTone(tone,'#565080',.27),round=(r,opacity)=>'<circle r="'+r+'" fill="'+tone+'" opacity="'+opacity+'"/>'
 const craters=(limit=99)=>'<g fill="'+shade+'">'+moonCraters.filter(([x,y,r])=>x*Math.cos(moonTilt)+y*Math.sin(moonTilt)+r<limit).map(([x,y,r])=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'"/>').join('')+'</g>'
 const whole='<circle r="30" fill="'+tone+'"/><path fill="'+shade+'" opacity=".5" d="M23-19.3A30 30 0 0 1-15 26A33 33 0 0 0 23-19.3Z"/>'+craters()
 if(step<4){
  const dark=mixTone(tone,'#3d3863',.55)
  // The nearest layer is complete, farther out more and more rocks are lost.
  return '<g class="mate-body">'+moonRocks.slice(step).map((rocks,n)=>rocks.map(({shape,side,x,y,turn},i)=>{
   if(![[0,1,2],[0,2],[1],[0]][n].includes(i))return ''
   const push=(3+4*n)/30,k=.9-.1*n
   return '<g transform="translate('+(x*(1+push)+3.4*n+4.4).toFixed(1)+' '+(y*(1+push)-2.4*n-3.2).toFixed(1)+') rotate('+turn*(.5+.6*n)+') scale('+k.toFixed(2)+') translate('+(-x).toFixed(1)+' '+(-y).toFixed(1)+')"><g class="mate-bit" style="animation-delay:-'+((n*3+i)*1.7).toFixed(1)+'s"><path d="'+side+'" fill="'+dark+'"/><path d="'+shape+'" fill="'+tone+'"/></g></g>'
  }).join('')).join('')+'<g fill="'+shade+'">'+moonDust.slice(step).map(([x,y,r])=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'"/>').join('')+'</g>'+
   '<path d="'+moonShape(moonRest[step],2.6)+'" fill="'+dark+'"/><path d="'+moonShape(moonRest[step])+'" fill="'+tone+'"/>'+craters(moonFaults[step][0][0]+1)+'</g>'
 }
 if(step<5)return '<g class="mate-body">'+whole+'</g>'
 const satellite='<g transform="translate(47 0) rotate(-24)"><path d="M-9-2.2H-3.4V2.2H-9ZM3.4-2.2H9V2.2H3.4Z" fill="#7fb2ff"/><rect x="-2.6" y="-3.2" width="5.2" height="6.4" rx="1.4" fill="#eef1ff"/></g>'
 const rocket='<g transform="translate(-47 0)"><path d="M0-8Q4.4-3 3.4 4H-3.4Q-4.4-3 0-8Z" fill="#f4f2ff"/><path d="M-3.2 1L-6 6L-3 4.4ZM3.2 1L6 6L3 4.4Z" fill="#ff8fa8"/><circle cy="-1.6" r="1.6" fill="#6f7ff0"/><path d="M-2 4.6H2L0 10Z" fill="#ffc46b"/></g>'
 const flag='<g transform="rotate(-24) translate(0-29.5)"><path d="M0 1V-13" stroke="#eef1ff" stroke-width="1.5" stroke-linecap="round"/><path d="M.6-13H10L7.4-10L10-7H.6Z" fill="#ff8fa8"/></g>'
 const saucer='<g transform="translate(-36-37)"><g class="mate-saucer"><path d="M-5 0Q-5-7 0-7T5 0Z" fill="#c9e4ff"/><ellipse rx="11" ry="3.6" cy="1" fill="#8d9bff"/><g fill="#fff3bf"><circle cx="-6" cy="1.2" r="1"/><circle cy="2" r="1"/><circle cx="6" cy="1.2" r="1"/></g></g></g>'
 return '<g class="mate-glow">'+(step>7?round(54,.09)+round(46,.17)+round(38,.36):step>6?round(45,.12)+round(37,.24):step>5?round(41,.1)+round(36,.17):round(36,.14))+'</g>'+
  '<g class="mate-orbit"><circle r="47" fill="none" stroke="#ffffff30" stroke-width="1" stroke-dasharray="1.5 5" stroke-linecap="round"/>'+satellite+(step>5?rocket:'')+'</g>'+
  '<g class="mate-body">'+(step>5?flag:'')+(step>6?alien(14,'#8fe3a8'):'')+(step>7?alien(52,'#d0a8ff'):'')+
  whole+'</g>'+(step>7?saucer:'')+
  '<g fill="#fff3cf">'+moonStars.slice(0,[2,3,4,6][step-5]).map(([x,y],i)=>'<path class="mate-star" style="animation-delay:-'+(i*1.3).toFixed(1)+'s" d="'+starShape+'" transform="translate('+x+' '+y+')'+(i%2?' scale(.75)':'')+'"/>').join('')+'</g>'
}
const companions={moon:{name:'Ay',draw:drawMoon}}
// Whoever does not study looks the same, on a break or away: dimmed and still.
const companion=(ms=0,status='idle',{round=false,risen=0,kind='moon'}={})=>{
 const step=stepOf(ms)
 return '<span class="mate '+(['studying','still'].includes(status)?status:'idle')+'" data-step="'+step+'" style="--t:-'+(Date.now()/1000%720).toFixed(1)+'s"><svg viewBox="-43 -43 86 86" aria-hidden="true">'+companions[kind].draw(step)+
  (round?'<g class="mate-round"><circle r="56"/><circle r="56" pathLength="1"/></g>':'')+'</svg>'+(risen?'<i class="mate-rise" style="animation-delay:-'+(Date.now()-risen)+'ms"></i>':'')+'</span>'
}
