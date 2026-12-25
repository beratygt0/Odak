/* The night sky behind Gruplar and the Moon that stands for every member.
   Both are painted once on the device; afterwards only CSS moves them. */
const fullTurn=Math.PI*2,hourMs=3600000
const randomFrom=seed=>()=>{seed=(seed+0x6D2B79F5)>>>0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}
const mix=(a,b,k)=>a+(b-a)*k,smooth=(a,b,x)=>{const k=Math.min(1,Math.max(0,(x-a)/(b-a)));return k*k*(3-2*k)}

/* Sky */
const skySize=1000
function skyScene(){
 const random=randomFrom(5)
 const stars=(n,alive)=>Array.from({length:n},(_,i)=>'<i style="left:'+(random()*100).toFixed(1)+'%;top:'+(random()*100).toFixed(1)+'%;--s:'+(.9+1.5*random()**5).toFixed(1)+'px;opacity:'+(.15+.6*random()**2).toFixed(2)+(alive?';animation-delay:-'+(i*.9).toFixed(1)+'s':'')+'"'+(alive?' class="alive"':'')+'></i>').join('')
 const layer=name=>'<canvas class="'+name+'" width="'+skySize+'" height="'+skySize+'"></canvas>'
 return '<div class="sky-stars">'+stars(110)+stars(14,true)+'</div><div class="sky-galaxy">'+layer('sky-outer')+layer('sky-inner')+'</div><b class="sky-comet"></b>'
}
// A spiral made of thousands of fine points: warm in the middle, cool at the rim.
function paintGalaxy(canvas,{seed,points,from,to,spread}){
 const pen=canvas.getContext?.('2d')
 if(!pen)return
 const haze=document.createElement('canvas'),soft=haze.getContext('2d'),small=.1
 haze.width=haze.height=skySize*small
 const random=randomFrom(seed),middle=skySize/2,bell=()=>(random()+random()+random()-1.5)/1.5
 pen.globalCompositeOperation=soft.globalCompositeOperation='lighter'
 soft.scale(small,small)
 for(let i=0;i<points;i++){
  const k=random()**.8,r=mix(from,to,k),arm=Math.floor(random()*2)*Math.PI+(random()<.2?Math.PI/2:0),a=arm+5.2*r**.62+bell()*spread*(1.2-.5*k),x=middle+(r+bell()*.03)*Math.cos(a)*middle,y=middle+(r+bell()*.03)*Math.sin(a)*middle
  const warm=1-smooth(.05,.55,r),fade=1-smooth(.62,.98,r)
  const tone=[mix(136,255,warm),mix(156,218,warm),mix(226,186,warm)].map(Math.round)
  // Every tenth point is a wide, faint one. Together they make the haze, drawn small
  // and stretched, which softens it.
  const wide=i%10===0,brush=wide?soft:pen
  brush.fillStyle='rgb('+tone+')';brush.globalAlpha=wide?.035*fade:(.1+.6*random()**3)*fade
  brush.beginPath();brush.arc(x,y,wide?14+34*random():.45+1.1*random()**5,0,fullTurn);brush.fill()
 }
 pen.globalAlpha=.8;pen.drawImage(haze,0,0,skySize,skySize)
 if(from<.1){
  const glow=pen.createRadialGradient(middle,middle,0,middle,middle,middle*.34)
  ;[[0,'.7'],[.1,'.36'],[.35,'.12'],[1,'0']].forEach(([at,alpha])=>glow.addColorStop(at,'rgba(255,222,190,'+alpha+')'))
  pen.globalAlpha=1;pen.fillStyle=glow;pen.fillRect(0,0,skySize,skySize)
 }
}
function paintSky(){
 const sky=$('#sky')
 if(!sky||sky.innerHTML)return
 sky.innerHTML=skyScene()
 const [outer,inner]=sky.querySelectorAll?.('canvas')||[]
 if(!inner)return
 paintGalaxy(outer,{seed:3,points:9000,from:.16,to:1,spread:.62})
 paintGalaxy(inner,{seed:8,points:6500,from:.02,to:.6,spread:.75})
 paintMoon()
}

