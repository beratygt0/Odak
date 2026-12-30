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
const splitLine=[[4.5,-20],[-3,-11],[4.5,-2],[-4,6],[3.5,15],[-1.5,23],[1,30]]
const moonSplit=splitLine.map(([x,y])=>'L'+x+(y<0?'':' ')+y).join('')
const splitBody=(tone,insides,behind=['',''])=>insides.map((inside,right)=>'<g transform="rotate('+(right?7:-7)+' 0 30)">'+behind[right]+'<path d="M-2-29.9'+moonSplit+'A30 30 0 '+(right?'1 0':'0 1')+'-2-29.9Z" fill="'+tone+'"/>'+inside+'</g>').join('')
const restMoon=()=>splitBody('#a9adc6',[[[-14,-9,7],[-16,11,3.4],[-7,20,2.4]],[[13,6,5.4],[12,-15,3.6]]].map(craters=>'<g fill="#7d809f">'+craters.map(([x,y,r])=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'"/>').join('')+'</g>'))
const mateStars=[[39,-24],[-41,17],[31,36],[-27,40],[-47,-9],[8,47]]
const mateSizes=[.76,.82,.88,.94,1]
const starsOf=(step,stars)=>'<g fill="#fff3cf">'+stars.slice(0,[0,1,2,3,3,3,4,5,6][step]).map(([x,y],i)=>'<path class="mate-star" style="animation-delay:-'+(i*1.3).toFixed(1)+'s" d="'+starShape+'" transform="translate('+x+' '+y+')'+(i%2?' scale(.75)':'')+'"/>').join('')+'</g>'
const mateGlow=(step,tone)=>step<4?'':'<g class="mate-glow">'+[[[35,.13]],[[36,.14]],[[41,.1],[36,.17]],[[45,.12],[37,.24]],[[54,.09],[46,.17],[38,.36]]][step-4].map(([r,opacity])=>'<circle r="'+r+'" fill="'+tone+'" opacity="'+opacity+'"/>').join('')+'</g>'
const mateOrbit=around=>'<g class="mate-orbit"><circle r="47" fill="none" stroke="#ffffff30" stroke-width="1" stroke-dasharray="1.5 5" stroke-linecap="round"/>'+around.map((shape,i)=>'<g transform="translate('+['47 0','-47 0','0 47','0-47'][i]+')">'+shape+'</g>').join('')+'</g>'
// Stands on the edge, turned away from the top.
const onEdge=(turn,shape,r=29.5)=>'<g transform="rotate('+turn+') translate(0-'+r+')">'+shape+'</g>'
const alien=(turn,skin,extra='')=>'<g transform="rotate('+turn+') translate(0-29.5)"><g class="mate-visitor"><path d="M-3.4 1Q-4-7 0-7T3.4 1Z" fill="'+skin+'"/><path d="M0-13V-17M3.2-4.6L7-8" stroke="'+skin+'" stroke-width="1.5" stroke-linecap="round"/><circle cy="-17.6" r="1.5" fill="'+skin+'"/><ellipse cy="-9.6" rx="5.6" ry="4.6" fill="'+skin+'"/><g fill="#23213f"><ellipse cx="-2.2" cy="-9.4" rx="1.3" ry="1.8"/><ellipse cx="2.2" cy="-9.4" rx="1.3" ry="1.8"/></g></g></g>'
// The body grows for four hours; from the fifth on something of `around` circles it, from the
// sixth on something of `stand` is on its edge and at the eighth `float` hovers beside it.
const drawMate=(step,glow,body,{around,stand=[],float='',stars=mateStars})=>mateGlow(step,glow)+(step<5?'<g class="mate-body"><g transform="scale('+mateSizes[step]+')">'+body+'</g></g>':
 mateOrbit(around.slice(0,step-4))+'<g class="mate-body">'+stand.slice(0,step-5).join('')+body+'</g>'+(step>7?float:''))+starsOf(step,stars)
