import {watchUpdates,version,statusText} from './updates'
import {walkFrame} from './walk'
import Phaser from 'phaser'
import './fonts/text.css'
const C=document.createElement('canvas')
let g=C.getContext('2d')!
C.width=640;C.height=360;g.imageSmoothingEnabled=false
const navy='#182044',gold='#ffda78',white='#fff6df',red='#be3552',sin=Math.sin,D=Math.hypot
let time=0, mode='home',entered=0,hits:any[]=[],drag=-1,mx=0,my=0
type Pause={mode:string,px:number,py:number,count:number,dir:number,elapsed:number}
let fresh=()=>({outside:false,jocaPause:null as null|{bx:number,by:number,done:boolean,choice?:"yes"|"no"},afterRescue:-1,stage:0,done:[false,false,false],x:500,y:360,growth:0,decor:[] as number[][],end:false,paused:null as Pause|null})
let s=fresh()
try{Object.assign(s,JSON.parse(localStorage.natal));if(s.done.some(Boolean)||s.growth)s.outside=true}catch{}
function save(){try{localStorage.natal=JSON.stringify(s);return true}catch{return false}}
function rect(x,y,w,h,c){g.fillStyle=c;g.fillRect(Math.round(x),Math.round(y),w,h)}
function circle(x,y,r,c){for(let i=-r;i<r;i+=2){let w=Math.round(Math.sqrt(r*r-i*i));rect(x-w,y+i,w*2,2,c)}}
function panel(x,y,w,h,c=navy){rect(x+3,y,w-6,h+3,'#101431');rect(x,y+3,w,h-3,'#101431');rect(x+2,y+3,w-4,h-6,'#fde3ae');rect(x+4,y+5,w-8,h-10,c)}
function label(t,x,y,z=14,c=white,edge=0,maxWidth=620,spacing=z<=19?'0.85px':'0.4px'){
 g.letterSpacing=spacing
 g.font=(z<=16&&!edge?'500 ':'700 ')+z+'px "Natal Pixel",sans-serif';g.textAlign='center';g.textBaseline='middle'
 // Draw the f separately to prevent ligatures and set only its trailing spacing.
 if(typeof t==='string'&&/fi/i.test(t)){
   const runs=t.split(/(f)(?=i)/i)
   g.save()
   g.textAlign='left'
   g.fillStyle=c
   const widths=runs.map((run,i)=>{
     g.letterSpacing=i%2?'1px':spacing
     return g.measureText(run).width
   })
   const width=widths.reduce((a,b)=>a+b,0)
   g.translate(x,y)
   g.scale(Math.min(1,maxWidth/width),1)
   let left=-width/2
   runs.forEach((run,i)=>{
     g.letterSpacing=i%2?'1px':spacing
     if(edge){
       g.lineJoin='round';g.strokeStyle=navy;g.lineWidth=edge
       g.strokeText(run,left,2);g.strokeText(run,left,0)
     }
     g.fillText(run,left,0)
     left+=widths[i]
   })
   g.restore()
   return
 }
 if(edge){g.lineJoin='round';g.strokeStyle=navy;g.lineWidth=edge;g.strokeText(t,x,y+2);g.strokeText(t,x,y)}
 g.fillStyle=c;g.fillText(t,x,y,maxWidth)
}
function button(t,x,y,w,f,c=red){panel(x-w/2,y-18,w,36,c);label(t,x,y,15,white,0,w-10);hits.push([x,y,w,38,f])}
let sound=true,a:AudioContext,beat=0
const effects=new Map<string,AudioBuffer>()
const active=new Set<AudioBufferSourceNode>()
function loadEffects(){
 for(const name of ['bark','snow','wood','fire','wind','bells']){
   fetch(name+'.wav').then(r=>r.arrayBuffer()).then(data=>a.decodeAudioData(data))
     .then(buffer=>effects.set(name,buffer)).catch(console.warn)
 }
}
function playEffect(name,volume,rate,delay=0){
 const buffer=effects.get(name)
 if(!buffer||!sound||document.hidden||screenHelp)return
 const source=a.createBufferSource(),gain=a.createGain()
 source.buffer=buffer
 source.playbackRate.value=rate
 gain.gain.value=volume
 source.connect(gain).connect(a.destination)
 active.add(source)
 source.onended=()=>active.delete(source)
 source.start(a.currentTime+delay)
}
function stopEffects(){
 for(const source of active)source.stop()
 active.clear()
}
let lastStep=-1
function footstep(){
 if(time-lastStep<.19)return
 lastStep=time
 playEffect(mode==='wake'||mode==='door'?'wood':'snow',.19,.91+Math.random()*.17)
}
function tone(n=12,d=.17,vol=.04){
 if(!sound||!a)return
 let o=a.createOscillator(),v=a.createGain();o.type='triangle';o.frequency.value=261.63*2**(n/12);o.connect(v);v.connect(a.destination);v.gain.value=vol;v.gain.exponentialRampToValueAtTime(.0001,a.currentTime+d);o.start();o.stop(a.currentTime+d)
}
const songs=[[4,4,4,-1,4,4,4,-1,4,7,0,2,4,-1,-1,-1,5,5,5,5,5,4,4,4,4,2,2,4,2,-1,7,-1],[7,5,4,2,0,2,4,0,2,4,5,2,4,2,0,-1],[0,7,3,7,5,8,7,3,2,5,9,5,7,5,3,2],[0,5,5,5,7,9,9,9,9,7,9,10,4,7,5,-1],[7,-1,9,7,4,-1,7,-1,9,7,4,-1,14,14,11,-1,12,12,7,-1]]
setInterval(()=>{if(document.hidden)return
 let k=['home','map','maze','ice','hill','tree','final','letter','gift'].indexOf(mode),song=songs[k<0?1:k<2?k:k<5?2:k===5?3:4],n=song[beat++%song.length];if(n>=0){tone(n,.55,.029);if(beat%4===1)tone(n-12,.8,.022)}},295)
