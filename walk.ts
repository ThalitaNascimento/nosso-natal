// Pixel cels at gameplay resolution. Contact, down, passing, up, then opposite foot.
const reach = [4,3,0,-3,-4,-3,0,3]
const lift = [0,0,0,0,1,3,4,2]
const bounce = [0,0,1,1,0,0,1,1]
const palettes=[
 ['160f21','20304c','34537a','4975a0','78a5ca','171524','353647','fff5ed'],
 ['2a151c','946042','d59d72','f3d6ad','fff2d8','522b22','905335','d89758'],
 ['44242b','96552f','cc874f','edb873','fff3ca','ae6539','ffd99b','fff3d1'],
 ['241625','704334','a36339','d68a49','ffd589','7e4431','e3a055','ffcb85']
].map(row=>row.map(s=>'#'+s))
// Each line is a pixel row. Transparent corners keep the heel and toe distinct.
const shoe=[
 '.00000.','0526650','0555550','0777770','.00000.'
]
const boot=['.00000.','0566650','0567650','0566650','0555550','.00000.']
const profile=[
 '..0000..','0066650.','06555550','07777770','.000000.'
]
const sideBoot=['..0000..','..06650.','.067650.','0666650.','0555550.','.000000.']
const pants=['01233310','01234310','01233310','01223210','01233210','01233310','01122210','.012210.']
const fur=['012343210','012443310','023343210','012334310','023434210','013343310','023443210','.0123210.']
const paw=['.0234310.','023464320','036746620','012323210','.0011100.','...000...']
const atlas=new Map<number,HTMLCanvasElement>()
// Horizontal centres of the paws measured on the approved eight views.
const paws=[
 [[14,23],[12,26],[12,25],[12,25],[14,23],[10,23],[10,23],[10,24]],
 [[13,21],[11,23],[11,23],[11,23],[13,21],[10,23],[11,23],[11,23]]
]
export function walkFrame(cast:HTMLImageElement, crop:number[],i:number,d:number,k:number){
 const id=(i*8+d)*8+k
 const saved=atlas.get(id)
 if(saved)return saved
 const canvas=document.createElement('canvas')
 const h=[49,46,32,25][i],w=[45,43,36,34][i]
 canvas.width=w;canvas.height=h+4
 const ctx=canvas.getContext('2d')!
 ctx.imageSmoothingEnabled=false
 const colors=palettes[i], pet=i>=2
 const side=[0,-.72,-1,-.72,0,.72,1,.72][d],front=[1,.7,0,-.7,-1,-.7,0,.7][d]
 const [sx,sy,sw,sh]=crop
 const top=2-bounce[k]
 // Clip without changing sampling of the original sprite.
 function body(bottom:number){
   ctx.save();ctx.beginPath();ctx.rect(0,0,w,top+bottom);ctx.clip()
   ctx.drawImage(cast,sx,sy,sw,sh,0,top,w,h);ctx.restore()
 }
 function line(row:string,x:number,y:number,shade=false){
   for(let j=0;j<row.length;j++){
     const p=row[side>0?row.length-j-1:j]
     if(p==='.')continue
     ctx.fillStyle=colors[shade?[0,1,1,2,3,5,5,6][+p]:+p]
     ctx.fillRect(Math.round(x-row.length/2)+j,y,1,1)
   }
 }
 if(!pet){
   const hip=top+(i?34:36)
   for(const sign of [-1,1]){
     const f=(k+(sign<0?4:0))%8
     const base=Math.round(w/2+sign*4*Math.abs(front))
     const toe=base+Math.round(reach[f]*side)
     const floor=h-1-lift[f]+Math.round(front*reach[f]*.24)
     const foot=Math.abs(side)>.5?(i?sideBoot:profile):(i?boot:shoe)
     const seam=floor-foot.length+1
     const length=seam-hip+2
     const far=sign<0&&Math.abs(side)>.5
     for(let j=0;j<length;j++){
       const t=j/Math.max(1,length-1)
       const knee=side*(f===6?3:1)*Math.sin(Math.PI*t)
       line(pants[Math.round(t*7)],base+(toe-base)*t+knee,hip+j,far)
     }
     foot.forEach((row,j)=>line(row,toe+side,seam+j,far))
   }
   body(hip-top+2)
   // Swing the visible sleeve in profile, opposite the leading leg.
   if(Math.abs(side)===1){
     const centre=i ? (side<0?20:22) : (side<0?22:23)
     const swing=[-3,-2,0,2,3,2,0,-2][k]*side
     const sleeve=['..0000..','.012210.','01233210','01243210','01233210','01233210','01232210','01122110','.000000.','.056650.','.055550.','..0000..']
     const fabric=i?['341c21','b47549','edc398','fff0c7','fffae1','df925d','ffcb92']:['150f20','211c2d','322d3e','40384b','50455b','dc8951','ffc182']
     sleeve.forEach((row,r)=>{
       const offset=Math.round(swing*r/11)
       for(let c=0;c<row.length;c++){
         if(row[c]==='.')continue
         ctx.fillStyle='#'+fabric[+row[c]]
         ctx.fillRect(centre-4+c+offset,hip-9+r-(Math.abs(swing)===3?1:0),1,1)
       }
     })
   }
 }else{
   const roots=paws[i-2][d],baseY=top+(i===2?23:18)
   // Diagonal pairs alternate in a trot. The rear pair is hidden head-on.
   for(const depth of (side===0?[1]:[-1,1])){
     roots.forEach((root,j)=>{
       const f=(k+((j===0)===(depth===1)?0:4))%8
       const x=root+Math.round(side*reach[f]*.53)+depth
       const floor=h-2+(depth<0?-2:0)-Math.round(lift[f]*.72)+Math.round(front*reach[f]*.2)
       const start=floor-4
       for(let y=baseY;y<start;y++){
         const t=(y-baseY)/(start-baseY)
         line(fur[Math.floor(t*7)],root+(x-root)*t,y,depth<0)
       }
       paw.forEach((row,r)=>line(i===3?row.slice(1,-1):row,x,start+r,depth<0))
     })
   }
   body(baseY-top+2)
 }
 atlas.set(id,canvas)
 return canvas
}