const floating=shape=>'<g transform="translate(-36-37)"><g class="mate-saucer">'+shape+'</g></g>'
function drawMoon(step){
 const tone=moonTones[step],shade=mixTone(tone,'#565080',.27)
 const satellite='<g transform="rotate(-24)"><path d="M-9-2.2H-3.4V2.2H-9ZM3.4-2.2H9V2.2H3.4Z" fill="#7fb2ff"/><rect x="-2.6" y="-3.2" width="5.2" height="6.4" rx="1.4" fill="#eef1ff"/></g>'
 const rocket='<path d="M0-8Q4.4-3 3.4 4H-3.4Q-4.4-3 0-8Z" fill="#f4f2ff"/><path d="M-3.2 1L-6 6L-3 4.4ZM3.2 1L6 6L3 4.4Z" fill="#ff8fa8"/><circle cy="-1.6" r="1.6" fill="#6f7ff0"/><path d="M-2 4.6H2L0 10Z" fill="#ffc46b"/>'
 const flag=onEdge(-24,'<path d="M0 1V-13" stroke="#eef1ff" stroke-width="1.5" stroke-linecap="round"/><path d="M.6-13H10L7.4-10L10-7H.6Z" fill="#ff8fa8"/>')
 const saucer=floating('<path d="M-5 0Q-5-7 0-7T5 0Z" fill="#c9e4ff"/><ellipse rx="11" ry="3.6" cy="1" fill="#8d9bff"/><g fill="#fff3bf"><circle cx="-6" cy="1.2" r="1"/><circle cy="2" r="1"/><circle cx="6" cy="1.2" r="1"/></g>')
 return drawMate(step,tone,moonDisc(tone,shade,step+1),{around:[satellite,rocket],stand:[flag,alien(14,'#8fe3a8'),alien(52,'#d0a8ff')],float:saucer})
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
 const moon='<circle r="6" fill="#e6e2ee"/><g fill="#b9b4cd"><circle cx="-2" cy="-1.5" r="1.5"/><circle cx="1.9" cy="1.6" r="1.2"/></g>'
 const plane='<path d="M0-9Q1.9-7 1.9-3L9 2.4V4.8L1.9 2.8V6.2L4.2 8.2V9.8L0 8.7L-4.2 9.8V8.2L-1.9 6.2V2.8L-9 4.8V2.4L-1.9-3Q-1.9-7 0-9Z" fill="#f4f2ff"/>'
 const city=onEdge(5,'<path d="M-8 1.5V-7H-3.2V-14H2.2V-9.5H7.5V1.5Z" fill="#e3e8ff"/><path d="M-6.3-4.5H-4.9M-1.5-11.3H.4M-1.5-7.8H.4M-1.5-4.3H.4M4-6.5H5.7M4-3.3H5.7" stroke="#f0a04b" stroke-width="1.5"/>')
 const mill=onEdge(34,'<path d="M0 1.5V-14" stroke="#f4f2ff" stroke-width="1.7"/><g transform="translate(0-14)"><g class="mate-mill" fill="#f4f2ff">'+[20,140,260].map(turn=>'<path transform="rotate('+turn+')" d="M0 0Q2.6-4 .3-9.5Q-1-5 0 0Z"/>').join('')+'</g><circle r="1.5" fill="#ff8fa8"/></g>')
 const balloon='<g transform="translate(-35-37)"><g class="mate-saucer"><path d="M-7.5-3A7.5 7.5 0 0 1 7.5-3Q7 2 2 6.5H-2Q-7 2-7.5-3Z" fill="#ff8fa8"/><path d="M-2.8-3Q-2.8-9 0-10.5Q2.8-9 2.8-3Q2.6 2 .8 6.5H-.8Q-2.6 2-2.8-3Z" fill="#fff3cf"/><path d="M-1.8 6.5L-1.5 9M1.8 6.5L1.5 9" stroke="#e9e6f7" stroke-width=".7"/><rect x="-2.2" y="8.8" width="4.4" height="3.4" rx=".8" fill="#c98f5f"/></g></g>'
 return drawMate(step,'#8fd2ff',world,{around:[moon,plane],stand:[tree(-32)+tree(-20),city,mill],float:balloon})
}
const restEarth=()=>splitBody('#8799bd',earthHalves.map(half=>'<path fill="#abc0b4" d="'+half+'"/>'))
// The planets share a few parts. A stripe runs across the whole disc, half of one ends at
// the zigzag of a split planet; lean tilts it.
const discEnd=y=>+Math.sqrt(900-y*y).toFixed(1)
const stripe=(top,low,fill,bend=3)=>'<path fill="'+fill+'" d="M-'+discEnd(top)+' '+top+'Q0 '+(top+2*bend)+' '+discEnd(top)+' '+top+'A30 30 0 0 1 '+discEnd(low)+' '+low+'Q0 '+(low+2*bend)+'-'+discEnd(low)+' '+low+'A30 30 0 0 1-'+discEnd(top)+' '+top+'Z"/>'
const splitAt=y=>{const i=Math.max(1,splitLine.findIndex(point=>point[1]>=y)),[[a,b],[c,d]]=splitLine.slice(i-1,i+1);return +(a+(c-a)*(y-b)/(d-b)).toFixed(1)}
const halfStripe=(right,top,low,fill,lean=0)=>{
 const side=right?1:-1,edge=y=>(side*discEnd(y)+.4).toFixed(1)+' '+y,[a,b]=[top,low].map(y=>y+side*lean)
 return '<path fill="'+fill+'" d="M'+edge(a)+'A30 30 0 0 '+(right?1:0)+' '+edge(b)+'L'+[[splitAt(low),low],...splitLine.filter(([,y])=>y>top&&y<low).reverse(),[splitAt(top),top]].map(point=>point.join(' ')).join('L')+'Z"/>'
}
const discShade=tone=>'<path fill="'+tone+'" opacity=".24" d="M23-19.3A30 30 0 0 1-15 26A33 33 0 0 0 23-19.3Z"/>'
const discEdge=tone=>'<circle r="29.4" fill="none" stroke="'+tone+'" stroke-width="1.2" opacity=".45"/>'
// Saturn gets another ring in each of the first hours. A ring lies whole behind the
// planet and its front half once more before it; from the sixth hour a train runs there.
const ringSizes=[[47.5,41],[39.4,35.6],[53.6,49],[57,55.4]],ringFlat=.3
const ringArc=(r,sweep,to)=>'A'+r+' '+(r*ringFlat).toFixed(1)+' 0 0 '+sweep+' '+to
const ringWhole=([out,low],tone)=>'<path fill-rule="evenodd" fill="'+tone+'" d="'+[out,low].map(r=>'M-'+r+' 0'+ringArc(r,1,r+' 0')+ringArc(r,1,'-'+r+' 0')+'Z').join('')+'"/>'
const ringFront=([out,low],tone)=>'<path fill="'+tone+'" d="M-'+out+' 0'+ringArc(out,0,out+' 0')+'H'+low+ringArc(low,1,'-'+low+' 0')+'Z"/>'
const tilted=shape=>'<g transform="rotate(-17)">'+shape+'</g>'
const ringStars=[[32,-33],[-36,28],[38,28],[-17,45],[-49,1],[19,44]]
function drawSaturn(step){
 const share=step/lastStep,mix=(a,b)=>mixTone(a,b,share),tone=mix('#b795a2','#f9c98d'),band=mix('#a07f95','#ea9d68'),light=mix('#c9adb4','#ffe8bf')
 const tones=[mix('#b9adc6','#ffeccb'),mix('#8d7f9f','#c99a8c'),mix('#a497b6','#efbd9b'),mix('#cbc3d6','#fff6de')],rings=ringSizes.slice(0,step+1)
 const wagon='<rect x="-4" y="-6.4" width="8" height="5.6" rx="1.4" fill="#f4f2ff"/><path d="M-2.6-4.2H-.8M.8-4.2H2.6" stroke="#6f7ff0" stroke-width="1.9"/>'
 const engine='<path d="M-4-.8V-6.4H.6Q4.6-5.8 5.8-.8Z" fill="#ff8fa8"/><path d="M.4-4.4H2.8" stroke="#fff3cf" stroke-width="1.8"/>'
 const train=[wagon,wagon,wagon,engine].map((car,i)=>{const at=(82-i*12.4)*Math.PI/180,x=44.5*Math.cos(at),y=44.5*ringFlat*Math.sin(at);return '<g transform="translate('+x.toFixed(1)+' '+y.toFixed(1)+') rotate('+(Math.atan(-ringFlat/Math.tan(at))*180/Math.PI).toFixed(1)+')">'+car+'</g>'}).join('')
 const body=tilted(rings.map((ring,i)=>ringWhole(ring,tones[i])).join('')+'<circle r="30" fill="'+tone+'"/>'+
  stripe(-20,-14,light)+(step>0?stripe(-8.5,-2.5,band):'')+(step>1?stripe(2,5,light):'')+stripe(17,22,band)+
  (step>2?'<path fill="'+band+'" d="M-7.6-25L-4-27.2H4L7.6-25L4-22.8H-4Z"/>':'')+
  '<path fill="#5b3350" opacity=".26" d="M-29.7 4.4Q0 23 29.7 4.4A30 30 0 0 1 28.6 9Q0 27-28.6 9A30 30 0 0 1-29.7 4.4Z"/>')+discShade('#5b3350')+
  tilted(rings.map((ring,i)=>ringFront(ring,tones[i])).join('')+(step>3?'<g fill="#fff">'+[[-44,5.4],[43,6],[-52,2.6],[28,-12.4],[-33,-11],[50.6,-3.4]].map(([x,y])=>'<circle cx="'+x+'" cy="'+y+'" r=".95"/>').join('')+'</g>':'')+(step>5?train:''))
 const dome=onEdge(9,'<path d="M-6 2V-5H6V2Z" fill="#cfd3ee"/><path d="M1-8L8-14" stroke="#7f8ad6" stroke-width="3"/><path d="M-6-5A6 6 0 0 1 6-5Z" fill="#f4f2ff"/><path d="M-1.6 2V-2.4H1.6V2" fill="#f0a04b"/>',23)
 const titan='<circle r="7.4" fill="#ffc46b" opacity=".3"/><circle r="5.8" fill="#f2ab55"/><path d="M-5.2-2.5H5.2M-5.6 1.4H5.6" stroke="#d98a3d" stroke-width="1.3"/>'
 const probe='<path d="M0 2L8.4 8.6M0 2L-7.4 8" stroke="#cfd3ee" stroke-width="1.1"/><rect x="-2.6" y="-1" width="5.2" height="7" rx="1" fill="#e9b85c"/><path d="M-7-5.4Q0 3 7-5.4Z" fill="#f4f2ff"/><path d="M0-4V-8.4" stroke="#f4f2ff"/><circle cy="-8.6" r="1.1" fill="#ff8fa8"/>'
 const astronaut=floating('<rect x="-5" y="-4" width="10" height="9" rx="2.4" fill="#aab0d6"/><path d="M-3.4 0L-7.6-3.4M3.4 0L7.4 2M-1.8 5L-3.4 10M1.8 5L4 9.4" stroke="#f4f2ff" stroke-width="3" stroke-linecap="round"/><rect x="-3.7" y="-2.4" width="7.4" height="8.4" rx="2.6" fill="#f4f2ff"/><circle cy="-6.6" r="4.9" fill="#f4f2ff"/><rect x="-3.1" y="-9" width="7" height="4.8" rx="2.3" fill="#3a3f86"/><path d="M.6-7.7H2.2" stroke="#a9d2ff" stroke-width="1.2" stroke-linecap="round"/><path d="M-1.4 1.6H1.4" stroke="#ff8fa8" stroke-width="1.6"/>')
 return drawMate(step,'#ffd9a0',(step>6?dome:'')+'<g transform="scale(.78)">'+body+'</g>',{around:[titan,probe],float:astronaut,stars:ringStars})
}
const restSaturn=()=>{
 const half=(right,behind)=>tilted('<g transform="scale('+(right?1:-1)+' 1)">'+[[[47.5,41],'#b3a9bf'],[[53.6,49],'#978da8']].map(([[out,low],tone])=>{
  const [a,b]=[out,low].map(r=>(r*ringFlat).toFixed(1));return '<path fill="'+tone+'" d="'+(behind?'M0-'+a+ringArc(out,1,'0 '+a)+'V'+b+ringArc(low,0,'0-'+b):'M'+out+' 0'+ringArc(out,1,'0 '+a)+'V'+b+ringArc(low,0,low+' 0'))+'Z"/>'}).join('')+'</g>')
 return '<g transform="scale(.78)">'+splitBody('#b8a3a4',[0,1].map(right=>halfStripe(right,-17,-11,'#cdbbb6',-6)+halfStripe(right,-4,2,'#9c8592',-6)+halfStripe(right,19,23,'#9c8592',-3)+half(right)),[0,1].map(right=>half(right,true)))+'</g>'
}
// Mars turns from a dusty ball into a place to live. Olympus and the canyon are where they are.
const marsSouth='M-27.4 12.3Q-21 8.6-14 11Q-8 12.6-3.4 9.4Q2 5.4 8.4 7.6Q15 9.6 20 6.4Q25 3.6 29.5 5.4A30 30 0 0 1 24.6 17.2Q19 19.4 13 16.6Q7 14.4 1.4 18Q-5 22-12 19Q-18 16.4-25.6 15.6A30 30 0 0 1-27.4 12.3Z'
const marsCanyon='M-10 2.6Q-5.4-.2-1 .8Q1.4-3 6-2.2Q8.6-5.4 13-4.6Q16.6-8.4 25-10.2Q21.6-6 17.6-4.4Q15-.4 10.4-1Q7.6 2 3.2 1.2Q-1.6 4-10 2.6Z'
function drawMars(step){
 const share=step/lastStep,tone=mixTone('#ab8590','#f26b42',share),dark=mixTone(tone,'#6b1f33',.32),light=mixTone(tone,'#ffd9a8',.4)
 const hole=(x,y,r)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'"/>'
 const body='<circle r="30" fill="'+tone+'"/><path fill="'+dark+'" d="'+marsSouth+'M-1-19.6Q4-23.6 10.6-21.4Q17-18.4 14.6-14.4Q11.6-11.4 7.4-13.6Q-2-14.4-1-19.6Z"/>'+
  '<g fill="'+light+'">'+hole(-17.6,-9.6,5.2)+(step>1?hole(-9.4,-4.4,1.9)+hole(-12.6,-.4,1.9)+hole(-15.8,3.6,1.9):'')+'</g><g fill="'+dark+'">'+hole(-17.6,-9.6,2)+(step>1?hole(-7.4,-14.6,1.5)+hole(4.6,24,2.2)+hole(23,2.6,1.3):'')+'</g>'+
  (step>0?'<path fill="'+mixTone(dark,'#3d1026',.38)+'" d="'+marsCanyon+'"/>':'')+
  (step>2?'<path fill="#fff6ef" d="M-11-27.9A30 30 0 0 1 11-27.9Q7.4-24.4 3-25.4Q-.8-22.8-4.2-24.9Q-8.6-24.4-11-27.9ZM-6 29.4A30 30 0 0 0 6.5 29.3Q3 27-.5 27.6Q-4 27-6 29.4Z"/>':'')+
  discShade('#4a1030')+discEdge('#ffd9c0')+
  (step>3?'<path fill="none" stroke="#ffe3c6" stroke-width="2.4" stroke-linecap="round" opacity=".75" d="M-27 6.4Q-21 9.4-14.6 8.8M-19.4 23Q-14 25.4-8.6 25.4M9.6 12.6Q16.6 13 22.6 10.2M-3.6-8.4Q1-7.4 6-8.6"/>':'')
 const rover=onEdge(-27,'<path d="M-5-2L-1.6-5H4.6L5.4-2" fill="none" stroke="#b9bfdc" stroke-width="1.2"/><g fill="#332a48"><circle cx="-5.4" cy="-1.4" r="2.1"/><circle cy="-1.4" r="2.1"/><circle cx="5.4" cy="-1.4" r="2.1"/></g><rect x="-6.4" y="-8" width="12" height="4" rx="1" fill="#f4f2ff"/><path d="M3.4-8V-13" stroke="#f4f2ff" stroke-width="1.5"/><rect x=".8" y="-15.4" width="5.4" height="3.2" rx="1" fill="#f4f2ff"/><circle cx="4.4" cy="-13.8" r=".9" fill="#4d8dff"/><path d="M-6-7L-9-10.4" stroke="#b9bfdc" stroke-width="2"/>')
 const house=onEdge(8,'<path d="M-9.5 1A9.5 9.5 0 0 1 9.5 1Z" fill="#bfeaff" opacity=".42"/><path d="M-3.6 1V-2M3 1V-1" stroke="#b98a63" stroke-width="1.4"/><path d="M-6.4-1L-3.6-7L-.8-1ZM.4 0L3-5L5.6 0Z" fill="#57c97b"/><path d="M-9.5 1A9.5 9.5 0 0 1 9.5 1M0-8.5V1" fill="none" stroke="#e9f8ff"/><path d="M-10.4 1.2H10.4" stroke="#f4f2ff" stroke-width="2.4"/>')
 const ship=onEdge(40,'<path d="M-3.4-5L-6.8 1.5H-3ZM3.4-5L6.8 1.5H3Z" fill="#8f96c4"/><path d="M0-21Q4-16 4-9V1H-4V-9Q-4-16 0-21Z" fill="#f4f2ff"/><path d="M0-21Q4-16 4-9V1H1V-9Q1-16 0-21Z" fill="#c8cdea"/><circle cy="-11" r="1.6" fill="#4d8dff"/>')
 const phobos='<path d="M-6-1Q-6-5-1.5-5Q3-5.6 5.6-2.4Q7 1 4.4 3.8Q1 5.8-2.6 4.6Q-6 3.6-6-1Z" fill="#c9b3ad"/><circle cx="-2.4" cy="-.8" r="2.1" fill="#9a8280"/><circle cx="2.6" cy="1.4" r="1.1" fill="#9a8280"/>'
 const deimos='<path d="M-4.4 0Q-4-3.6 0-3.6Q4.2-3.6 4.4 0Q4 3.4 0 3.4Q-4.4 3.4-4.4 0Z" fill="#dcc8bd"/><circle cx="1.2" cy="-.6" r="1.1" fill="#ae9890"/>'
 const copter=floating('<path d="M-2 3L-6 8M2 3L6 8" stroke="#cfd3ee"/><rect x="-3" y="-2" width="6" height="5.4" rx="1.2" fill="#e9b85c"/><path d="M0-2V-8.4" stroke="#cfd3ee" stroke-width="1.2"/><rect x="-2.6" y="-9.6" width="5.2" height="1.6" rx=".6" fill="#5570c9"/><g class="mate-rotor"><path d="M-11-6.6H11M-11-4.2H11" stroke="#f4f2ff" stroke-width="1.3" stroke-linecap="round"/></g>')
 return drawMate(step,'#ffb08f',body,{around:[phobos,deimos],stand:[rover,house,ship],float:copter})
}
const restMars=()=>splitBody('#b0868b',[0,1].map(right=>halfStripe(right,8,17,'#8a6072',right?-2:-3)+(right?
 '<path fill="#e3d4d6" d="M-2-29.9A30 30 0 0 1 11.8-27.6Q7.6-24.2 3-25.2L1.1-25.2Z"/><path fill="#8a6072" d="M7-20Q12-22.6 16-18.6Q18-14.6 14.6-13Q8.6-12 6.4-15.4Q5.6-18 7-20Z"/><path fill="#6f4a60" d="M4.9-2.2Q8.6-5.4 13-4.6Q16.6-8.4 25-10.2Q21.6-6 17.6-4.4Q15-.4 10.4-1Q7.6 2 3.2 1.2L2.8-.4Z"/>':
 '<path fill="#e3d4d6" d="M-2-29.9L.8-25.6Q-2-23.4-4.8-24.7Q-9-24-11-27.7A30 30 0 0 1-2-29.9Z"/><g fill="#cbabab"><circle cx="-17" cy="-9.6" r="5.2"/><circle cx="-8.6" cy="-4" r="1.9"/><circle cx="-12" r="1.9"/></g><circle cx="-17" cy="-9.6" r="2" fill="#8a6072"/>')))