/* Moon */
// The brightness of one point of the near side, 0 to 1. x and y run from -1 to 1.
function moonSurface(seed){
 const random=randomFrom(seed),grid=Array.from({length:4096},random),cell=(x,y,z)=>grid[(x&15)<<8|(y&15)<<4|z&15]
 const noise=(x,y,z)=>{
  const i=Math.floor(x),j=Math.floor(y),k=Math.floor(z),u=smooth(0,1,x-i),v=smooth(0,1,y-j),w=smooth(0,1,z-k)
  const side=n=>mix(mix(cell(i,j,n),cell(i+1,j,n),u),mix(cell(i,j+1,n),cell(i+1,j+1,n),u),v)
  return mix(side(k),side(k+1),w)
 }
 const layers=(p,scale,n)=>{let value=0,weight=.5,total=0;for(let i=0;i<n;i++){value+=weight*noise(p[0]*scale+7*i,p[1]*scale+3,p[2]*scale+5);total+=weight;weight/=2;scale*=2.1}return value/total}
 const craters=Array.from({length:30},()=>{
  const r=.96*Math.sqrt(random()),a=random()*fullTurn,x=r*Math.cos(a),y=r*Math.sin(a)
  return [x,y,Math.sqrt(1-r*r),.03+.1*random()**3]
 })
 return (x,y)=>{
  if(x*x+y*y>1.03)return 0
  const z=Math.sqrt(Math.max(0,1-x*x-y*y)),p=[x,y,z]
  let ground=.86-.34*smooth(.47,.66,layers(p,1.7,3))+.16*(layers(p,8,3)-.5)
  for(const [u,v,w,size] of craters){
   const dx=x-u,dy=y-v,reach=size*1.35
   if(dx>reach||dx<-reach||dy>reach||dy<-reach)continue
   const far=Math.hypot(dx,dy,z-w)/size
   if(far<1.35)ground+=(far<1?-.05-.16*(dx+dy)/size*far:.09*(1.35-far)/.35)*(1-smooth(1.1,1.35,far))
  }
  // Light from the upper left, with a soft edge towards the night side.
  return Math.min(1,Math.max(0,ground*(.2+.95*Math.max(0,-.42*x-.46*y+.78*z)**.7)))
 }
}
function paintMoon(size=320){
 const canvas=document.createElement('canvas'),pen=canvas.getContext?.('2d')
 if(!pen)return
 canvas.width=canvas.height=size
 const image=pen.createImageData(size,size),light=moonSurface(21)
 for(let i=0;i<size*size;i++){
  const value=255*light((i%size+.5)/size*2-1,(Math.floor(i/size)+.5)/size*2-1)
  image.data.set([value,value*.985,value*.955,255],i*4)
 }
 pen.putImageData(image,0,0)
 document.documentElement.style.setProperty('--moon','url('+canvas.toDataURL('image/jpeg',.9)+')')
}
// Everybody has the same Moon. Each hour studied today takes it one step further:
// from pale (0) to dazzling (10). What a step adds is listed here; the light itself
// follows --l in groups.css. Another body or picture can take the place of the face.
const moonSteps=10,moonParts=[[2,'halo'],[4,'ring'],[6,'dust'],[7,'rays'],[9,'flare']]
const moonLevel=ms=>Math.min(moonSteps,Math.floor(ms/hourMs))
const moon=(ms=0,status='idle',{round=false,risen=0}={})=>{
 const level=moonLevel(ms)
 return '<span class="moon '+status+'" data-level="'+level+'" style="--l:'+level+';--t:-'+(Date.now()/1000%720).toFixed(1)+'s">'+
  moonParts.filter(([from])=>level>=from).map(([,name])=>'<i class="moon-'+name+'"></i>').join('')+'<i class="moon-face"></i>'+
  (round?'<svg class="moon-round" viewBox="-50 -50 100 100" aria-hidden="true"><circle r="48"/><circle r="48" pathLength="1"/></svg>':'')+(risen?'<i class="moon-rise" style="animation-delay:-'+(Date.now()-risen)+'ms"></i>':'')+'</span>'
}
