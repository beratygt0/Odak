'use strict'
const planets={saturn:['Satürn','/icon.svg','#101016'],mars:['Mars','/mars.svg','#181315'],neptune:['Neptün','/neptune.svg','#0c151e']}
const themeKey=t=>typeof t==='string'&&Object.hasOwn(planets,t)?t:'saturn'
function applyTheme(t){
 const key=themeKey(t),root=document.documentElement,[,src,bg]=planets[key]
 // Groups open into space, whatever the theme is.
 $('meta[name=theme-color]').content=page==='gruplar'?'#07060d':bg
 if(root.dataset.planet===key)return
 root.dataset.planet=key
 $('.brand img').src=src
 $('link[rel=icon]').href=src
}
function themePicker(){
 const picked=themeKey(db.theme)
 return '<fieldset class="themes"><legend>Tema</legend><div>'+Object.entries(planets).map(([key,[name,src]])=>
  `<label class="${key}"><input type="radio" name="theme" value="${key}" ${key===picked?'checked':''}><img src="${src}" width="38" height="38" alt="">${name}</label>`).join('')+'</div></fieldset>'
}
dlg.addEventListener('close',()=>applyTheme(db?.theme))


// Share the landscape's coordinate system so the orbit stays above the valley on narrow screens.
function updateSky(ms){
 const node=$('#skyArt'),level=Math.min(8,Math.floor(ms/3600000)),theme=themeKey(db.theme)
 const key=theme+level
 if(node.dataset.key===key)return
 node.dataset.key=key
 node.innerHTML=skyFor(theme,level)
}
function skyFor(theme,h){
 const sat=theme==='saturn',mars=theme==='mars'
 const [ice,light,mid,dark,aura]=sat?['#fff6ee','#ffdfb8','#e698ad','#72518f','#94fcfa']:mars?['#fff4cb','#ffc179','#ec6948','#842349','#ffdc65']:['#dcffff','#7ee6ff','#368ef9','#382582','#62ffc7']
 const size=34+1.75*h,angle=-20+h*.9
 const spark=(x,y,r)=>`<path transform="translate(${x} ${y}) scale(${r})" fill="${ice}" d="M0 -1 Q.06 -.1 .85 0Q.06 .1 0 1Q-.06 .1 -.85 0Q-.06 -.1 0 -1"/>`
 const starfield=Array.from({length:h*10},(_,i)=>`<circle cx="${480+(i*173)%680}" cy="${10+i*47%115}" r="${i%3*.45+.48}" fill="${ice}" opacity="${.4+i%6*.09}"/>`).join('')
 const orbit=(front)=>[1.36,1.5,1.61,1.74,1.83].slice(0,sat?Math.min(5,h+1):h>=5?2:0).map((k,i)=>{
  const r=k*size
  return `<path d="M${-r} 0 A${r} ${r*.245} 0 0 ${front?0:1} ${r} 0" fill="none" stroke="${i%2?light:ice}" stroke-width="${[.95,5,1.7,3,.85][i]}" opacity="${sat?.75:.4}"/>`
 }).join('')
 const moons=[[70,-20,5],[-62,33,4],[96,9,3.5],[-92,-18,5.5]].slice(0,Math.floor(h/2)).map(([x,y,r],i)=>`<circle cx="${x+(i%2?-h:h)}" cy="${y-h}" r="${r}" fill="url(#world)"/>`).join('')
 const trail=[[749,75],[772,44],[798,58],[820,29],[871,12],[919,24],[953,14],[982,44]].slice(0,h)
 const stars=trail.map(([x,y],i)=>spark(x,y,i===h-1?7:4)).join('')
 const skyGlow=h>=3?`<g mask="url(#glowFade)" opacity="${.22+(h-3)*.09}"><path d="M440,100 C645,160 678,${80-8*h} 826,65 S977,32 1130,58 L1150,0H440Z" fill="url(#aurora)"/><path d="M555,119 C705,112 751,8 879,46 S1050,44 1190,27 V0H555Z" fill="url(#aurora)" opacity=".55"/></g>`:''
 const comet=h>=4?`<path d="M728 16l-87 49 3 1z M1114 12l-84 54 5 -1z" fill="${ice}" opacity=".68"/>${spark(642,65,5)}${spark(1030,65,5)}`:''
 const corona=h===8?`<g fill="none" stroke="${ice}" stroke-width="1"><circle r="63" stroke-dasharray="1 5" opacity=".74"/><circle r="70" opacity=".28"/><circle r="76" stroke-dasharray="1 13" stroke-width="4" opacity=".5"/></g>`:''
 const terrain=mars?`<path d="M-50 -9Q-15 5 1 -6T46 -8L50 16 Q17 3 0 18T-50 8" fill="#ad3140" opacity=".36"/><path d="M-38 -33Q-2 -20 19 -36L12 -43H-27Z" fill="#fff6e3" opacity=".76"/><g fill="#802539" opacity=".4"><ellipse cx="-18" cy="-11" rx="7" ry="5"/><circle cx="20" cy="6" r="9"/><circle cx="3" cy="23" r="4"/></g>`:
 Array.from({length:7},(_,i)=>`<path d="M-45 ${i*9-30} Q 0 ${i*9-23} 45 ${i*9-30}" stroke="${i%2?dark:ice}" opacity=".26" stroke-width="${i%3+1.7}" fill="none"/>`).join('')+(!sat?'<ellipse cx="14" cy="12" rx="11" ry="4" fill="#222688" opacity=".48"/>':'')
 return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 320" width="1200" height="320" preserveAspectRatio="xMidYMid slice"><defs>
 <radialGradient id="world" cx=".29" cy=".21" r=".82"><stop stop-color="${ice}"/><stop offset=".41" stop-color="${light}"/><stop offset=".77" stop-color="${mid}"/><stop offset="1" stop-color="${dark}"/></radialGradient>
 <radialGradient id="shine"><stop stop-color="${light}" stop-opacity=".74"/><stop offset="1" stop-color="${mid}" stop-opacity="0"/></radialGradient>
 <linearGradient id="aurora" x1=".2" x2=".38" y1=".1" y2="1"><stop stop-color="${aura}" stop-opacity="0"/><stop offset=".52" stop-color="${aura}" stop-opacity=".42"/><stop offset=".82" stop-color="${ice}" stop-opacity=".8"/><stop offset="1" stop-color="${mid}" stop-opacity=".12"/></linearGradient>
 <linearGradient id="glowEdge"><stop offset=".16" stop-color="#000"/><stop offset=".42" stop-color="#fff"/><stop offset=".68" stop-color="#fff"/><stop offset=".93" stop-color="#000"/></linearGradient><mask id="glowFade" maskUnits="userSpaceOnUse" x="440" y="0" width="750" height="180"><rect x="440" width="750" height="180" fill="url(#glowEdge)"/></mask>
 <clipPath id="globe"><circle r="37"/></clipPath></defs>
 ${skyGlow}${starfield}${comet}<g transform="translate(882 ${86+h*.95})"><circle r="${size*1.98}" fill="url(#shine)"/>${corona}
 <g transform="rotate(${angle})">${orbit(false)}<g transform="scale(${size/37})"><circle r="37" fill="url(#world)"/><g clip-path="url(#globe)" opacity="${.5+h*.06}">${terrain}</g><circle r="36.5" stroke="${ice}" stroke-opacity=".48" stroke-width="1" fill="none"/></g>${orbit(true)}</g>${moons}</g>
 <polyline points="${trail.map(p=>p.join(',')).join(' ')}" fill="none" stroke="${ice}" opacity=".54" stroke-width="1"/>${stars}
 ${h>=6?spark(800,94,6)+spark(989,92,8)+spark(947,127,5):''}</svg>`
}
