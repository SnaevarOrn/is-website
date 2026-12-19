const feed='https://api.adsb.lol/v2/lat/65/lon/-19/dist/250';
const license='https://opendatacommons.org/licenses/odbl/1-0/';
const unit=(n,m)=>typeof n==='number'&&Number.isFinite(n)?Math.round(n*m):null;
function reply(body,status=200){return Response.json(body,{status,headers:{'Cache-Control':status===200?'public, max-age=120, s-maxage=240':'no-store'}});}
export async function onRequestGet(context){
  const key=new Request(new URL(context.request.url).origin+'/api/flights?shared=2');
  const cache=globalThis.caches?.default;
  let prior;
  try {
    const hit=await cache?.match(key);
    if(hit){
      prior=await hit.json();
      const age=Date.now()-Date.parse(prior.observedAt);
      if(age>=0&&age<240000)return reply(prior);
      if(age<0||age>=480000)prior=null;
    }
  } catch {}
  function unavailable(error){
    return prior ? reply({...prior,delayed:true}) : reply({ok:false,error},502);
  }
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),8000);
  try{
    const res=await fetch(feed,{headers:{accept:'application/json'},signal:controller.signal});
    if(!res.ok)return unavailable(res.status===429?'provider_rate_limited':'aircraft_feed_unavailable');
    const data=await res.json();
    if(!Array.isArray(data?.ac)&&!(data?.ac===null&&data?.total===0))return reply({ok:false,error:'bad_payload'},502);
    const timestamp=Number.isFinite(data.now)?(data.now<1e11?data.now*1000:data.now):Date.parse(res.headers.get('date'));
    const observedAt=timestamp>0&&timestamp<8.64e15?new Date(timestamp).toISOString():null;
    const age=Date.now()-timestamp;
    const stale=!observedAt||age>10*60000;
    const features=[];
    for(const p of stale?[]:data.ac||[]){
      if(!Number.isFinite(p.lat)||!Number.isFinite(p.lon)||Math.abs(p.lat)>90||Math.abs(p.lon)>180)continue;
      if(!Number.isFinite(p.seen_pos)||p.seen_pos>60)continue;
      if(p.alt_baro==='ground')continue;
      features.push({type:'Feature',geometry:{type:'Point',coordinates:[p.lon,p.lat]},properties:{
        callsign:typeof p.flight==='string'?p.flight.trim():'',
        heading_deg:unit(p.track,1),velocity_ms:unit(p.gs,0.514444),alt_m:unit(p.alt_geom??p.alt_baro,0.3048),
        reportedAt:new Date(timestamp-p.seen_pos*1000).toISOString()
      }});
    }
    const body={ok:true,source:'adsb.lol contributors',license,observedAt,stale,geojson:{type:'FeatureCollection',features}};
    if(cache&&!stale){
      const cached=Response.json(body,{headers:{'Cache-Control':'public, max-age=480'}});
      context.waitUntil(cache.put(key,cached).catch(()=>{}));
    }
    return reply(body);
  }catch{return unavailable('aircraft_feed_unavailable');}finally{clearTimeout(timer);}
}
