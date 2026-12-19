export async function onRequestGet({request,waitUntil}){
 const respond=(b,s=200)=>new Response(JSON.stringify(b),{status:s,headers:{"content-type":"application/json; charset=utf-8","cache-control":s===200?"public, max-age=86400":"no-store"}});
 const clean=(arg,min,max)=>{
   if(!arg||arg.length>900)return null;
   const items=arg.split(",");
   if(items.length<2||items.length>48||items.some(s=>!/^-?\d{1,3}(?:\.\d{1,5})?$/.test(s)||Number(s)<min||Number(s)>max))return null;
   return items.map(x=>Number(x).toFixed(4));
 };
 const u=new URL(request.url);
 const lat=clean(u.searchParams.get("lat"),62,68),lon=clean(u.searchParams.get("lon"),-28,-11);
 if(!lat||!lon||lat.length!==lon.length)return respond({ok:false,error:"invalid_coordinates"},400);
 const p=new URLSearchParams({latitude:lat.join(","),longitude:lon.join(",")});
 const cache=globalThis.caches?.default;
 const key=new Request(u.origin+u.pathname+"?"+p.toString());
 try{const r=await cache?.match(key);if(r)return r;}catch{}
 const c=new AbortController(),t=setTimeout(()=>c.abort(),7500);
 try{
   const r=await fetch("https://api.open-meteo.com/v1/elevation?"+p,{signal:c.signal,headers:{accept:"application/json"}});
   if(!r.ok)return respond({ok:false,error:"provider_unavailable"},502);
   const j=await r.json();
   if(!Array.isArray(j.elevation)||j.elevation.length!==lat.length||!j.elevation.every(x=>typeof x==="number"&&Number.isFinite(x)&&x>=-150&&x<=3500))return respond({ok:false,error:"invalid_provider_response"},502);
   const res=respond({ok:true,elevation:j.elevation,source:"Open-Meteo / Copernicus GLO-90"});
   if(cache&&waitUntil)waitUntil(cache.put(key,res.clone()).catch(()=>{}));
   return res;
 }catch{return respond({ok:false,error:"provider_unavailable"},502);}finally{clearTimeout(t);}
}
