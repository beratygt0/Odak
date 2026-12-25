/* Every group lives in a real galaxy. The group id alone picks the photograph and how
   it leans, so everyone sees a group at the same place. The photographs belong to
   ESA/Hubble and ESO (CC BY 4.0). They are cropped, turned face-on and faded at the
   rim; the page has to name their owners. */
const galaxyPhotos=[ // file, photograph, galaxy, distance in million light years, credit line
 ['m101','heic0602a','Messier 101',23,'European Space Agency & NASA; Acknowledgements: K.D. Kuntz (GSFC), F. Bresolin (University of Hawaii), J. Trauger (JPL), J. Mould (NOAO), Y.-H. Chu (University of Illinois, Urbana); Image processing: Davide De Martin (ESA/Hubble); CFHT image: Canada-France-Hawaii Telescope/J.-C. Cuillandre/Coelum; NOAO image: George Jacoby, Bruce Bohannan, Mark Hanna/NOAO'],
 ['n3147','heic1913c','NGC 3147',130,'ESA/Hubble & NASA, A. Riess et al.'],
 ['m51','heic0506a','Messier 51',25,'NASA, ESA, S. Beckwith (STScI), and The Hubble Heritage Team (STScI/AURA)'],
 ['n1232','eso9845d','NGC 1232',60,'ESO'],
 ['n5643','potw2450a','NGC 5643',40,'ESA/Hubble & NASA, A. Riess, D. Thilker, D. De Martin (ESA/Hubble), M. Zamani (ESA/Hubble)'],
 ['n6814','potw1619a','NGC 6814',75,'ESA/Hubble & NASA Acknowledgement: Judy Schmidt (Geckzilla)'],
 ['n4414','opo9925a','NGC 4414',60,'Hubble Heritage Team (AURA/STScI/NASA/ESA)'],
 ['m83','eso0825a','Messier 83',15,'ESO'],
 ['hoag','opo0221a','Hoag Nesnesi',550,'NASA/ESA and The Hubble Heritage Team (STScI/AURA)'],
 ['n1300','opo0501a','NGC 1300',60,'NASA, ESA, and The Hubble Heritage Team (STScI/AURA)'],
 ['n1309','potw2530a','NGC 1309',100,'ESA/Hubble & NASA, L. Galbany, S. Jha, K. Noll, A. Riess'],
 ['n1566','potw2344a','NGC 1566',60,'ESA/Hubble & NASA, D. Calzetti and the LEGUS team, R. Chandar'],
 ['n3596','potw2518a','NGC 3596',90,'ESA/Hubble & NASA, D. Thilker'],
 ['n3982','opo1036a','NGC 3982',68,'NASA, ESA, and the Hubble Heritage Team (STScI/AURA)'],
 ['m74','heic0719a','Messier 74',25,'NASA, ESA, and The Hubble Heritage (STScI/AURA)-ESA/Hubble Collaboration'],
 ['n5468','potw1948a','NGC 5468',130,'ESA/Hubble & NASA, A. Riess et al. Acknowledgements: Judy Schmidt (Geckzilla)']]
const skyPhoto=['sky','eso0932a','Samanyolu',0,'ESO/S. Brunier']
const photoPage=id=>(id.startsWith('eso')?'https://www.eso.org/public/images/':'https://esahubble.org/images/')+id+'/'
const fullTurn=Math.PI*2,noon=-Math.PI/2,hourMs=3600000
const galaxySpin=520 // seconds for one turn
const hashOf=text=>{let n=2166136261;for(const c of String(text))n=Math.imul(n^c.charCodeAt(0),16777619)>>>0;return n}
const randomFrom=seed=>()=>{seed=(seed+0x6D2B79F5)>>>0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}
function galaxyOf(groupId){
 const n=hashOf(groupId),[photo,,name,distance]=galaxyPhotos[n%galaxyPhotos.length]
 return {photo,name,distance,turn:(n>>>7)%galaxySpin,tilt:.56+((n>>>16)%15)/100,roll:((n>>>21)%45)-22}
}
// The angle comes from the clock. A redraw, the cover and the open group all agree.
const spinSeconds=turn=>(Date.now()/1000+turn)%galaxySpin