let village=new Image();village.src='map.png?v='+version
let cast=new Image(),bg=new Image()
cast.src='cast.png?v='+version;bg.src='winter.png?v='+version
let bedSound:AudioBufferSourceNode|undefined,zone='',nextBell=0
function ambience(){
 const indoors=['wake','note','surprise','door'].includes(mode)
 const outdoors=['map','hill','maze','ice','tree','lights','welcome','final'].includes(mode)
 const name=!sound||document.hidden?'':indoors?'fire':outdoors?'wind':''
 if(zone!==name){
   bedSound?.stop();bedSound=undefined;zone=''
   const buffer=effects.get(name)
   if(buffer){
     zone=name
     const source=a.createBufferSource(),gain=a.createGain()
     source.buffer=buffer;source.loop=true
     gain.gain.value=indoors?.12:mode==='hill'?.13:.075
     source.playbackRate.value=mode==='ice'?.72:mode==='hill'?1.2:1
     source.connect(gain).connect(a.destination);source.start()
     bedSound=source
   }
 }
 if(name==='wind'&&time>nextBell){
   playEffect('bells',.1,mode==='ice'?1.2:1)
   tone(24,1.35,.016);tone(36,.65,.006)
   nextBell=time+13+Math.random()*8
 }
}
document.addEventListener('visibilitychange',ambience)
const bushes=[[267,456],[418,453],[596,468],[676,298],[328,221],[712,222],[190,281]]
const shed=bushes.map(()=>-9)
function forest(){
 // A carving beside the western path.
 const x=182,y=277
 rect(x-14,y-33,28,44,'#432737')
 rect(x-11,y-30,22,39,'#804334')
 rect(x-7,y-30,4,39,'#99543b')
 pine(x,y-8,85)
 label('♥',x,y-4,14,'#ffb984',2)
 if(D(x-s.x,y-s.y)<71)label('♥ T + R ♥',x,y-44,16,gold,3)
 bushes.forEach(([u,v],i)=>{
   if(D(s.x-u,s.y-v)<22&&time-shed[i]>5)shed[i]=time
   const age=time-shed[i],shake=age<.45?Math.round(3*sin(age*33)):0
   for(let j=-1;j<=1;j++){
     const bx=u+j*10+shake,by=v+Math.abs(j)*4-7
     circle(bx,by,11,'#23325b');circle(bx,by-2,9,'#29605e')
     circle(bx-3,by-3,5,'#41877a');rect(bx+2,by,3,3,'#f65555')
     g.save();g.globalAlpha=clamp((age-2)/2)
     circle(bx,by-6,8,'#bfcfff');circle(bx,by-9,7,'#fffaff');g.restore()
   }
   if(age<.87)for(let j=0;j<18;j++){
     const t=age*1.15
     rect(u+sin(j*7)*(10+26*t),v-12-(12+j%6*5)*t+49*t*t,2+j%3,3,white)
   }
 })
}
function thought(){
 const t=time-entered
 const stage=s.done.filter(Boolean).length
 if(t<3||t>7.5||stage===2)return
 const lines=stage===0?['Saí sem café e já preciso procurar cachorro…','Ai, ai, gatita.']:
   [stage===1?'Snow, cadê seu cúmplice?':'Será que a gatita já tá voltando?']
 g.save();g.globalAlpha=clamp(Math.min(t-3,7.5-t)*3)
 const height=33+(lines.length-1)*20
 panel(118,52,404,height)
 lines.forEach((line,i)=>label(line,320,68+i*20,14,white,0,383))
 circle(279,58+height,4,navy);circle(271,67+height,3,navy);g.restore()
}
function still(i,x,y,w,h,sx,sy,sw,sh,d){
 const breath=Math.round(.82*sin(time*2.5+i*1.6)),shift=i===1&&d===0?Math.round(.8*sin(time*2)):0
 const split=Math.round(h*.51)
 const top=y-h+breath
 g.drawImage(cast,sx,sy,sw,sh*.51,x+shift,top,w,split)
 g.drawImage(cast,sx,sy+sh*.51,sw,sh*.49,x,top+split,w,h-split-breath)
 if(d===0&&i<2&&(time+i*1.4)%4.7<.14){
   for(const side of [-1,1]){
     const u=x+shift+w*(.5+side*.094),v=top+h*(i?.35:.34)
     const r=Math.max(1,Math.round(w*.028))
     rect(u-r,v-r,2*r,2*r,'#ffc38a');rect(u-r,v,2*r,1,'#422027')
   }
 }
}
function vineyard(){
 // Original game sprites in a barrel-lined cellar.
 rect(0,0,240,210,'#472431')
 rect(81,12,78,170,'#dc9763')
 rect(95,15,50,160,'#ffd990')
 for(let j=0;j<6;j++){
   rect(0,170+j*7,240,6,j%2?'#ba7750':'#fccc88')
   for(let k=0;k<10;k++)rect(k*30+(j%2)*15,170+j*7,14,6,'#753b31')
 }
 for(const side of [-1,1])for(let row=0;row<3;row++)for(let n=2;n>=0;n--){
   const x=120+side*(99-n*18),y=41+row*53+n*4,r=28-n*5
   circle(x,y,r,'#241925');circle(x,y,r-3,'#975331');circle(x,y,r-6,'#562c24')
   circle(x,y,r-8,'#b56c38')
   for(let j=-1;j<=1;j++)rect(x+j*7,y-r+10,2,2*r-20,'#85472c')
   rect(x-2,y,4,4,'#422532')
 }
 rect(118,0,4,13,'#201527');circle(120,18,9,gold);glow(120,22,38)
 actor(0,140,195,0,false,2.95);actor(1,99,196,0,false,2.7)
 label('♥',104,42,19,'#ef4354',3)
}
function portrait(){
 g.save();g.translate(65,57);g.scale(.15,.15);vineyard();g.restore()
 if(mode!=='door')return
 star(102,59+sin(time*3)*2,6)
 hits.push([83,74,58,56,()=>{viewing=true;count=0}])
 if(!viewing)return
 hits=[]
 rect(0,0,640,360,'#15132ad9')
 panel(185,27,270,264,'#fff0d2')
 g.save();g.translate(200,40);vineyard();g.restore()
 label('Nós dois na vinícola ♥',320,270,16,'#882638')
 action('Voltar',230,()=>viewing=false)
}
let viewing=false
let card:HTMLCanvasElement|undefined
function family(){
 actor(0,307,266,0,false,2);actor(1,348,266,0,false,2)
 actor(2,275,277,0,false,1.85);actor(3,378,277,0,false,1.88)
}
function picture(){
 if(card)return card
 const paper=document.createElement('canvas')
 paper.width=1344;paper.height=820
 const screen=g
 try{
   g=paper.getContext('2d')!;g.imageSmoothingEnabled=false;g.scale(2,2)
   rect(0,0,672,410,'#fffaec')
   g.save();g.translate(16,16);g.beginPath();g.rect(0,0,640,328);g.clip()
   g.drawImage(bg,0,0,640,360)
   family()
   label('♥',329,139,23,'#ff526f',4)
   g.restore()
   label('Nosso Natal',336,364,22,'#9b243b')
   label('Thalita, Roberto, Snow e Joca  •  25.12.2026',336,390,15,navy)
 }finally{g=screen}
 card=paper
 return card
}
let sharing=false
function photoOptions(url:string){
 const modal=document.createElement('dialog')
 modal.style.cssText='background:#182044;color:#fff6df;border:2px solid #ffda78;text-align:center;font:15px sans-serif;padding:10px'
 const img=new Image()
 img.src=url;img.alt='Nosso Natal'
 img.style.cssText='display:block;max-width:82vw;max-height:55vh;margin:auto;touch-action:auto;user-select:auto;-webkit-user-select:auto;-webkit-touch-callout:default'
 const note=document.createElement('p')
 note.textContent='Toque e segure a foto para ver as opções de salvar.'
 const download=document.createElement('a')
 download.href=url;download.download='Nosso-Natal-2026.png';download.textContent='Baixar PNG'
 download.style.cssText='color:#ffda78;padding:10px'
 const close=document.createElement('button')
 close.textContent='Voltar';close.style.cssText='padding:8px 20px'
 close.onclick=()=>modal.close()
 modal.onclose=()=>modal.remove()
 modal.append(img,note,download,close);document.body.append(modal);modal.showModal()
}
async function saveCard(){
 if(sharing)return
 const url=picture().toDataURL('image/png')
 sharing=true
 try{
   // Keep the native share call in the original tap on iOS.
   if(navigator.share){
     const bytes=Uint8Array.from(atob(url.split(',')[1]),c=>c.charCodeAt(0))
     const file=new File([bytes],'Nosso-Natal-2026.png',{type:'image/png'})
     const data={files:[file]}
     if(!navigator.canShare||navigator.canShare(data)){
       await navigator.share(data)
       return
     }
   }
   if(navigator.maxTouchPoints>0)photoOptions(url)
   else{
     const link=document.createElement('a')
     link.download='Nosso-Natal-2026.png';link.href=url;link.click()
   }
 }catch(error){
   if(error?.name!=='AbortError')photoOptions(url)
 }finally{sharing=false}
}
function album(){
 const t=time-entered
 if(mode==='camera'){
   family()
   if(t<3)label(3-Math.floor(t),320,90,51,white,6)
   else{
     if(!card){picture();tone(18,.08)}
     rect(0,0,640,360,'rgba(255,255,255,'+clamp(1-(t-3)*2.2)+')')
     if(t>3.5)go('photo')
   }
 }else if(mode==='photo'){
   rect(0,0,640,360,'#111631aa')
   g.save();g.translate(310,150+80*(1-clamp(t*2))**2);g.rotate(-.035)
   g.drawImage(picture(),-216,-132,432,264);g.restore()
   action('Salvar foto',280,saveCard,navy)
   action('Continuar',330,()=>go('credits'))
 }else{
   panel(94,24,440,252)
   panel(215,37,198,44,'#804026')
   rect(220,42,188,3,'#cc8045')
   rect(220,74,188,3,'#542722')
   for(const x of [227,401]){
     rect(x-3,57,6,7,'#47202a')
     rect(x-2,57,4,4,gold)
     rect(x-1,57,2,1,white)
   }
   label('Créditos',314,61,24,white,3)
   ;['Protagonista — Roberto','Direção — Thalita','Supervisão — Snow e Joca',
     'Produzido com amor e alguns tokens do Codex,','pela sua gatita. ♥','Dezembro de 2026']
     .forEach((l,i)=>label(l,314,[102,132,162,196,217,250][i],i===3||i===4?16:17,i===3||i===4?gold:white,0,416))
   action('Missão final',330,()=>go('gift'))
 }
}