// Neptune is the sea among the planets: storms and clouds first, then a boat, diamonds,
// the trident of its namesake and a whale.
function drawNeptune(step){
 const share=step/lastStep,mix=(a,b)=>mixTone(a,b,share),tone=mix('#8f9fc6','#4aa8ff'),deep=mix('#7f8fbb','#2f7df0'),light=mix('#a6b4d3','#8fd6ff'),storm=mixTone(deep,'#1c2f8f',.5)
 const cloud=(d,width)=>'<path fill="none" stroke="#f2fbff" stroke-width="'+width+'" stroke-linecap="round" d="'+d+'"/>'
 const body='<g transform="rotate(16)"><circle r="30" fill="'+tone+'"/>'+stripe(-29,-20,deep,2)+stripe(-13,-9,light)+stripe(6,14,deep)+stripe(22,26,light,2)+
  (step>0?'<path fill="'+storm+'" d="M-17 1Q-12-4.6-3-3.6Q5-2.4 4.4 1.4Q2 5.6-7 5.4Q-16 5-17 1Z"/>':'')+
  (step>1?'<ellipse cx="14" cy="17.4" rx="4.4" ry="2.2" fill="'+storm+'"/>':'')+
  (step>2?cloud('M-15 7.6Q-7 10 2 7.6M9-6.4Q15-6 21-8M-20-13Q-14-11-8-11.4',2):'')+
  (step>3?cloud('M-3-18.6Q4-17.6 10-19M8 11.4Q15 11.6 21 9.6M-14 19.4Q-9 21-3 20.6',1.7):'')+'</g>'+discShade('#12206e')+discEdge('#dff4ff')
 const boat=onEdge(-23,'<path d="M0-3V-17" stroke="#f4f2ff" stroke-width="1.3"/><path d="M1.2-16.4L8-4.6H1.2Z" fill="#fff3cf"/><path d="M-1.2-13.4V-4.6H-6.4Z" fill="#ff8fa8"/><path d="M-8.4-3.4H8.8L5.6 1.4H-5.4Z" fill="#f4f2ff"/>')
 const gem=(x,turn,size)=>'<g transform="translate('+x+' 1) rotate('+turn+') scale('+size+')"><path d="M0 1L-3.6-7L0-12.4Z" fill="#f2fdff"/><path d="M0 1L3.6-7L0-12.4Z" fill="#a9e4ff"/></g>'
 const gems=onEdge(10,gem(-5,-22,.8)+gem(5.4,24,.72)+gem(0,0,1.15))
 const trident=onEdge(41,'<path d="M0 1V-17M-5.4-15V-12.6Q-5.4-8.4 0-8.4T5.4-12.6V-15" fill="none" stroke="#ffd777" stroke-width="1.8" stroke-linecap="round"/><path d="M0-21L2.2-16.4H-2.2ZM-5.4-18.4L-3.6-14.4H-7.2ZM5.4-18.4L7.2-14.4H3.6Z" fill="#ffd777"/>')
 const triton='<circle r="6" fill="#f3dcdf"/><path d="M-5.6 2.2Q0 5.4 5.6 2.2A6 6 0 0 1-5.6 2.2Z" fill="#cfa9b8"/><circle cx="-1.6" cy="-1.8" r="1.2" fill="#dcbcc8"/>'
 const voyager='<path d="M0 1L9 5.4M0 1L-8 6.4" stroke="#cfd3ee" stroke-width="1.1"/><circle cx="-8" cy="6.4" r="1.4" fill="#e9b85c"/><rect x="-3" y="-.6" width="6" height="4" rx=".8" fill="#e9b85c"/><path d="M-7.4-6Q0 4 7.4-6Z" fill="#f4f2ff"/><path d="M-3-3.4L0-9L3-3.4" fill="none" stroke="#f4f2ff" stroke-width=".9"/>'
 const whale=floating('<g transform="translate(-3-1) scale(.9)"><path d="M-14 2.4Q-13-3-5-4.6Q3-5.4 8.4-1.4Q11.6-.6 13.2-5Q9.6-6 8-9.6Q12.4-9.6 14.6-7Q16.4-10.4 20.8-11Q20-7.2 16.4-5Q15.6 1 10 3.6Q3 7-5 6.6Q-12.6 6.6-14 2.4Z" fill="#7b8cff"/><path d="M-14 2.4Q-6 4 1.6 2.4Q-.4 6-5 6.6Q-12.6 6.6-14 2.4Z" fill="#dfe5ff"/><path d="M-9.4 4.6H-3.6M-7.6 5.9H-4.4" stroke="#aab6f5" stroke-width=".6"/><path d="M-3.4 2.6Q-3.4 8.6 3.4 12.4Q4 6.6 .6 2.2Z" fill="#5666dd"/></g>')
 return drawMate(step,'#9fdcff',body,{around:[triton,voyager],stand:[boat,gems,trident],float:whale})
}
const restNeptune=()=>splitBody('#8a9cc4',[0,1].map(right=>halfStripe(right,-22,-17,'#a3b3d4',5)+halfStripe(right,8,16,'#7284b4',7)+(right?'<ellipse cx="14" cy="23" rx="4" ry="2" transform="rotate(16 14 23)" fill="#5f70a6"/><path d="M10-4Q16-2 23-2.6" fill="none" stroke="#c9d6ea" stroke-width="2" stroke-linecap="round"/>':'<ellipse cx="-13" cy="-3" rx="8.4" ry="4" transform="rotate(12-13-3)" fill="#5f70a6"/><path d="M-18 4.4Q-12 7.4-7 7.4" fill="none" stroke="#c9d6ea" stroke-width="2" stroke-linecap="round"/>')))
// The Sun lights up: an ember at first, more and longer rays every hour, and from the
// fifth on its planets join it one by one.
const sunTones=['#a8596b','#bd6266','#cf6d5f','#df7a55','#ec894b','#f59741','#fba437','#ffb02f','#ffbb2b']
const sunSpots=[[-9,-6,3,2],[9,7,2.6,1.8],[-3.6,-9,1.4,1],[3.6,12.6,1.5,1.1],[13,-7,1.5,1.1]]
const sunRays=(turns,tone,long,short)=>'<path stroke="'+tone+'" stroke-width="3.6" stroke-linecap="round" d="'+turns.map(i=>{const x=Math.sin(i*Math.PI/6),y=-Math.cos(i*Math.PI/6),end=31+(i%2?short:long);return 'M'+(31*x).toFixed(1)+' '+(31*y).toFixed(1)+'L'+(end*x).toFixed(1)+' '+(end*y).toFixed(1)}).join('')+'"/>'
function drawSun(step){
 const tone=sunTones[step],turns=Array.from({length:12},(_,i)=>i).filter(i=>i%([12,3,2][step]||1)===0)
 const body=(step>0?'<g class="mate-rays">'+sunRays(turns,mixTone(tone,'#ffd15c',.35),3+step*.75,1+step*.5)+'</g>':'')+
  '<circle r="28.4" fill="'+tone+'" opacity=".3"/><circle r="24.6" fill="'+tone+'"/><circle r="19.6" cx="-1" cy="-1" fill="'+mixTone(tone,'#ffe27a',.3)+'"/><circle r="13.6" cx="-2" cy="-2" fill="'+mixTone(tone,'#ffe995',.55)+'"/>'+
  '<g fill="'+mixTone(tone,'#a02c2c',.4)+'">'+sunSpots.slice(0,step+1).map(([x,y,a,b])=>'<ellipse cx="'+x+'" cy="'+y+'" rx="'+a+'" ry="'+b+'"/>').join('')+'</g>'
 const mercury='<circle r="4.2" fill="#cdc5d3"/><circle cx="-1.2" cy="-1" r="1.1" fill="#9f97aa"/><circle cx="1.5" cy="1.2" r=".8" fill="#9f97aa"/>'
 const venus='<circle r="5.4" fill="#f4dcae"/><path d="M-5-1.6Q0 .4 5-1.8M-4.6 2Q0 4 4.6 1.8" fill="none" stroke="#d9b277" stroke-width="1.3"/>'
 const earth='<circle r="5.6" fill="#3f9cf5"/><path d="M-4.6-3.2Q-1.6-5.8 .6-4.4Q1.4-2-1-1.4Q-2 .8-4-.2ZM1.4 .4Q4.6-.4 5 1.4Q3.4 4.6 1.6 4.2Q.4 2 1.4 .4Z" fill="#6cd671"/>'
 const mars='<circle r="4.8" fill="#f0683f"/><path d="M-4.6 1Q-1 3 4.4 1.6A4.8 4.8 0 0 1-4.6 1Z" fill="#bd4636"/><circle cx="-.6" cy="-2" r="1" fill="#bd4636"/>'
 const comet=floating('<path d="M2 6.4Q-9 2-17.6-9Q-13-8-10.6-9Q-13-12.6-12.6-17Q-4-7 6.8-3.4Z" fill="#7cc4ff" opacity=".6"/><path d="M2.6 5Q-5 1.4-11.6-6.4Q-3-3.4 6-2.6Z" fill="#d3efff"/><circle cx="5" cy="1.6" r="4.8" fill="#f7fcff"/><circle cx="6.4" cy="2.8" r="1.2" fill="#bcdcf5"/>')
 return drawMate(step,'#ffbf4d',body,{around:[mercury,venus,earth,mars],float:comet})
}
const restSun=()=>'<g transform="scale(.8)">'+splitBody('#b59d82',[0,1].map(right=>'<g fill="#86705f">'+(right?'<ellipse cx="13" cy="8" rx="3.6" ry="2.4"/><ellipse cx="15" cy="-10" rx="2" ry="1.4"/>':'<ellipse cx="-14" cy="-7" rx="4" ry="2.6"/><ellipse cx="-9" cy="15" rx="2.2" ry="1.5"/>')+'</g>'),[0,1].map(right=>'<g transform="scale(1.18)">'+sunRays(right?[1,2,3,4,5]:[7,8,9,10,11],'#b59d82',3,1.8)+'</g>'))+'</g>'
const companions={moon:{name:'Ay',draw:drawMoon,rest:restMoon},earth:{name:'Dünya',draw:drawEarth,rest:restEarth},
 saturn:{name:'Satürn',draw:drawSaturn,rest:restSaturn},mars:{name:'Mars',draw:drawMars,rest:restMars},
 neptune:{name:'Neptün',draw:drawNeptune,rest:restNeptune},sun:{name:'Güneş',draw:drawSun,rest:restSun}}
// Whoever does not study looks the same, on a break or away and whatever the hours.
const companion=(ms=0,status='idle',{round=false,risen=0,kind='moon'}={})=>{
 const step=stepOf(ms),{draw,rest}=companions[kind]||companions.moon,split=!['studying','still'].includes(status)
 return '<span class="mate '+(split?'idle':status)+'" data-step="'+step+'" style="--t:-'+(Date.now()/1000%720).toFixed(1)+'s"><svg viewBox="-43 -43 86 86" aria-hidden="true">'+(split?rest():draw(step))+
  (round?'<g class="mate-round"><circle r="56"/><circle r="56" pathLength="1"/></g>':'')+'</svg>'+(risen?'<i class="mate-rise" style="animation-delay:-'+(Date.now()-risen)+'ms"></i>':'')+'</span>'
}
