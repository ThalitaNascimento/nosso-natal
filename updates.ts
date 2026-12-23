const selector='meta[name="game-version"]'
export const version=Number(document.querySelector<HTMLMetaElement>(selector)?.content || 0)
const base=new URL('./',location.href)
let checking=false, requested=false, loading=false
let message='', until=0
export function statusText(){
 return checking && requested?'Verificando…':Date.now()<until?message:''
}
export function watchUpdates(checkpoint:()=>boolean){
 async function check(manual=false){
   if(loading||document.hidden||!/^https?:$/.test(location.protocol))return
   requested ||= manual
   if(checking)return
   checking=true
   const controller=new AbortController()
   const timer=setTimeout(()=>controller.abort(),10000)
   try{
     const url=new URL(base)
     url.searchParams.set('check',String(Date.now()))
     const res=await fetch(url,{cache:'no-store',signal:controller.signal})
     if(!res.ok)throw Error()
     const html=new DOMParser().parseFromString(await res.text(),'text/html')
     const next=Number(html.querySelector<HTMLMetaElement>(selector)?.content)
     const script=html.querySelector('script[type=module]')?.getAttribute('src')
     if(!Number.isInteger(next)||next<version||!script)throw Error()
     if(!requested&&next===version)return
     const bundle=new URL(script,base)
     if(bundle.origin!==base.origin||!(await fetch(bundle,{signal:controller.signal})).ok)throw Error()
     if(document.hidden)return
     if(!checkpoint()){
       message='Não foi possível salvar o progresso'
       until=Date.now()+4500
       return
     }
     loading=true
     url.searchParams.delete('check')
     url.searchParams.set('v',String(next))
     url.searchParams.set('t',String(Date.now()))
     location.replace(url.href)
   }catch{
     if(requested){message='Falha ao atualizar. Tente novamente.';until=Date.now()+4000}
   }finally{
     clearTimeout(timer)
     checking=requested=false
   }
 }
 window.addEventListener('pageshow',e=>{if(e.persisted){loading=false;void check()}})
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)void check()})
 window.addEventListener('online',()=>void check())
 void check()
 return ()=>void check(true)
}