function actor(i,x,y,d=0,walk=false,scale=1){
 let l=[106,310,520,730,925,1102,1300,1492,1720],u=[29,271,506,694,857],h=Math.round([49,46,32,25][i]*scale),w=Math.round(h*[.91,.94,1.13,1.37][i])
 x=Math.round(x);y=Math.round(y)
 rect(x-w*.24,y-3,Math.round(w*.48),5,'#34396855')
 const sx=l[d],sy=u[i],sw=l[d+1]-sx,sh=u[i+1]-sy
 const left=Math.round(x-w/2)
 if(!walk&&mode!=="camera"&&mode!=="photo"&&mode!=="gift"&&(mode!=="final"||i>=2)&&mode!=="wake"&&mode!=="door"){still(i,left,y,w,h,sx,sy,sw,sh,d);return}
 if(!walk){g.drawImage(cast,sx,sy,sw,sh,left,y-h,w,h);return}
 const k=Math.floor(time*[14,13,14,16][i])%8
 if(i===0&&mode!=='maze'&&!(mode==='wake'&&x<252)&&
    Math.floor(time*3.5)!==Math.floor(lastStep*3.5))footstep()
 const frame=walkFrame(cast,[sx,sy,sw,sh],i,d,k)
 g.drawImage(frame,left,y-h-Math.round(2*scale),w,h+Math.round(4*scale))
}
function star(x,y,r=10){
 g.beginPath();for(let i=0;i<10;i++){let b=i*Math.PI/5,q=i%2?r*.48:r;g.lineTo(x+q*sin(b),y-q*Math.cos(b))}g.fillStyle=gold;g.fill()
}
function pine(x,y,h=65){
 rect(x-5,y-19,10,19,'#694754')
 for(let i=2;i>=0;i--)for(let j=0;j<10;j++){
 let w=Math.round(h*(.04+j*(.023+i*.005))),k=y-h+h*i*.21+j*h*.045
 rect(x-w,k,2*w,Math.ceil(h*.046),['#f9fcff','#d9edff','#adc8ef','#6488bd','#305c79','#245469','#22626b','#16485a','#163857','#162d50'][j])
 }
}
function snow(){for(let i=1;i<105;i++)rect((i*137+sin(time+i)*8)%640,(i*97+time*(8+i%17))%360,i%3?1:2,2,'#ffffffbd')}
let mazeX=0,mazeY=0,mazeStart=-1
let stick=-1,ox=0,oy=0,jx=0,jy=0,keys={},dir=0,px=0,py=0,count=0,lock=0,trail:any[]=[]
const spots=[[158,150,'Snow'],[849,172,'Joca'],[500,85,'Estrela'],[500,476,'Árvore']]
let sniffSpot:{x:number,y:number}|null=null
const affection=[-10,-10]
function dog(i,x,y,d=0,walk=false,size=1,X=0,Y=0){
 const age=time-affection[i],happy=age<1.65
 const side=i?-1:1
 if(happy){
   const sway=sin(age*26)
   for(let j=0;j<6;j++){
     const u=x+side*(8+j*(1.7+sway*.85))*size,v=y-(6+j*(2-sway*.8))*size
     circle(u,v,4*size,i?'#291d23':'#92522e')
     circle(u,v,3*size,i?'#57434a':'#ffe5ad')
   }
 }
 actor(i+2,x,y-(happy?Math.abs(sin(age*10))*3:0),happy?0:d,!happy&&walk,size)
 hits.push([x+X,y+Y-13*size,40*size,42*size,()=>{affection[i]=time}])
 if(happy)for(let k=0;k<3;k++){
   const f=(age-k*.24)/1.15
   if(f<0||f>1)continue
   g.save();g.globalAlpha=clamp((1-f)*4)
   label('♥',x+(k-1)*12+sin(f*6)*4,y-32*size-f*27,15,k===1?'#ff9aaa':'#ff4466',3)
   g.restore()
 }
}
const prints:{x:number,y:number,id:number,t:number,d:number,offset:number}[]=[]
const steps=[0,0,0]
function track(id,x,y,d){
 const last=prints.findLast(p=>p.id===id)
 if(last&&D(last.x-x,last.y-y)<(id?12:16))return
 const angle=d*Math.PI/4,offset=(steps[id]++%2?1:-1)*(id?3:4)+(id===1?8:id===2?-8:0)
 prints.push({id,x,y,d:angle,offset,t:time})
}
const lamps=[[432,498],[554,498],[212,462],[774,462],[136,274],[860,274],[320,171],[675,171]]
function glow(x,y,r,strength=1){
 const light=g.createRadialGradient(x,y,0,x,y,r)
 light.addColorStop(0,'#fff6af');light.addColorStop(.32,'#ffad46aa');light.addColorStop(1,'#ff823000')
 g.save();g.globalAlpha=clamp(strength);g.fillStyle=light;g.fillRect(x-r,y-r,r*2,r*2);g.restore()
}
function daylight(){
 const stage=s.done.filter(Boolean).length
 const progress=stage?stage-1+clamp((time-entered)/3):0
 g.save()
 g.globalAlpha=.12*(1-clamp(progress))
 rect(0,0,1000,600,'#fff0a5')
 g.globalAlpha=.31*Math.max(0,1-Math.abs(progress-2))
 rect(0,0,1000,600,'#ff8261')
 g.globalAlpha=.55*clamp((progress-1)/2)
 rect(0,0,1000,600,'#101349')
 g.restore()
 while(prints.length&&time-prints[0].t>4)prints.shift()
 g.save()
 for(const p of prints){
   g.globalAlpha=.45*(1-(time-p.t)/4)
   g.save()
   g.translate(Math.round(p.x),Math.round(p.y))
   g.rotate(p.d+Math.PI)
   rect(-p.offset-2,-2,4,p.id?3:6,'#48447a')
   if(p.id)for(let j=-1;j<=1;j++)rect(-p.offset-1+j*2,-5+Math.abs(j),1,2,'#48447a')
   g.restore()
 }
 g.restore()
}
function lightVillage(){
 const t=time-entered
 g.drawImage(village,0,0,640,360)
 rect(0,0,640,360,'#10123bbb')
 pine(320,285,65)
 star(320,218,12)
 glow(320,218,38+sin(t*6)*5)
 s.decor.slice(0,6).forEach(([i,x,y])=>circle(320+(x-313)*.29,285+(y-285)*.29,2,[red,gold,'#5ecfff','#eb88d3'][i]))
 for(let j=0;j<24;j++)if(t>j*.025)circle(320+sin(j*.86)*j*.7,228+j*1.7,1.6,j%2?gold:white)
 const points=[...lamps,[313,390],[395,390],[353,338]]
 points.forEach(([x,y],j)=>{
   const f=clamp((t-.48-j*.15)*5)
   if(!f)return
   glow(x*.64,y*.6,34,f)
   rect(x*.64-2,y*.6-3,5,6,'#fffac4')
 })
 for(let j=-8;j<=8;j++)if(t>2.12+.05*Math.abs(j)){
   const x=226+j*4,y=203+Math.abs(j)*3
   glow(x,y,8);circle(x,y,1.6,white)
 }
 if(t>2.6){
   g.save();g.globalAlpha=clamp((t-2.6)/.9);g.drawImage(bg,0,0,640,360);g.restore()
 }
 if(t>=3.5)go('welcome')
}

function go(m){
 viewing=false
 rescue=null
 sniffSpot=null
 if(m==='camera')card=undefined

 prints.length=0
 affection.fill(-10)
 stopEffects()
 if(m==='lights')playEffect('bells',.16,1)
 if(m==='seed'||m==='box'){
   const rate=m==='seed'?.77:1.08
   playEffect('bark',.28,rate)
   playEffect('bark',.26,rate*1.06,.33)
 }
 mode=m;entered=time;beat=0;stick=-1;jx=jy=count=0;drag=-1;trail=[];lock=time+.22;px=0;py=0;mazeStart=-1;if(m==='door'){px=305;py=249;dir=6}if(m==='hill'){px=320;py=298}save()}