/* Covers */
// The more a group studied in the last seven days, the brighter it shines.
const galaxyLight=ms=>Math.min(1.08,.66+.16*Math.log10(1+ms/hourMs))
function galaxyCover(groupId,weekMs,small=false,people=[]){
 const {photo,turn,tilt,roll}=galaxyOf(groupId)
 return '<span class="galaxy" style="--light:'+galaxyLight(weekMs).toFixed(2)+'"><span class="galaxy-disc" style="transform:rotate('+roll+'deg) scaleY('+tilt.toFixed(2)+')"><img src="/galaxies/'+photo+(small?'-s':'')+'.webp" alt="" draggable="false" style="animation-delay:-'+spinSeconds(turn).toFixed(1)+'s"></span>'+galaxyRiders(people,tilt,roll)+'</span>'
}
// Radius of the i-th of n orbits, the longest session outside. Many people share.
const orbitRadius=(i,n)=>n<2?.9:i?.42+.42*((i-1)%7)/Math.max(1,Math.min(6,n-2)):.93
// Who studies now, at the same minute of the hour as inside the group.
function galaxyRiders(people,tilt,roll){
 if(!people.length)return ''
 const point=(r,part)=>{const a=noon+part*fullTurn;return (r*Math.cos(a)).toFixed(2)+' '+(r*Math.sin(a)).toFixed(2)}
 return '<svg viewBox="-100 -100 200 200" aria-hidden="true"><g transform="rotate('+roll+') scale(1 '+tilt.toFixed(2)+')">'+people.map(({tint,ms},i)=>{
  const r=orbitRadius(i,people.length)*89,part=Math.max(.004,ms/hourMs%1),arc=(from,to)=>'M'+point(r,from)+'A'+r.toFixed(2)+' '+r.toFixed(2)+' 0 '+(to-from>.5?1:0)+' 1 '+point(r,to)
  return '<g style="--tint:'+tint+'"><circle r="'+r.toFixed(2)+'"/>'+[[0,.4,.3],[.4,.75,.6],[.75,1,1]].map(([a,b,light])=>'<path d="'+arc(a*part,b*part)+'" opacity="'+light+'"/>').join('')+'<path class="head" d="M'+point(r,part)+'h0"/><path class="core" d="M'+point(r,part)+'h0"/></g>'
 }).join('')+'</g></svg>'
}

/* Sky: the Milky Way photograph with crisp stars over it, drawn once per size. */
function paintSky(){
 const canvas=$('#sky canvas'),w=window.innerWidth,h=window.innerHeight,scale=Math.min(2,window.devicePixelRatio||1)
 if(typeof canvas?.getContext!=='function'||canvas.width===Math.round(w*scale)&&canvas.height===Math.round(h*scale))return
 canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale)
 const ctx=canvas.getContext('2d'),random=randomFrom(7)
 ctx.scale(scale,scale)
 for(let i=0;i<w*h/1050;i++){
  const size=random()**7,x=random()*w,y=random()*h,warmth=random()
  ctx.globalAlpha=.16+.3*random()+size*.5
  ctx.fillStyle=warmth<.16?'#ffd9b0':warmth<.3?'#ffeedd':warmth<.62?'#ffffff':'#cfdcff'
  ctx.beginPath();ctx.arc(x,y,.32+size*1.05,0,fullTurn);ctx.fill()
 }
}

/* Stage: the open group. Everyone who studies travels on an orbit, one lap an hour.
   Every hour of the last seven days is a star in the colour of whoever studied it. */
