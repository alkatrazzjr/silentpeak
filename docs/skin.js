// Orthographic projection of the two layers of a 64×64 or legacy 64×32 player texture.
const cache=new Map()
function load(skin){
  if(cache.has(skin.png))return cache.get(skin.png)
  const image=new Image()
  image.src='data:image/png;base64,'+skin.png
  const ready=image.decode().then(()=>{
    const sheet=document.createElement('canvas')
    sheet.width=sheet.height=64
    const ctx=sheet.getContext('2d',{willReadFrequently:true})
    if(image.width!==64||![32,64].includes(image.height))throw Error()
    ctx.drawImage(image,0,0)
    const legacy=image.height===32
    const slim=!legacy && (skin.model==='slim'||skin.model==='auto'&&ctx.getImageData(54,20,2,12).data.every((c,i)=>i%4!==3||!c))
    if(legacy&&ctx.getImageData(32,0,32,16).data.every((c,i)=>i%4!==3||c===255))ctx.clearRect(32,0,32,16)
    return {sheet,slim,legacy}
  })
  if(cache.size>=32)cache.delete(cache.keys().next().value)
  cache.set(skin.png,ready)
  return ready
}

function draw(canvas,{sheet,slim,legacy},angle,head){
  const ctx=canvas.getContext('2d')
  const s=Math.sin(angle), c=Math.cos(angle), pitch=head?.26:.15
  const cos=Math.cos(pitch), sin=Math.sin(pitch), scale=canvas.height/(head?12:35)
  const project=([x,y,z])=>[canvas.width/2+(x*c-z*s)*scale,canvas.height/2+((y-(head?4:16))*cos+(x*s+z*c)*sin)*scale]
  ctx.resetTransform()
  ctx.clearRect(0,0,canvas.width,canvas.height)
  ctx.imageSmoothingEnabled=false
  function face(p,q,r,u,v,w,h,dark,mirror){
    const [x,y]=project(p),[a,b]=project(q),[e,f]=project(r)
    ctx.setTransform((a-x)/w,(b-y)/w,(e-x)/h,(f-y)/h,x,y)
    if(mirror){ctx.translate(w,0);ctx.scale(-1,1)}
    ctx.drawImage(sheet,u,v,w,h,0,0,w,h)
    if(dark){
      ctx.globalCompositeOperation='source-atop'
      ctx.fillStyle=`rgba(8,12,25,${dark})`
      ctx.fillRect(0,0,w,h)
      ctx.globalCompositeOperation='source-over'
    }
  }
  function box(x,y,w,h,d,base,overlay,mirror=false){
    function layer([u,v],pad){
      const l=x-w/2-pad,r=x+w/2+pad,t=y-pad,b=y+h+pad,f=d/2+pad,k=-f
      const shade=pad?0:1
      if(c>0)face([l,t,f],[r,t,f],[l,b,f],u+d,v+d,w,h,shade*(1-c)*.13,mirror)
      else face([r,t,k],[l,t,k],[r,b,k],u+2*d+w,v+d,w,h,shade*.08,mirror)
      if(s>0)face([r,t,f],[r,t,k],[r,b,f],u+(mirror?0:d+w),v+d,d,h,shade*.24,mirror)
      else face([l,t,k],[l,t,f],[l,b,k],u+(mirror?d+w:0),v+d,d,h,shade*.19,mirror)
      face([l,t,k],[r,t,k],[l,t,f],u+d,v,w,d,0,mirror)
    }
    layer(base,0)
    if(overlay)layer(overlay,w===8&&h===8?.42:.21)
  }
  if(!head){
    const a=slim?3:4
    function arm(left){
      const other=left&&!legacy
      box((left?1:-1)*(4+a/2),8,a,12,4,other?[32,48]:[40,16],legacy?null:other?[48,48]:[40,32],left&&legacy)
    }
    function leg(left){
      const other=left&&!legacy
      box(left?2:-2,20,4,12,4,other?[16,48]:[0,16],legacy?null:other?[0,48]:[0,32],left&&legacy)
    }
    leg(s<0);leg(s>=0)
    arm(s<0)
    box(0,8,8,12,4,[16,16],legacy?null:[16,32])
    arm(s>=0)
  }
  box(0,0,8,8,8,[0,0],[32,0])
  ctx.resetTransform()
}
const rotations=new Map()
export async function paint(canvas,player){
  if(!canvas||!player?.skin?.png)return
  const head=canvas.classList.contains('face')
  const fallback=canvas.parentElement.querySelector('.skin-missing')
  try{
    const img=await load(player.skin)
    if(!canvas.isConnected)return
    let yaw=head?.37:rotations.get(player.name)??-.36
    const refresh=()=>{
      draw(canvas,img,yaw,head)
      if(!head)rotations.set(player.name,yaw)
    }
    refresh()
    fallback.hidden=true
    canvas.hidden=false
    if(head)return
    let start
    canvas.onpointerdown=e=>{
      start={x:e.clientX,angle:yaw}
      canvas.setPointerCapture(e.pointerId)
    }
    canvas.onpointermove=e=>{
      if(!start||!canvas.hasPointerCapture(e.pointerId))return
      yaw=start.angle-(e.clientX-start.x)*.023
      refresh()
    }
    canvas.onlostpointercapture=()=>{start=null}
    canvas.onkeydown=e=>{
      if(!['ArrowLeft','ArrowRight','Home'].includes(e.key))return
      e.preventDefault()
      yaw=e.key==='Home'?-.36:yaw+(e.key==='ArrowRight'?-1:1)*Math.PI/8
      refresh()
    }
  }catch{canvas.hidden=true;fallback.hidden=false}
}