function finish(i){
 s.done[i]=true
 if(i===1)s.stage=2
 tone(19)
 s.afterRescue=i<2?i:-1
 go(['seed','box','summit'][i])
}
// The rescue beat runs in world coordinates alongside the regular followers.
let rescue:{id:number,start:number,x:number,y:number,bx:number,by:number,choiceAt?:number,returnAt?:number}|null=null
function startRescue(){
 const id=s.afterRescue
 const [bx,by]=bushes.reduce((best,b)=>D(b[0]-s.x,b[1]-s.y)<D(best[0]-s.x,best[1]-s.y)?b:best)
 rescue={id,start:time,x:s.x+(id?32:-32),y:s.y+12,bx:bx+29,by:by+7}
 s.afterRescue=-1
 save()
}
function rescuedDog(targetX,targetY){
 const event=rescue!
 const t=time-event.start
 const joca=event.id===1
 const back=joca?(event.returnAt??Infinity):1.32
 const x=joca?event.bx:event.x,y=joca?event.by:event.y
 if(t>=back){
   const p=clamp((t-back)/(joca?1.25:1))
   const u=x+(targetX-x)*p,v=y+(targetY-y)*p
   if(joca&&p===1){
     if(s.jocaPause?.choice==='no'){
       const wag=sin(time*23)
       for(let k=0;k<8;k++){
         const u=targetX-7-k*(1.1+.45*wag),v=targetY-9-k*(1.2-.64*wag)
         rect(u-2,v-2,5,5,'#241625');rect(u-1,v-1,3,3,k>5?'#985e3c':'#58414a')
       }
     }
     actor(3,targetX,targetY,6,false)
     return
   }
   actor(event.id+2,u,v,facing(targetX-x,targetY-y),true)
   track(event.id+1,u,v,0)
   if(p===1){rescue=null;entered=time-3}
   return
 }
 if(!joca){
   g.save();g.translate(x,y);g.scale(.56,.56);g.translate(-242,-276)
   snowShake(t)
   g.restore()
   return
 }
 const run=clamp(t/1.1),lift=clamp((t-1.15)*5)
 if(run<1){
   const u=event.x+(x-event.x)*run,v=event.y+(y-event.y)*run
   const heading=facing(x-event.x,y-event.y)
   actor(3,u,v,heading,true);track(2,u,v,heading)
 }else{
   actor(3,x,y,6,false)
   if(lift>0){
     // Raised hind paw and a short arc toward the base of the bush.
     for(let j=0;j<8;j++){
       const u=x-6-j*lift,v=y-6-j*lift*.6
       rect(u-2,v-2,4,5,'#342238');rect(u-1,v-1,2,3,j>4?'#daa071':'#57444c')
     }
     if(lift===1)for(let j=0;j<6;j++){
       const p=(t*2.8+j/6)%1
       rect(x-9-15*p,y-6-10*p+14*p*p,2,1,'#ffd25b')
     }
   }
 }
}
function skipChallenge(){
 const challenge=['maze','ice','hill'].indexOf(mode)
 if(challenge<0&&mode!=='tree')return
 action('Pular',180,()=>{
   if(challenge>=0)return finish(challenge)
   if(s.growth<3){
     s.growth=3;count=0;entered=time;save()
     return
   }
   const defaults=[[0,310,115],[1,288,150],[2,331,155],[3,303,182],[0,272,217],[1,350,220]]
   for(const item of defaults){
     if(s.decor.length>=6)break
     if(s.decor.every(([,x,y])=>D(item[1]-x,item[2]-y)>22))s.decor.push(item)
   }
   while(s.decor.length<6)s.decor.push(defaults[s.decor.length])
   finishTree()
 },navy)
}
function finishTree(){
 if(s.decor.length===6)s.decor.push([])
 s.end=true;go('lights')
}
function controls(){
 let x=stick<0?71:ox,y=stick<0?285:oy
 circle(x,y,46,'#16234988');circle(x,y,42,'#ffffff44');circle(x+jx*26,y+jy*26,18,'#24325ccc');circle(x+jx*26,y+jy*26,14,white)
}
function facing(x,y){return (Math.round(Math.atan2(-x,y)*4/Math.PI)+8)%8}
function cigarette(x:number,y:number,t:number){
 // Lift the near hand from the jacket pocket, take a puff, then lower it.
 const f=clamp((t-.18)/.52)*clamp((1.99-t)/.44)
 const u=Math.round(x-6-5*f),v=Math.round(y-15-12*f)
 for(let j=0;j<7;j++){
   const px=x-2+(u-x+2)*j/6,py=y-18+(v-y+18)*j/6+2*sin(j*.52)
   rect(px-2,py-2,5,5,'#191527');rect(px-1,py-1,3,3,'#464257')
 }
 if(t>.16&&t<1.96){
   rect(u-9,v-1,10,3,'#552b28');rect(u-8,v,8,2,white)
   rect(u-9,v,2,2,f>.9?'#ff681d':'#b35437')
   rect(u-1,v-1,4,4,'#ffc28b')
 }
 // Each wisp starts where the ember was when it was released.
 for(let j=0;j<30;j++){
   const born=.18+j*.06,q=(t-born)/.85
   if(q<0||q>1)continue
   const height=clamp((born-.18)/.52)*clamp((1.99-born)/.44)
   const drift=sin(q*8+born*4)*3*q
   g.save();g.globalAlpha=.75*(1-q)
   rect(x-15-5*height-9*q+drift,y-15-12*height-28*q,2+Math.round(3*q),3,'#e1e6ff')
   g.restore()
 }
 for(let j=0;j<8;j++){
   const q=(t-1.32-j*.055)/1.04
   if(q<0||q>1)continue
   g.save();g.globalAlpha=.58*(1-q)
   circle(x-13-q*34+sin(q*8+j)*3,y-27-q*q*27+sin(j*3)*3,2+Math.round(q*7),'#fff6ec')
   g.restore()
 }
}
function sigh(x,y,t){
 const dip=clamp(t/.42)*clamp((1.65-t)/.54)
 // Hold the feet in place and pivot the head at the scarf.
 g.save();g.beginPath();g.rect(x-26,y-23,52,26);g.clip()
 actor(0,x,y,2);g.restore()
 g.save();g.translate(x,y-23);g.rotate(-.25*dip)
 g.beginPath();g.rect(-26,-29,52,32);g.clip()
 actor(0,0,23,2);g.restore()
 for(let i=0;i<4;i++){
   const p=(t-.36-.09*i)/.82
   if(p<0||p>1)continue
   g.save();g.globalAlpha=.6*(1-p)
   circle(x-12-p*24,y-24+sin(p*3)*5+i,2+Math.round(p*4),white);g.restore()
 }
}
function pauseDialogue(top:number){
 const event=rescue!,pause=s.jocaPause!
 const declined=pause.choice==='no'
 if(pause.choice==='yes'&&!pause.done)return
 const lines=pause.done
   ?declined?['Bora, antes que ela volte e descubra que','não finalizamos a árvore que ela pediu.']
            :['Agora sim, forças pra continuar!','Vamos atrás da estrela!']
   :declined?['Nem no meu próprio jogo eu tenho paz…','Ai, ai, gatita.']
            :['Já que você nos obrigou a pausar,','posso fumar um cigarrinho?']
 panel(72,top,456,82)
 label('Roberto',300,top+17,16,gold)
 lines.forEach((l,i)=>label(l,300,top+41+21*i,16))
 if(declined&&!pause.done){
   circle(297,top+88,4,navy);circle(289,top+96,3,navy)
 }
 if(pause.done){
   action('Continuar',330,()=>{
     rescue=null;trail=[];entered=time
     s.jocaPause=null
     save()
   })
 }else if(!pause.choice){
   const choose=(choice:'yes'|'no')=>{
     pause.choice=choice
     event.returnAt=time-event.start
     event.choiceAt=time
     save()
   }
   button('Sim',246,top+91,98,()=>choose('yes'))
   button('Não',354,top+91,98,()=>choose('no'),navy)
 }
}
function world(dx,dy,dt){
 if(!rescue&&s.jocaPause){
   const {bx,by}=s.jocaPause
   rescue={id:1,start:time-3,x:s.x,y:s.y,bx,by,returnAt:s.jocaPause.choice?0:undefined,choiceAt:s.jocaPause.choice&&!s.jocaPause.done?time:undefined}
 }
 if(!rescue&&s.afterRescue===1&&(dx||dy))startRescue()
 const age=rescue?time-rescue.start:0
 if(rescue?.id===1&&age>=1.1&&rescue.returnAt===undefined&&!s.jocaPause){
   s.jocaPause={bx:rescue.bx,by:rescue.by,done:false}
   save()
 }
 const talking=!!s.jocaPause
 const elapsed=rescue?.choiceAt===undefined?-1:time-rescue.choiceAt
 if(talking&&elapsed>=(s.jocaPause?.choice==="no"?3.6:2.8)&&!s.jocaPause!.done){s.jocaPause!.done=true;save()}
 if(talking){
   dx=dy=0
   dir=2
 }
 const oldX=s.x,oldY=s.y
 let tx=s.x+dx*dt*103,ty=s.y+dy*dt*103
 const barriers=[[241,345,431,432],[450,56,472,139],[530,56,560,140],[190,142,273,226],[65,75,104,170],[553,109,633,190],[674,335,816,445],[371,135,442,196]]
 function ok(x,y){return x>90&&x<920&&y>56&&y<505&&!barriers.some(([l,u,r,b])=>x>l&&x<r&&y>u&&y<b)}
 if(ok(tx,s.y))s.x=tx
 if(ok(s.x,ty))s.y=ty
 const moving=s.x!==oldX||s.y!==oldY
 if(moving&&!rescue&&s.afterRescue===0)startRescue()
 if(moving){
   dir=facing(s.x-oldX,s.y-oldY)
   trail.unshift([s.x,s.y,dir,D(s.x-oldX,s.y-oldY)])
   if(trail.length>160)trail.pop()
 }
 let X=Math.round(Phaser.Math.Clamp(320-s.x,-360,0)),Y=Math.round(Phaser.Math.Clamp(180-s.y,-240,0))
 g.save();g.translate(X,Y);g.drawImage(village,0,0,1000,600)
 chimney();pine(500,476,54);forest()
 daylight()
 if(moving)track(0,s.x,s.y,dir)
 let near=-1
 spots.forEach(([x,y,name],i)=>{
 if(s.done[i])return
 if(i<2)dog(i,x,y,0,false,1,X,Y);if(i===2)star(x,y,19)
 if(i===3&&y+Y>=0&&y+Y<=360&&x+X>=0&&x+X<=640)label(name,x,Math.max(55-Y,y-49),15,gold,4)
 if(D(s.x-x,s.y-y)<61)near=i
 })
 // Follow by distance along the path, interpolating even between close samples.
 for(let i=1;i>=0;i--)if(s.done[i]){
   const spacing=38*(i+1)
   let remaining=spacing,x=s.x,y=s.y,d=0
   for(let j=0;j<trail.length-1;j++){
     const [ax,ay,heading,len]=trail[j], [bx,by]=trail[j+1]
     const f=Math.min(1,remaining/len)
     x=ax+(bx-ax)*f;y=ay+(by-ay)*f;d=heading
     remaining=Math.max(0,remaining-len)
     if(!remaining)break
   }
   x+=remaining/spacing*(i?32:-32)
   y+=remaining/spacing*12
   if(talking&&s.jocaPause?.choice){
     // Gather beside Roberto before the dialogue ends, independent of the old trail.
     const f=i||elapsed<0?1:clamp(elapsed/.8)
     const u=s.x+(i?32:-32),v=s.y+12
     if(i)rescuedDog(u,v)
     else actor(2,x+(u-x)*f,y+(v-y)*f,f<1?facing(u-x,v-y):0,f<1)
     continue
   }
   if(rescue?.id===i){rescuedDog(x,y);continue}
   const phase=s.afterRescue>=0||rescue?0:(time-entered)%8
   if(i===1&&phase>3&&phase<5.2&&time-affection[i]>1.65){
     const angle=(phase-3)*Math.PI*2/2.2
     x+=16*sin(angle);y+=10*(1-Math.cos(angle))
     d=facing(Math.cos(angle),sin(angle))
     track(i+1,x,y,d)
     dog(i,x,y,d,true,1,X,Y)
   }else if(!i&&phase>1&&phase<2.6&&time-affection[i]>1.65){
     sniffSpot??={x,y}
     const catchUp=clamp((phase-1.58)/1.02)
     x=sniffSpot.x+(x-sniffSpot.x)*catchUp
     y=sniffSpot.y+(y-sniffSpot.y)*catchUp
     const dip=sin(clamp((phase-1)/.67)*Math.PI)
     g.save();g.translate(x,y);g.translate(-10,-4);g.rotate(.28*dip);g.translate(10,4);g.translate(-x,-y)
     dog(i,x+dip*sin(phase*18),y,dip>.01?6:d,catchUp>0&&moving,1,X,Y);g.restore()
     if(catchUp>0&&moving)track(i+1,x,y,d)
   }else{
     if(!i)sniffSpot=null
     if(moving&&!remaining)track(i+1,x,y,d)
     dog(i,x,y,d,moving,1,X,Y)
   }
 }
 if(s.jocaPause?.choice==='no'&&elapsed>=0&&elapsed<1.65)sigh(s.x,s.y,elapsed)
 else{
   actor(0,s.x,s.y,dir,moving)
   if(s.jocaPause?.choice==='yes'&&elapsed>=0&&elapsed<2.8)cigarette(s.x,s.y,elapsed)
   else frost(s.x,s.y,dir)
 }
 g.restore()
 if(!rescue&&s.afterRescue<0)thought()
 if(talking){
   // Reserve space for the full bush and the dogs, including their feet.
   const bottom=Math.max(rescue!.by+Y,s.y+Y+12)
   pauseDialogue(bottom<236?244:10)
   return
 }
 let ready=s.done.every(Boolean)
 spots.forEach(([x,y,n],i)=>{if(i!==3||!ready)return
 if(x+X>42&&x+X<598&&y+Y>74&&y+Y<355)return;let a=x+X-320,b=y+Y-180,r=Math.max(Math.abs(a)/264,Math.abs(b)/115)
 if(y+Y<0||y+Y>360||x+X<0||x+X>640)label(n,320+a/r,180+b/r,14,gold,5)})
 if(!talking){panel(9,7,278,36);label(ready?'Volte à árvore para plantar':!s.done[0]?'Encontre Snow • Toque A':!s.done[1]?'Encontre Joca • Toque A':'Encontre a estrela • Toque A',148,25,15,white,0,264)}
 controls()
 let use=()=>{if(!talking&&near>=0&&s.done.slice(0,near).every(Boolean))go(['maze','ice','hill','tree'][near])}
 actions.push(()=>{
   circle(controlX,301,36,gold);circle(controlX,301,34,navy);circle(controlX,301,30,near>=0?red:'#56618b')
   label('A',controlX,301,25);hits.push([controlX,301,78,78,use])
 if(near>=0)label(!s.done.slice(0,near).every(Boolean)?'Siga a missão':spots[near][2],controlX,244,14,white,4,94)
 })
}
const maze=['.#.............#...', '.#.###.#######.###.', '.#...#...#...#...#.', '.###.###.#.#.###.#.', '.#.....#.#.#.....#.', '.#######.###.#.#.#.', '...#.....#...#.#.#.', '##.#.#####...###.#.', '.#...#.....#.#...#.', '.#####.###.#.#.###.', '...#.......#.#.#...', '.###.#####.###.###.', '.........#.........']
const lake=['.#.####....', '..#.#.##...', '#...##....#', '#..........', '...####....', '..#....#...', '##.....#.##', '..#.#......', '#...#..##..']
const lakes=[
 ['..#.......#','......#....','#..#...#...','..#..##..#.','....#..##..','..#..#....#','........#..','.......##.#','...#.......'],
 ['.##..#.#..#','..#....#.#.','..#.#...#..','#...###..#.','.#..###....','..###..#.#.','..#........','.#..#..#...','.#.........'],
 lake
]
const switches=[[3,3],[4,1],[7,4]]
const cracks=[[0,5],[3,4],[5,2],[8,6],[6,0]]
let iceError='',errorUntil=0
function retryIce(reason=''){
 px=py=count=0;entered=time;lock=time+.3
 iceError=reason;errorUntil=time+1.4
 if(reason)tone(-9)
}
function iceLanding(){
 if(s.stage===1){
   const j=switches.findIndex(([x,y])=>px===x&&py===y)
   if(j===count){count++;tone(14)}
   else if(j>count)return retryIce('Ordem incorreta')
 }
 if(s.stage===2)count++
 if(px===10&&py===8){
   if(s.stage===1&&count<3)return retryIce('Faltam interruptores')
   if(s.stage===2)return finish(1)
   s.stage++;tone(18);go('ice');return
 }
 if(s.stage===2&&count>=18)retryIce('Sem movimentos')
}
const bells=[[0,12],[18,0],[8,6]]
function bell(x,y){
 rect(x-2,y-8,4,3,navy);rect(x-6,y-5,12,10,navy)
 rect(x-4,y-5,8,8,'#ef8e29');rect(x-3,y-4,5,6,gold)
 rect(x-7,y+3,14,3,navy);rect(x-6,y+3,12,2,gold);rect(x-2,y+6,4,2,navy)
}
function restoreBoard(){
 // Older saves use different walls and goals.
 if((mode==='maze'||mode==='ice')&&(mode==='ice'?lakes[s.stage]:maze)[py]?.[px]!=='.')px=py=count=0
}
function puzzles(dx,dy,dt){
 const ice=mode==='ice',hill=mode==='hill',grid=ice?lakes[s.stage]:maze
 g.drawImage(village,0,0,640,360);rect(112,43,416,291,ice?"#6899c8":"#c2d4f6")
 if(hill){
 for(let i=0;i<5;i++){
 let y=103+i*38
 rect(120,y,400,4,'#a7bce1')
 for(let j=0;j<3;j++){
 let x=115+(((time-entered)*(89+i*13)+j*160+i*17)%480)
 if(i%2)x=640-x
 if(x<115||x>525)continue
 circle(x,y,14,'#617cac');circle(x,y-2,12,'#eefaff');circle(x-3,y-5,5,'white')
 if(D(px-x,py-11-y)<21){py=304;tone(-9)}
 }}
 const prevX=px,prevY=py
 px=Phaser.Math.Clamp(px+dx*dt*92,135,505);py=Phaser.Math.Clamp(py+dy*dt*92,60,312)
 for(const [j,[x,y]] of [[207,190],[463,64]].entries()){
   if(count&(1<<j))continue
   bell(x,y)
   if(D(px-x,py-y)<20){count|=1<<j;tone(15)}
 }
 if(count===3)star(320,62,15)
 actor(0,px,py,dx||dy?facing(dx,dy):4,px!==prevX||py!==prevY)
 frost(px,py,dx||dy?facing(dx,dy):4)
 if(count===3&&D(px-320,py-62)<23)finish(2)
 }else{
 let n=ice?31:21,x0=320-n*(grid[0].length-1)/2,y0=ice?65:62
 grid.forEach((row,b)=>[...row].forEach((tile,a)=>{
 let x=x0+a*n,y=y0+b*n
 rect(x-n/2,y-n/2,n-1,n-1,ice?'#80caef':'#e1ebff')
 if(tile==='#'){if(ice){circle(x,y,14,'#446397');circle(x,y-2,11,'#d1fbff')}else pine(x,y+10,24)}
 else if(ice)rect(x-13,y-13,14,2,'#c2f5ff')
 else if((a+b)%2===0){rect(x-5,y,4,6,'#b6c9ec');rect(x+3,y-5,4,6,'#b6c9ec')}
 }))
 if(ice&&s.stage===1){
   switches.forEach(([a,b],j)=>{
     circle(x0+n*a,y0+n*b,13,j<count?'#208067':navy)
     label(j+1,x0+n*a,y0+n*b,17,gold)
   })
   for(const [a,b] of cracks){
     const x=x0+n*a,y=y0+n*b
     for(let k=0;k<6;k++)rect(x+(k%3)*3-5,y-12+4*k,5,5,'#603575')
   }
 }
 if(!ice)bells.forEach(([a,b],j)=>{
   if(!(count&(1<<j)))bell(x0+a*n,y0+b*n)
 })
 let endX=grid[0].length-1,endY=grid.length-1
 if(ice){
   const x=x0+n*10,y=y0+n*8
   if(s.stage===0){circle(x-4,y-4,7,gold);circle(x-4,y-4,3,navy);rect(x,y,4,12,gold);rect(x,y+8,9,4,gold)}
   else star(x,y,13)
   if(s.stage===2){
     rect(140,330,360,4,navy);rect(140,330,360*Math.max(0,1-(time-entered)/45),4,gold)
     if(time-entered>=45)retryIce('O lago congelou!')
   }
 }
 actor(ice?3:2,x0+n*endX+(ice?38:0),y0+n*endY+10,0,false,ice?1:.8)
 if(ice){circle(x0+n*px,y0+n*py,11,red);circle(x0+n*px-3,y0+n*py-3,4,gold)}
 else {
   const f=Math.min(1,(time-mazeStart)/.15)
   actor(0,x0+n*(px+(mazeX-px)*(1-f)),y0+n*(py+(mazeY-py)*(1-f))+9,dir,f<1,.56)
 }
 if((dx||dy)&&time>lock){
 let a=Math.abs(dx)>Math.abs(dy)?Math.sign(dx):0,b=a?0:Math.sign(dy);dir=facing(a,b)
 if(!ice&&grid[py+b]?.[px+a]==='.'){mazeX=px;mazeY=py;mazeStart=time;footstep()}
 const oldX=px,oldY=py
 let broken=false
 while(grid[py+b]?.[px+a]==='.'){
   px+=a;py+=b;if(!ice)break
   if(s.stage===1&&cracks.some(([x,y])=>x===px&&y===py)){broken=true;break}
 }
 tone(ice?9:-4,.07);lock=time+(ice?.32:.155)
 if(!ice)bells.forEach(([x,y],j)=>{
   if(px===x&&py===y&&!(count&(1<<j))){count|=1<<j;tone(17)}
 })
 if(ice){
   if(broken)retryIce('Gelo quebrado!')
   else if(px!==oldX||py!==oldY)iceLanding()
 }else if(px===endX&&py===endY&&count===7)finish(0)
 }
 if(ice){
   action('Reiniciar',280,()=>retryIce())
   if(time<errorUntil&&iceError)label(iceError,320,188,20,white,5)
 }
 }
 controls();panel(99,5,442,36)
 const total=[1,2,4].filter(bit=>count&bit).length
 label(hill?(count===3?'Pegue a estrela!':'Desvie das bolas e pegue os sinos • '+total+'/2'):ice?['1/3  Deslize a bola até a chave do Joca','2/3  Pare em 1, 2, 3 e ★ • evite as rachaduras','3/3  Salve Joca • '+(18-count)+' jogadas • '+Math.ceil(45-time+entered)+'s'][s.stage]:count===7?'Encontre Snow!':'Pegue os sinos e encontre Snow • '+total+'/3',320,23,15,white,0,428)
 action('Voltar',230,()=>go('map'))
}
function ornament(i,x,y){
 if(i===4)return star(x,y,19)
 rect(x-4,y-15,8,7,gold);circle(x,y,12,navy);circle(x,y,10,[red,gold,'#5ecfff','#eb88d3'][i]);rect(x-5,y-6,5,4,'white')
}
const seq=[0,2,1,0,3,2]
function tree(){
 g.drawImage(village,0,0,640,360);rect(0,0,640,360,"#11194277");let h=[0,49,90,218][s.growth],n=s.decor.length
 if(h)pine(313,285,h)
 rect(287,266,52,29,'#9d3944');rect(282,261,62,9,'#f56755')
 let message=['Plante a semente do Snow','Regue o broto','Repita a sequência de cores','Arraste os enfeites do Joca para a árvore'][s.growth]
 if(n>=6)message=n===6?'Ligue o pisca-pisca':'Arraste a estrela até o topo'
 panel(95,4,450,36);label(message,320,22,16)
 if(s.growth<2)action(s.growth?'Regar':'Plantar',330,()=>{s.growth++;entered=time;save()})
 else if(s.growth===2){
 const preview=time-entered<3
 label(preview?'Memorize as seis cores':'Toque nas cores de memória',320,125,16,white,4)
 seq.forEach((i,j)=>{if(preview||j<count)ornament(i,212+j*40,84);else circle(212+j*40,84,10,navy)
 if(j<count)rect(201+j*40,102,22,4,gold)})
 action('Rever',280,()=>{count=0;entered=time})
 for(let i=0;i<4;i++){let y=98+i*60;circle(105,y,25,navy);ornament(i,105,y);hits.push([105,y,68,58,()=>{
 if(preview)return
 count=seq[count]===i?count+1:0;if(!count)entered=time;tone(count?i*3:-12)
 if(count===seq.length){s.growth++;save()}
 }])}
 }else{
 s.decor.slice(0,6).forEach(([i,x,y])=>ornament(i,x,y))
 if(n<6){
 for(let i=0;i<4;i++){let y=98+i*60;circle(105,y,25,navy);ornament(i,105,y);hits.push([105,y,68,58,()=>drag=i])}
 label(n+'/6',105,55,17,gold,4)
 }else if(n===6)action('Acender',330,()=>{s.decor.push([]);save()})
 else{
 for(let i=0;i<30;i++){let y=102+i*5;circle(313+sin(i*.63)*i*2,y,3,i%2?white:gold)}
 circle(313,67,17,'#fffbb055');circle(105,181,30,navy);star(105,181,22);hits.push([105,181,74,74,()=>drag=4])
 }
 if(drag>=0)ornament(drag,mx,my)
 }
}
const cabin=new Image()
cabin.src='cabin.png?v='+version
const clamp=(value:number)=>Math.max(0,Math.min(1,value))
function envelope(x,y){
 rect(x-14,y-9,28,19,'#672d35');rect(x-13,y-8,26,16,white)
 for(let i=0;i<7;i++){
   rect(x-12+i*2,y-7+i,2,2,'#cd9963')
   rect(x+10-i*2,y-7+i,2,2,'#cd9963')
 }
 circle(x,y+1,4,red)
}
function letterPaper(){
 rect(0,0,640,360,'#1b0d27a6')
 panel(74,23,462,312,'#fff0ce')
}
function morning(dx,dy,dt){
 const t=time-entered
 g.drawImage(cabin,0,0,640,360)
 if(mode!=='door')portrait()
 if(viewing){actor(0,px,py,dir,false,1.38);portrait();return}
 if(mode==='wake'){
   if(t<3.2){
     const sit=clamp((t-2.4)/.8)
     g.save();g.beginPath();g.rect(150,100,85,83);g.clip()
     actor(0,186,218-18*sit,0,false,1.38)
     g.restore()
     if(t<2.2)label('z Z',213,144-5*sin(t*3),14,white,3)
   }else if(t<4){
     const hop=clamp((t-3.2)/.8)
     actor(0,186+66*hop,201+40*hop-24*sin(hop*Math.PI),6,true,1.38)
   }else{
     const walk=clamp((t-4)/1.3)
     actor(0,252+53*walk,241+8*walk,walk<1?6:4,walk<1,1.38)
   }
   const pick=clamp((t-5.45)/.5)
   envelope(305+16*pick,170+39*pick)
   g.globalAlpha=1-clamp((t-.35)/2.4)
   rect(0,0,640,360,'#060617');g.globalAlpha=1
   if(t>1)action('Pular',180,()=>go('note'),navy)
   if(t>=6.35){tone(16);go('note')}
 }else if(mode==='note'){
   actor(0,305,249,4,false,1.38)
   letterPaper()
   label('Bom dia, meu amor!',305,58,22,'#a02c42')
   ;['Fui ao mercado terminar as compras da nossa ceia de Natal.',
     'A tempestade de ontem fez uma bagunça por aqui.',
     'O Snow e o Joca saíram para procurar nossas coisas',
     'de Natal e ainda não voltaram.',
     'Você pode encontrá-los e me ajudar a preparar',
     'nossa árvore enquanto estou fora?',
     'Prometo trazer algo gostoso para você!'].forEach((line,j)=>
       label(line,305,91+j*21+Math.floor((j+2)/3)*6,15,navy,0,438))
   label('Te amo, gatita.',305,261,17,'#a02c42')
   action('Guardar bilhete',330,()=>go('surprise'))
 }else if(mode==='surprise'){
   const jump=sin(Math.PI*clamp(t/.44))
   const x=305+Math.round(3*sin(t*49)*(1-clamp(t/.75)))
   const y=249-Math.round(21*jump)
   actor(0,x,y,0,false,1.38)
   label('!',x,y-86-5*jump,29,gold,5)
   if(t>.46){
     panel(78,16,454,98)
     for(let i=0;i<6;i++)rect(293+2*i,112+2*i,24-4*i,2,navy)
     label('Roberto',305,37,18,gold)
     label('Não vai dar tempo nem pra uma pausa',305,65,17)
     label('pro cigarro… Ai, ai, ai!',305,90,17)
     action('Continuar',330,()=>go('door'))
   }
 }else{
   const leave=()=>{s.outside=true;s.x=355;s.y=460;dir=0;go('map')}
   if(count){
     const dist=D(527-px,193-py)
     if(dist<5){leave();return}
     dx=(527-px)/dist;dy=(193-py)/dist
   }
 const prevX=px,prevY=py
   px=Phaser.Math.Clamp(px+dx*dt*130,249,570)
   py=Phaser.Math.Clamp(py+dy*dt*130,px<365?243:200,px>450?269:325)
   if(D(527-px,193-py)<25){leave();return}
   if(dx||dy)dir=facing(dx,dy)
   actor(0,px,py,dir,px!==prevX||py!==prevY,1.38)
   panel(114,12,368,36);label('Toque na porta ou caminhe até ela',298,30,16)
   action('Sair',330,()=>count=1)
   hits.push([523,115,112,154,()=>count=1])
   controls();portrait()
 }
}
const scenes={
 seed:[2,'Snow','Au, au! Olha o que eu desenterrei na neve!','Snow encontrou a semente. Vamos procurar o Joca!'],
 box:[3,'Joca','Eu só fui buscar a bolinha…','Joca está com todos os enfeites, só falta a estrela.'],
 summit:[0,'Roberto','Achei a estrela!','Hora de voltar para casa e montar a árvore.'],
 welcome:[1,'Thalita','Voltei, amor! Trouxe tudo para a nossa ceia!','Você conseguiu… A árvore ficou linda! ♥']
}
function dialogue(){
 const [who,name,line,detail]=scenes[mode]
 const t=time-entered
 panel(47,24,490,121)
 actor(who,99,120,0,false,who>=2?2:1.5)
 label(name,327,51,19,gold)
 label(line.slice(0,Math.floor(t*42)),327,82,15,white,0,385)
 label(detail.slice(0,Math.max(0,Math.floor((t-1)*42))),327,111,15,white,0,385)
 if(mode==='box'){
   circle(334,267,3,white);circle(342,273,4,white)
   panel(29,278,490,66)
   label('Já encontrei 2 cachorros e ainda não consegui',274,292,14)
   label('fazer uma pausinha…',274,311,14)
   label('O que não faço por você, gatita!',274,330,14)
 }
 action('Continuar',330,()=>go(mode==='welcome'?'final':'map'))
}
function groceries(x:number,y:number,front:boolean){
 const shade=front?'#843128':'#124034'
 rect(x-4,y,9,2,'#582d26')
 rect(x-5,y+1,2,5,'#582d26');rect(x+3,y+1,2,5,'#582d26')
 rect(x-9,y+5,18,14,'#371d24')
 rect(x-8,y+6,16,12,shade)
 rect(x-8,y+6,13,10,front?'#c64637':'#327451')
 rect(x-8,y+6,16,2,'#f5c67c')
 rect(x-3,y+8,2,8,gold);rect(x-6,y+11,8,2,gold)
}
// Meet on either side of Thalita, then turn toward her as she stops.
function greetingDogs(t:number,leaving:boolean){
 for(let i=0;i<2;i++){
   const start=i?239:179,meet=i?416:358
   const look=i?3:5
   const duration=i?1.32:1.48
   const p=clamp((t-(leaving?0:i?.24:.46))/(leaving?duration:2.45))
   const ease=p*p*(3-2*p)
   const arc=sin(Math.PI*ease)
   const bob=(1+sin(time*5+i*2))*1.2
   if(!leaving){
     const x=start+(meet-start)*ease
     const y=298-14*ease+arc*(i?17:7)
     const turn=i?(p<.87?7:p<.91?0:p<.95?1:p<.98?2:3):5
     const heading=p<.84?6:turn
     const hop=8*sin(Math.PI*clamp((t-2.92+i*.2)/.47))**2
     dog(i,x,y-bob-hop,heading,p>0&&p<.98,1.4)
   }else{
     const x=meet+((i?443:243)-meet)*ease+(i?28*arc:0)
     const y=284-ease+arc*(i?22:12)
     const heading=i
       ? (p<.05?look:p<.1?4:p<.15?5:p<.32?6:p<.47?7:p<.57?0:p<.68?1:p<.86?2:p<.95?1:0)
       : (p<.05?look:p<.1?4:p<.15?3:p<.86?2:p<.95?1:0)
     const hop=10*sin(Math.PI*clamp((t-duration+.05)/.44))**2
     dog(i,x,y-bob-hop,heading,p>.04&&p<.96,1.4+.27*ease)
   }
 }
}
function shopping(){
 const t=time-entered,f=clamp(t/3)
 const x=Math.round(571-184*f)
 const walking=f<1
 const k=Math.floor(time*13)%8
 // Match the hand and shoulder offsets of the profile walk in walk.ts.
 const swing=walking?[3,2,0,-2,-3,-2,0,2][k]:0
 const bob=walking&&[0,2,3,4,6,7].includes(k)?-2:0
 actor(0,286,266,6,false,1.65)
 groceries(x+6-Math.round(1.65*swing),246+bob,false)
 actor(1,x,266,2,walking,1.65)
 groceries(x-3+Math.round(1.65*swing),248+bob,true)
 greetingDogs(t,false)
 if(f===1)dialogue()
 else action('Pular',180,()=>{entered=time-3},navy)
}
function chimney(){
 // Replace the painted plume with adjacent snow, leaving the chimney rim intact.
 g.save()
 g.beginPath()
 g.moveTo(390,282)
 for(const [x,y] of [[390,276],[381,269],[381,257],[394,245],[409,233],[423,233],[437,249],[431,264],[408,276],[403,282]])g.lineTo(x,y)
 g.clip()
 g.drawImage(village,58,0,1000,600)
 g.restore()
 rect(390,280,14,4,'#472742')
 g.save()
 for(let i=0;i<7;i++){
   const p=(time/2.8+i/7)%1
   const x=Math.round(397+27*p*p+sin(8*p+time*1.6)*p*7)
   const y=Math.round(282-69*p)
   const r=Math.round(4+9*p)
   g.globalAlpha=.9*(1-p*p)
   for(let j=-r;j<=r;j+=2){
     const w=Math.round(Math.sqrt(r*r-j*j))
     rect(x-w,y+j,2*w,2,j>r*.45?'#dcbcd4':j<0?'#fff4e3':'#f8dfe2')
   }
 }
 g.restore()
}