const galaxyImages=new Map()
function galaxyImage(name){
 if(!galaxyImages.has(name)){
  const image=new Image
  image.src='/galaxies/'+name+'.webp'
  galaxyImages.set(name,image.decode().then(()=>image).catch(()=>{galaxyImages.delete(name);return null}))
 }
 return galaxyImages.get(name)
}
// Bright places of the photograph in random order, so the stars sit in its arms.
function brightSpots(image){
 const n=72,canvas=document.createElement('canvas')
 canvas.width=canvas.height=n
 const ctx=canvas.getContext('2d',{willReadFrequently:true})
 ctx.drawImage(image,0,0,n,n)
 const pixels=ctx.getImageData(0,0,n,n).data,random=randomFrom(11),taken=new Set(),spots=[]
 for(let i=0;i<30000&&spots.length<640;i++){
  const u=random()*2-1,v=random()*2-1,r=Math.hypot(u,v),cell=Math.floor(u*22)+' '+Math.floor(v*22)
  if(r>.88||r<.15||taken.has(cell))continue
  const at=(Math.floor((v+1)/2*n)*n+Math.floor((u+1)/2*n))*4,light=pixels[at+3]*Math.max(pixels[at],pixels[at+1],pixels[at+2])/65025
  if(random()<light*light*3+.008){taken.add(cell);spots.push([r,Math.atan2(v,u)])}
 }
 return spots
}
// How many hours one star stands for. Very large groups share the same sky.
const starHours=all=>[1,2,5,10,20,50,100,500].find(n=>all/n<=400)||1000
// A star is drawn once per colour and then only copied.
const starSprites=new Map()
function starSprite(tint){
 if(!starSprites.has(tint)){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=64
  const ctx=canvas.getContext('2d'),glow=ctx.createRadialGradient(32,32,0,32,32,32)
  for(const [at,alpha] of [[0,'cc'],[.3,'59'],[.62,'1c'],[1,'00']])glow.addColorStop(at,tint+alpha)
  ctx.fillStyle=glow;ctx.fillRect(0,0,64,64)
  for(const [r,color] of [[10,tint],[5,'#fff']]){ctx.fillStyle=color;ctx.beginPath();ctx.arc(32,32,r,0,fullTurn);ctx.fill()}
  starSprites.set(tint,canvas)
 }
 return starSprites.get(tint)
}
const stageFont=(weight,size)=>weight+' '+size+'px -apple-system,BlinkMacSystemFont,"Segoe UI",Arial,sans-serif'
const stageClock=ms=>digital(ms).replace(/^00:/,'').replace(/^0(\d:)/,'$1')
const easeOut=k=>1-(1-Math.min(1,Math.max(0,k)))**3
class GalaxyStage{
 constructor(open){
  this.canvas=document.createElement('canvas')
  this.ctx=this.canvas.getContext('2d')
  this.still=document.createElement('canvas')
  this.calm=matchMedia('(prefers-reduced-motion:reduce)').matches
  this.inView=true
  this.people=new Map();this.heads=new Map()
  this.stars=[];this.tips=new Map();this.sparks=[];this.rings=[];this.trails=[]
  this.canvas.addEventListener('pointermove',e=>{const id=this.hit(e);this.canvas.style.cursor=id?'pointer':'';this.highlight(id)})
  this.canvas.addEventListener('pointerleave',()=>this.highlight(''))
  this.canvas.addEventListener('click',e=>{const id=this.hit(e);if(id)open(id)})
  document.addEventListener('visibilitychange',()=>this.wake())
  new ResizeObserver(()=>{if(this.resize())this.paint(performance.now())}).observe(this.canvas)
  new IntersectionObserver(([entry])=>{this.inView=entry.isIntersecting;this.wake()}).observe(this.canvas)
 }
 // slot is the free area of the page; the canvas may reach beyond it.
 mount(slot,groupId,from){
  const fresh=this.groupId!==groupId
  slot.append(this.canvas)
  this.slot=slot
  if(fresh)this.load(groupId,from)
  this.resize()
 }
 load(groupId,from){
  const galaxy=galaxyOf(groupId)
  Object.assign(this,{groupId,turn:galaxy.turn,from,photo:null,spots:null,born:performance.now(),staged:0,focus:'',known:false,sparks:[],rings:[],trails:[]})
  this.people.clear();this.heads.clear();this.stars=[];this.tips.clear()
  for(const name of [galaxy.photo+'-s',galaxy.photo])galaxyImage(name).then(image=>{
   if(!image||this.groupId!==groupId)return
   // The light copy fills the wait for the large one.
   if(!this.photo){if(!from)this.born=performance.now();this.spots=brightSpots(image);this.sow()}
   if(!this.photo||image.width>this.photo.width)this.photo=image
   this.wake()
  })
 }
 resize(){
  if(!this.canvas.isConnected)return false
  const box=this.canvas.getBoundingClientRect(),free=this.slot.getBoundingClientRect(),scale=Math.min(2,window.devicePixelRatio||1)
  if(!box.width||!free.width)return false
  const tilt=Math.min(.78,Math.max(.5,free.height/free.width*.86)),roll=-.2
  // The largest ring of minutes that fits the free area at this angle.
  const wide=1.05*Math.hypot(Math.cos(roll),tilt*Math.sin(roll)),high=1.05*Math.hypot(tilt*Math.cos(roll),Math.sin(roll))
  this.rest={x:free.left-box.left+free.width/2,y:free.top-box.top+free.height/2,R:Math.min(free.width/2/wide,free.height/2/high),tilt,roll}
  this.edge=[free.left-box.left,free.right-box.left]
  this.compact=free.width<600
  this.stale=true
  const width=Math.round(box.width*scale),height=Math.round(box.height*scale)
  if(this.canvas.width===width&&this.canvas.height===height)return false
  this.scale=scale;this.w=box.width;this.h=box.height
  for(const canvas of [this.canvas,this.still]){canvas.width=width;canvas.height=height}
  return true
 }
 // people: {id,name,tint,me,week,live:'studying'|'break'|'',ms()}
 show(people){
  const now=performance.now(),live=people.filter(person=>person.live).sort((a,b)=>b.me-a.me||b.ms()-a.ms()).slice(0,40)
  this.people=new Map(people.map(person=>[person.id,person]))
  for(const [id,head] of this.heads)if(!live.some(person=>person.id===id)){
   // The finished session falls into the galaxy as one more star.
   this.heads.delete(id)
   if(this.staged){this.trails.push({...head,at:now});this.throwSpark(head,now,2)}
  }
  live.forEach((person,i)=>{
   const head=this.heads.get(person.id),to=orbitRadius(i,live.length)
   if(head)Object.assign(head,{person,to})
   else this.heads.set(person.id,{person,to,r:this.known&&!this.calm?1.3:to,born:this.known?now:0,minute:Math.floor(person.ms()/60000)})
  })
  this.known=true
  this.sow()
  this.wake()
 }
 // Orbits, trails and names move once a second, together with the clocks on the page.
 tick(){this.stale=true}
 highlight(id){if(this.focus!==id&&(!id||this.people.has(id))){this.focus=id;this.stale=true;this.wake()}}
 // Gives every studied hour its star. A place depends only on the member and the
 // number of the hour, so a new star never moves the others.
 sow(){
  if(!this.spots?.length)return
  const people=[...this.people.values()].map(person=>({person,hours:(person.week+(person.live?person.ms():0))/hourMs})).sort((a,b)=>a.person.id<b.person.id?-1:1)
  const all=people.reduce((sum,row)=>sum+row.hours,0),taken=new Set
  this.stars=[];this.tips.clear()
  for(const {person,hours} of people){
   const seed=hashOf(person.id),count=hours/starHours(all)
   for(let k=0;k<count;k++){
    let at=(seed+k*7919)%this.spots.length
    while(taken.has(at)&&taken.size<this.spots.length)at=(at+1)%this.spots.length
    taken.add(at)
    const random=randomFrom(seed+k),part=Math.min(1,count-k),[r,a]=this.spots[at]
    const star={id:person.id,tint:person.tint,r,a,size:(1.25+random()*.95)*(.4+.6*part),phase:random()*fullTurn}
    this.stars.push(star);this.tips.set(person.id,star)
   }
  }
 }
 place(r,a,{x,y,R,tilt,roll}=this.pose){
  const u=r*Math.cos(a),v=r*Math.sin(a)*tilt,c=Math.cos(roll),s=Math.sin(roll)
  return [x+(u*c-v*s)*R,y+(u*s+v*c)*R]
 }
 starAt(star){return this.place(star.r*1.12,star.a+this.angle)}
 throwSpark(head,now,size=1){
  const star=this.tips.get(head.person.id)
  if(!this.calm&&star&&head.x!==undefined)this.sparks.push({x:head.x,y:head.y,id:head.person.id,tint:head.person.tint,at:now,size})
 }
 // Frames follow each other only while something moves visibly; a slow turn and a
 // running trail need fewer. A hidden or scrolled-away stage draws nothing.
 wake(){
  cancelAnimationFrame(this.frame);clearTimeout(this.timer)
  if(!this.canvas.isConnected||document.hidden||!this.inView||!this.rest)return
  const next=()=>{this.frame=requestAnimationFrame(now=>{this.paint(now);this.wake()})}
  if(this.busy)next()
  else this.timer=setTimeout(next,this.calm?1000:50)
 }
 paint(now){
  const {ctx,scale,w,h,calm}=this
  if(!this.rest||!w)return
  const k=calm?1:easeOut((now-this.born)/1150),mix=(a,b)=>a+(b-a)*k,start=this.from||{...this.rest,R:this.rest.R*.66,tilt:this.rest.tilt+.1}
  this.pose=Object.fromEntries(Object.entries(this.rest).map(([key,to])=>[key,k<1?mix(start[key],to):to]))
  this.angle=((calm?0:Date.now()/1000)+this.turn)%galaxySpin/galaxySpin*fullTurn
  if(!this.staged&&this.photo&&this.known&&now-this.born>620)this.staged=now
  ctx.setTransform(scale,0,0,scale,0,0);ctx.clearRect(0,0,w,h)
  const seen=calm||this.from?1:easeOut((now-this.born)/700)
  if(this.photo){
   const {x,y,R,tilt,roll}=this.pose,z=R*1.12
   ctx.save();ctx.translate(x,y);ctx.rotate(roll);ctx.scale(1,tilt);ctx.rotate(this.angle)
   ctx.globalAlpha=(this.compact?.74:.88)*seen
   ctx.drawImage(this.photo,-z,-z,2*z,2*z);ctx.restore()
   this.paintStars(now,seen)
  }
  this.busy=!calm&&k<1
  if(this.staged)this.paintPeople(now)
  ctx.globalAlpha=1
 }
 paintStars(now,seen){
  const {ctx,focus}=this,crowd=this.heads.size>6?.72:1,near=this.compact?1:1.25
  for(const star of this.stars){
   const [x,y]=this.starAt(star),own=!focus||focus===star.id
   const z=star.size*near*(focus&&own?1.35:1)*3.2
   ctx.globalAlpha=seen*crowd*(own?.82+.18*Math.sin(now/760+star.phase):.13)
   ctx.drawImage(starSprite(star.tint),x-z,y-z,2*z,2*z)
  }
 }
 paintPeople(now){
  const {ctx,calm}=this
  let moving=now-this.staged<1500
  for(const head of this.heads.values()){
   const gap=head.to-head.r
   head.r=calm||Math.abs(gap)<.002?head.to:head.r+gap*(1-Math.exp(-Math.min(60,now-(this.last||now))/200))
   if(head.r!==head.to||now-head.born<1500)moving=true
   const minute=Math.floor(head.person.ms()/60000)
   if(minute>head.minute&&head.person.live==='studying'){this.throwSpark(head,now);if(minute%60===0)this.rings.push({head,at:now,tint:head.person.tint})}
   head.minute=minute
  }
  this.last=now
  // What changes once a second is drawn aside and only copied in between.
  if(moving||this.stale){this.stale=false;this.paintStill(now)}
  ctx.globalAlpha=1
  ctx.setTransform(1,0,0,1,0,0);ctx.drawImage(this.still,0,0);ctx.setTransform(this.scale,0,0,this.scale,0,0)
  this.trails=this.trails.filter(trail=>now-trail.at<900)
  for(const trail of this.trails)this.trail(ctx,trail,1,.8*(1-(now-trail.at)/900))
  for(const head of this.heads.values())this.paintHead(head,now)
  this.sparks=this.sparks.filter(spark=>this.paintSpark(spark,now))
  this.rings=this.rings.filter(ring=>this.paintRing(ring,now))
  if(moving||this.sparks.length||this.rings.length||this.trails.length)this.busy=!calm
 }
 faded(id){return this.focus&&this.focus!==id}
 // How far a session has swept its orbit; it grows from noon when it appears.
 sweep(head,now){return this.calm?1:easeOut((now-Math.max(head.born,this.staged))/1300)}
 arc(ctx,r,from,to){
  const {x,y,R,tilt,roll}=this.pose
  ctx.beginPath();ctx.ellipse(x,y,r*R,r*R*tilt,roll,from,to);ctx.stroke()
 }
 paintStill(now){
  const ctx=this.still.getContext('2d'),{heads}=this
  ctx.setTransform(this.scale,0,0,this.scale,0,0);ctx.clearRect(0,0,this.w,this.h)
  if(!heads.size)return
  const shown=this.calm?1:easeOut((now-this.staged)/900)
  // Sixty minutes around the disc: one lap is one hour.
  ctx.fillStyle='#fff';ctx.font=stageFont(500,this.compact?9.5:10.5);ctx.textAlign='center';ctx.textBaseline='middle'
  for(let i=0;i<60;i++){
   const a=noon+i/60*fullTurn,five=i%5===0,[x,y]=this.place(1,a)
   if(i%15===0){const [u,v]=this.place(1.005,a);ctx.globalAlpha=shown*.62;ctx.fillText(i||60,u,v);continue}
   ctx.globalAlpha=shown*(five?.5:.26)
   ctx.beginPath();ctx.arc(x,y,five?1.25:.8,0,fullTurn);ctx.fill()
  }
  ctx.textAlign='left'
  for(const head of heads.values()){
   ctx.globalAlpha=shown*.14;ctx.strokeStyle='#fff';ctx.lineWidth=1
   this.arc(ctx,head.r,0,fullTurn)
   this.trail(ctx,head,this.sweep(head,now),(head.person.live==='break'?.42:1)*(this.faded(head.person.id)?.22:1))
  }
  this.paintNames(ctx,now)
 }
 trail(ctx,head,sweep,light){
  const laps=head.person.ms()/hourMs,part=laps%1*sweep,steps=Math.max(3,Math.ceil(part*44)),width=head.person.me?3:2.2
  ctx.strokeStyle=head.person.tint;ctx.lineCap='butt'
  if(laps>=1){ctx.globalAlpha=light*sweep*Math.min(.6,.24+.1*Math.floor(laps));ctx.lineWidth=1.4;this.arc(ctx,head.r,noon+part*fullTurn,noon+fullTurn)}
  ctx.lineWidth=width
  for(let i=0;i<steps;i++){
   const to=(i+1)/steps
   ctx.globalAlpha=light*(.2+.8*to*to)
   this.arc(ctx,head.r,noon+part*fullTurn*i/steps,noon+part*fullTurn*to+.004)
  }
 }
 paintHead(head,now){
  const {ctx,calm}=this,{person}=head,studying=person.live==='studying',faded=this.faded(person.id),part=person.ms()/hourMs%1*this.sweep(head,now),angle=noon+part*fullTurn
  const seen=calm?1:easeOut((now-Math.max(head.born,this.staged))/500),[x,y]=this.place(head.r,angle),r=person.me?6.4:5.2
  head.x=x;head.y=y
  // Light runs along the finished part of the lap.
  if(studying&&!calm&&part>.02){
   ctx.strokeStyle='#fff';ctx.lineWidth=person.me?3:2.2;ctx.lineCap='butt'
   const run=(now/5200+head.to*3)%1.3
   for(let i=0;i<9;i++){
    const at=run-i*.013
    if(at<0||at>1)continue
    ctx.globalAlpha=(faded?.15:.72)*(1-i/9)*seen;this.arc(ctx,head.r,noon+part*fullTurn*Math.max(0,at-.013),noon+part*fullTurn*at)
   }
  }
  if(studying){
   const z=r*(4.5+.35*Math.sin(now/480+head.to*9))
   ctx.globalAlpha=seen*(faded?.25:.8);ctx.drawImage(starSprite(person.tint),x-z,y-z,2*z,2*z)
  }
  ctx.globalAlpha=seen*(faded?.45:1);ctx.fillStyle=studying?person.tint:'#0b0a12'
  ctx.beginPath();ctx.arc(x,y,r,0,fullTurn);ctx.fill()
  if(studying){ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(x,y,r*.44,0,fullTurn);ctx.fill()}
  else{ctx.strokeStyle=person.tint;ctx.lineWidth=1.8;ctx.stroke()}
 }
 paintSpark(spark,now){
  const k=(now-spark.at)/(spark.size>1?1500:1250),star=this.tips.get(spark.id)
  if(!star)return false
  if(k>=1){this.rings.push({star,at:now,tint:spark.tint,size:spark.size});return false}
  const {ctx}=this,[u,v]=this.starAt(star),{x:cx,y:cy}=this.pose
  // It leaves along the orbit and curves inwards.
  const bend=[spark.x+(spark.y-cy)*-.55,spark.y+(spark.x-cx)*.28]
  for(let i=0;i<12;i++){
   const e=Math.max(0,k-i*.02),p=e*e*(3-2*e),q=1-p
   const x=q*q*spark.x+2*q*p*bend[0]+p*p*u,y=q*q*spark.y+2*q*p*bend[1]+p*p*v,z=(5.4-i*.36)*spark.size*1.5
   ctx.globalAlpha=(1-i/12)*.8;ctx.drawImage(starSprite(spark.tint),x-z,y-z,2*z,2*z)
  }
  return true
 }
 paintRing({star,head,at,tint,size=1},now){
  const k=(now-at)/900
  if(k>=1)return false
  const {ctx}=this,[x,y]=star?this.starAt(star):[head.x,head.y],r=(head?34:9*size)*easeOut(k)+2
  ctx.globalAlpha=(1-k)*.9;ctx.strokeStyle=tint;ctx.lineWidth=1.6*(1-k)+.4
  ctx.beginPath();ctx.arc(x,y,r,0,fullTurn);ctx.stroke()
  return true
 }
 paintNames(ctx,now){
  const size=this.compact?12.5:13.5,widest=this.compact?108:160,[left,right]=this.edge,shown=this.calm?1:easeOut((now-this.staged-500)/600)
  const labels=[...this.heads.values()].slice(0,this.compact?7:12).map(head=>{
   const {person}=head,[x,y]=this.place(head.r,noon+person.ms()/hourMs%1*this.sweep(head,now)*fullTurn),time=person.live==='break'?'mola':stageClock(person.ms())
   ctx.font=stageFont(600,size)
   let name=person.me?'Sen':person.name
   while(name.length>3&&ctx.measureText(name).width>widest)name=name.slice(0,name.endsWith('…')?-2:-1).trimEnd()+'…'
   const width=Math.max(ctx.measureText(name).width,(ctx.font=stageFont(500,size-1),ctx.measureText(time).width))
   let at=x>=this.pose.x-8?x+14:x-14-width
   if(at+width>right-8)at=x-14-width
   if(at<left+8)at=x+14
   return {person,name,time,x:Math.max(left+8,Math.min(right-8-width,at)),y:y-size*.92,width,height:size*2.35}
  }).sort((a,b)=>a.y-b.y)
  // Names that would overlap move apart.
  for(let round=0;round<12;round++)for(let i=0;i<labels.length;i++)for(let j=i+1;j<labels.length;j++){
   const a=labels[i],b=labels[j],gap=a.height+3-(b.y-a.y)
   if(gap<=0||b.y<a.y||a.x>b.x+b.width+6||b.x>a.x+a.width+6)continue
   a.y-=gap/2;b.y+=gap/2
  }
  this.labels=labels
  ctx.textBaseline='top';ctx.shadowColor='#04030af2';ctx.shadowBlur=7*this.scale
  for(const {person,name,time,x,y} of labels){
   ctx.globalAlpha=shown*(this.faded(person.id)?.25:1)
   for(let twice=0;twice<2;twice++){
    ctx.font=stageFont(600,size);ctx.fillStyle='#fff';ctx.fillText(name,x,y)
    ctx.font=stageFont(500,size-1);ctx.fillStyle=person.tint;ctx.fillText(time,x,y+size*1.2)
   }
  }
  ctx.shadowBlur=0
 }
 hit({offsetX:x,offsetY:y}){
  let best='',near=24
  for(const head of this.heads.values()){
   const away=Math.hypot(x-head.x,y-head.y)
   if(away<near){near=away;best=head.person.id}
  }
  return best||(this.labels||[]).find(label=>this.heads.has(label.person.id)&&x>label.x-4&&x<label.x+label.width+4&&y>label.y-4&&y<label.y+label.height+2)?.person.id||''
 }
}
