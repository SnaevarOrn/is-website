const SOURCE="https://gagnaveita.vegagerdin.is/api/vefmyndavelar2014_1";
export async function onRequestGet(context){
 const respond=(data,status)=>new Response(JSON.stringify(data),{status,headers:{"content-type":"application/json; charset=utf-8","cache-control":status===200?"public, max-age=180, s-maxage=900":"no-store"}});
 const key=new Request(new URL(context.request.url).origin+"/api/map-cameras");
 const cache=globalThis.caches?.default;
 try{const hit=await cache?.match(key);if(hit)return hit;}catch{}
 const controller=new AbortController(),t=setTimeout(()=>controller.abort(),8000);
 try{
  const r=await fetch(SOURCE,{signal:controller.signal,headers:{accept:"application/json"}});
  if(!r.ok)return respond({ok:false},502);
  const data=await r.json();
  if(!Array.isArray(data)||data.length>3000)return respond({ok:false},502);
  const stations=new Map();
  for(const a of data){
   const id=a?.Maelist_nr, lat=a?.Breidd, lon=a?.Lengd;
   if(!Number.isSafeInteger(id)||!Number.isFinite(lat)||!Number.isFinite(lon)||lat<62||lat>68||lon<-28||lon>-11||typeof a.Myndavel!=="string")continue;
   let photo;
   try{const u=new URL(a.Slod);if(u.origin!=="https://www.vegagerdin.is"||u.username||u.password||!/^\/vgdata\/vefmyndavelar\//i.test(u.pathname))continue;photo=u.href;}catch{continue;}
   if(!stations.has(id))stations.set(id,{name:a.Myndavel.slice(0,100),lat,lon,photos:[]});
   const s=stations.get(id);
   if(s.photos.length<8&&!s.photos.some(p=>p.url===photo))s.photos.push({url:photo,label:typeof a.Skyring==="string"?a.Skyring.slice(0,100):s.name});
  }
  if(!stations.size)return respond({ok:false},502);
  const res=respond({ok:true,stations:[...stations.values()],source:"Vegagerðin"},200);
  if(cache)context.waitUntil(cache.put(key,res.clone()).catch(()=>{}));
  return res;
 }catch{return respond({ok:false},502);}finally{clearTimeout(t);}
}