function group(t=1){
 if(mode==='final'){
   const elapsed=time-entered
   const run=clamp(elapsed/.86),close=clamp((elapsed-.86)/.34)
   const ease=close*close*(3-2*close)
   const sway=Math.round(1.4*ease*sin((elapsed-1.2)*3))
   const x=Math.round(286+31*run+7*ease)+sway,y=673-x+2*sway
   // Leave the shopping bags in the snow when Thalita runs to Roberto.
   groceries(393,246+Math.round(run*2),false)
   groceries(384,248,true)
   actor(0,x,266,6,run<1,1.65)
   actor(1,y,266,close>.63?3:2,run<1,1.65)
   if(close>.3){
     // Fixed-length knit sleeve poses, from the shoulder around the coat.
     const pose=close<.5?0:close<.72?1:2
     if(pose===2){
       // Cover the idle hands with the lower edges of both coats.
       rect(x+2,241,9,5,"#241d2b")
       rect(x+3,241,6,3,"#413748")
       rect(y-14,241,7,4,"#9d6546")
       rect(y-12,242,5,5,"#eac097")
     }
     const elbowX=y-[5,7,9][pose],elbowY=[241,239,236][pose]
     const wristX=elbowX-[7,10,11][pose],wristY=elbowY-[0,3,4][pose]
     const seam=(ax,ay,bx,by,r,color)=>{
       for(let j=0;j<=10;j++)circle(Math.round(ax+(bx-ax)*j/10),Math.round(ay+(by-ay)*j/10),r,color)
     }
     for(const [r,color] of [[6,'#240f18'],[4,'#c98e64']] as const){
       seam(y,233,elbowX,elbowY,r,color)
       seam(elbowX,elbowY,wristX,wristY,r,color)
     }
     seam(y,232,elbowX,elbowY-1,3,'#fff1d0')
     seam(elbowX,elbowY-1,wristX,wristY-1,3,'#ffe6c1')
     rect(wristX-6,wristY-4,7,8,'#2a1215')
     rect(wristX-5,wristY-3,5,6,'#db7843')
     rect(wristX-5,wristY-3,5,4,'#ffc284')
   }
   if(close===1)label('♥',337,175+sin(elapsed*4)*3,22,'#ff4663',4)
   greetingDogs(elapsed,true)
   return
 }
 actor(0,296,271,0,false,1.8);actor(1,343+(1-t)*56-(mode==="home"?0:12*t),271,t<1?2:0,t<1,1.8)
 dog(0,229,279,0,false,1.72);dog(1,404,279,0,false,1.65)
}
const controlX=588
let actions:(()=>void)[]=[]
function action(text:string,y:number,fn:()=>void,color=red){
 if(text==='Pular'){
   actions.push(()=>button(text,48,24,80,fn,navy))
   return
 }
 actions.push(()=>{
   const finalButton=text==='Rever final'||text==='Missão final'
   const lines=finalButton?text.split(' '):
     text==='Jogar de novo'?['Jogar','de novo']:
     text.length>10?text.split(/ (?!.* )/):[text]
   panel(controlX-45,y-20,90,40,color)
   lines.forEach((line,i)=>label(line,controlX,y+(i-(lines.length-1)/2)*15,14,white,0,82,finalButton?'1px':'0.85px'))
   hits.push([controlX,y,90,42,fn])
 })
}
function drawControls(){
 for(const draw of actions)draw()
}
function frost(x,y,d,size=1){
 const p=(time%2.35)/1.24
 if(p>=1)return
 const side=d>4?1:-1
 g.save()
 g.globalAlpha=.61*sin(p*Math.PI)
 for(let i=0;i<4;i++){
   const u=x+side*size*((d===4?15:d?10:2)+17*p+i*2)
   const v=y-size*(26+10*p+i+sin(i*4+p*6)*1.8)
   circle(Math.round(u),Math.round(v),Math.max(2,Math.round((2+4*p)*size)),'#fffaff')
 }
 g.restore()
}
function snowShake(t:number){
 const k=clamp((t-.18)/1.2),strength=sin(k*Math.PI)
 g.save();g.translate(242+sin(t*40)*5*strength,276)
 g.rotate(sin(t*35)*.15*strength)
 actor(2,0,0,0,false,2.25)
 g.restore()
 for(let j=0;j<48;j++){
   const p=(t-.22-(j%9)*.085)/.95
   if(p<=0||p>=1)continue
   g.save();g.globalAlpha=1-p*p
   const x=242+(j%2?1:-1)*(13+(j%7*13+35)*p)
   const y=246-j%5*6-(70+j%6*18)*p+152*p*p
   rect(x,y,3+j%3,3+j%3,white);g.restore()
 }

}

function render(dt){
 actions=[]
 if(screenHelp)dt=0
 hits=[];time+=dt;ambience()
 if(bg.naturalWidth)g.drawImage(bg,0,0,640,360)
 let dx=jx+(keys['ArrowRight']?1:0)-(keys['ArrowLeft']?1:0),dy=jy+(keys['ArrowDown']?1:0)-(keys['ArrowUp']?1:0),r=Math.max(1,D(dx,dy))
 dx/=r;dy/=r
 if(mode==='home'){
 action('Atualizar',180,refreshGame,navy)
 label(version?'v1.'+version:'dev',76,56,13,white,3)
 label('Nosso',320,62,55,white,7);label('Natal',320,117,61,gold,7)
 star(177,96,8);star(463,96,8);group()
 if(s.outside||s.paused||s.end||s.growth||s.done.some(Boolean))
   action('Reiniciar tudo',230,()=>resetPrompt=true,navy)
 action(s.paused?'Continuar':s.end?'Rever final':s.outside||s.growth||s.done.some(Boolean)?'Continuar':'Começar',330,continueGame)
 }else if(['wake','note','surprise','door'].includes(mode))morning(dx,dy,dt)
 else if(['camera','photo','credits'].includes(mode))album()
 else if(mode==='lights')lightVillage()
 else if(mode==='welcome')shopping()
 else if(mode in scenes){
   actor(0,320,271,0,false,1.8)
   dog(0,250,279,0,false,1.72)
   if(mode!=='seed')dog(1,390,279,0,false,1.65)
   if(mode==='summit')star(320,176,12)
   dialogue()
 }
 else if(mode==='map')world(dx,dy,dt)
 else if(['maze','ice','hill'].includes(mode))puzzles(dx,dy,dt)
 else if(mode==='tree')tree()
 else{
 let t=time-entered
 group(mode==='final'?Math.min(1,t/2):1)
 if(mode==='final'){
 if(t>2){label('Feliz Natal, Honjito!',320,87,30,gold,6);action('Abrir carta',330,()=>go('letter'))}
 }else if(mode==='letter'){
 letterPaper()
 label('Meu amor,',305,51,22,'#a02c42')
 const lines=[
   'Se a vida fosse um jogo, eu escolheria você',
   'em todas as partidas.',
   'Amo quem você é e amo ainda mais',
   'quem somos juntos.',
   'Não sei o que o futuro guarda para nós, mas espero',
   'que nunca nos falte essa cumplicidade que temos hoje.',
   'Não importa onde estejamos,',
   'ter um ao outro sempre será suficiente.'
 ]
 lines.forEach((line,i)=>label(line,305,[82,103,132,153,182,203,232,253][i],15,navy,0,432))
 label('Feliz Natal, meu amor!',305,285,16,navy)
 label('Te amo, sua gatita. ♥',305,310,17,'#a02c42')
 action('Continuar',330,()=>go('camera'))
 }else{
 panel(98,20,444,143);label('Missão especial',320,49,23,gold);label('Saia do jogo e vamos abrir nossos presentes',320,81,16);label('embaixo da nossa árvore de Natal.',320,103,16);label('Feliz Natal!',320,134,21,gold)
 action('Salvar foto',280,saveCard)
 action('Jogar de novo',330,()=>resetGame('home'),navy)
 }}
 if(!['wake','note','surprise','door','photo','credits','letter'].includes(mode))snow()
 if(mode==='wake'&&time-entered<1){drawControls();return}
 skipChallenge()
 if(statusText())label(statusText(),320,159,15,gold,4)
 if(!resetPrompt&&!screenHelp){
   actions.push(()=>{
     button(sound?'♫':'×',controlX,30,46,()=>{sound=!sound;if(!sound)stopEffects()},navy)
     if(mode!=='home')homeButton(130)
     screenControl(80)
   })
 }
 if(screenHelp){actions=[];screenControl(80)}
 if(resetPrompt){
   rect(0,0,640,360,'#101632cc')
   panel(96,91,448,178)
   label('Reiniciar tudo?',320,124,23,gold)
   label('As missões e a decoração da árvore serão apagadas.',320,161,14)
   label('Você voltará ao início da aventura.',320,183,14)
   hits=[[320,180,640,360,()=>{}]]
   actions=[]
   action('Cancelar',230,()=>resetPrompt=false,navy)
   action('Reiniciar',280,()=>resetGame('map'))
 }
 drawControls()
}
const page=document as Document & {webkitFullscreenElement?:Element,webkitExitFullscreen?:()=>void}
const root=document.documentElement as HTMLElement & {webkitRequestFullscreen?:()=>void}
const full=()=>!!(page.fullscreenElement||page.webkitFullscreenElement)
const installed=()=>matchMedia('(display-mode: standalone)').matches || (navigator as any).standalone
let screenHelp=false
async function toggleScreen(){
 try{
   if(full()){
     if(page.exitFullscreen)await page.exitFullscreen()
     else page.webkitExitFullscreen?.()
   }else if(installed())screenHelp=true
   else if(root.requestFullscreen && page.fullscreenEnabled)await root.requestFullscreen({navigationUI:'hide'})
   else if(root.webkitRequestFullscreen)root.webkitRequestFullscreen()
   else screenHelp=true
 }catch{screenHelp=true}
}
function homeButton(y:number){
 button('',controlX,y,46,()=>{
   s.paused={mode,px,py,count,dir,elapsed:time-entered}
   keys={}
   go('home')
 },navy)
 rect(controlX-9,y,18,10,white)
 rect(controlX+5,y-8,3,7,red)
 for(let k=0;k<6;k++)rect(controlX-1-2*k,y-10+2*k,2+4*k,2,gold)
 rect(controlX-3,y+3,6,7,navy)
}
let resetPrompt=false
function resetGame(destination:'home'|'map'){
 resetPrompt=false
 try{sessionStorage.removeItem(resumeKey)}catch{}
 s=fresh()
 keys={}
 dir=0
 go(destination==='map'?'wake':'home')
}
function continueGame(){
 const paused=s.paused
 if(!paused)return go(s.end?'welcome':s.growth?'tree':s.outside?'map':'wake')
 s.paused=null
 go(paused.mode)
 px=paused.px;py=paused.py;count=paused.count;dir=paused.dir
 entered=time-paused.elapsed;restoreBoard()
}
function screenControl(y:number){
 const inward=full()||installed()
 if(!screenHelp){
 button('',controlX,y,46,toggleScreen,navy)
 for(const a of [-1,1])for(const b of [-1,1]){
   const x=controlX+a*(inward?3:10),v=y+b*(inward?3:10)
   const dx=a*(inward?1:-1),dy=b*(inward?1:-1)
   for(let k=0;k<7;k++){rect(x+dx*k-1,v-1,3,3,white);rect(x-1,v+dy*k-1,3,3,white)}
 }
 return
 }
 rect(0,0,640,360,'#101632bb')
 panel(74,87,492,184)
 label(installed()?'Modo aplicativo':'Tela cheia indisponível neste navegador',320,119,19,gold)
 label(installed()?'Para sair, volte à tela de início do celular.':'No iPhone, abra o jogo no Safari e toque em Compartilhar.',320,158,14)
 label(installed()?'Para jogar com as barras, abra o link no navegador.':'Escolha “Adicionar à Tela de Início” e abra pelo ícone.',320,183,14)
 hits=[[320,180,640,360,()=>{}]]
 action('Entendi',330,()=>screenHelp=false)
}
for(const event of ['fullscreenchange','webkitfullscreenchange']){
 document.addEventListener(event,()=>requestAnimationFrame(()=>window.dispatchEvent(new Event('resize'))))
}
document.addEventListener('webkitfullscreenerror',()=>screenHelp=true)
function point(e){let b=e.target.getBoundingClientRect();return [(e.clientX-b.left)*C.width/b.width,(e.clientY-b.top)*360/b.height]}
function input(canvas){
 canvas.onpointerdown=e=>{
 if(!a){a=new AudioContext();loadEffects()}a.resume();canvas.setPointerCapture(e.pointerId)
 let [x,y]=point(e);mx=x;my=y
 for(let [u,v,w,h,f] of hits.slice().reverse())if(Math.abs(x-u)<w/2&&Math.abs(y-v)<h/2){f();tone();return}
 if(!viewing&&mode!=='tree'&&x<200&&y>155){stick=e.pointerId;ox=x;oy=y}
 }
 canvas.onpointermove=e=>{[mx,my]=point(e);if(e.pointerId===stick){let r=D(mx-ox,my-oy);jx=r<6?0:(mx-ox)/r;jy=r<6?0:(my-oy)/r}}
 canvas.onpointercancel=canvas.onpointerup=e=>{
 if(stick===e.pointerId){stick=-1;jx=jy=0;lock=time+.04}
 if(drag>=0){let [x,y]=point(e)
 if(drag===4&&D(x-313,y-67)<37)finishTree()
 else if(drag<4&&y>98&&y<252&&Math.abs(x-313)<(y-60)*.42){s.decor.push([drag,x,y]);tone(15);save()}
 drag=-1}
 }
 onkeydown=e=>{keys[e.key]=true;if(e.key===' ')hits.find(h=>h[0]===controlX&&h[1]===301)?.[4]()}
 onkeyup=e=>{keys[e.key]=false;lock=time}
 onblur=()=>{keys={};stick=-1;jx=jy=0}
}
// Resume only a reload initiated by the updater, in the same browser tab.
const resumeKey='natal:resume'
try{
 const snapshot=JSON.parse(sessionStorage.getItem(resumeKey)||'null')
 sessionStorage.removeItem(resumeKey)
 if(snapshot && snapshot.saved===localStorage.natal && Date.now()-snapshot.at<120000){
   mode=snapshot.mode;px=snapshot.px;py=snapshot.py;count=snapshot.count
   dir=snapshot.dir;sound=snapshot.sound;entered=-snapshot.elapsed;restoreBoard()
 }
}catch{}
function checkpoint(){
 if(!save())return false
 try{
   sessionStorage.setItem(resumeKey,JSON.stringify({
     saved:localStorage.natal,at:Date.now(),mode,px,py,count,dir,sound,elapsed:time-entered
   }))
 }catch{}
 return true
}
document.addEventListener('visibilitychange',()=>{if(document.hidden&&mode==='map')save()})
const refreshGame=watchUpdates(checkpoint)
Promise.all([cabin.decode(),village.decode(),cast.decode(),bg.decode(),document.fonts.load('500 16px "Natal Pixel"'),document.fonts.load('700 16px "Natal Pixel"')]).then(()=>{
 new Phaser.Game({type:Phaser.CANVAS,width:640,height:360,pixelArt:true,scale:{mode:Phaser.Scale.FIT,autoCenter:Phaser.Scale.CENTER_BOTH},audio:{noAudio:true},scene:{
 create(){this.textures.addCanvas('frame',C);this.add.image(0,0,'frame').setOrigin(0);input(this.game.canvas)},
 update(_,ms){render(Math.min(ms/1000,.05))}
 }})
})
