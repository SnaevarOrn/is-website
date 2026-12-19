const IRCA='https://gagnaveita.vegagerdin.is';
const license='https://creativecommons.org/licenses/by/4.0/';
function reply(data,status=200){return Response.json(data,{status,headers:{'Cache-Control':status===200?'public, max-age=60, s-maxage=90':'no-store'}});}
async function upstream(url){
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),10000);
  try {
    const res=await fetch(url,{headers:{accept:'application/json'},signal:controller.signal});
    if(!res.ok)throw new Error('upstream '+res.status);
    return await res.json();
  } finally { clearTimeout(timer); }
}
export async function onRequestGet({request}){
  const raw=new URL(request.url).searchParams.get('bbox');
  const arr=raw?.split(',').map(x=>x.trim() ? Number(x) : NaN);
  if(raw && (arr.length!==4||!arr.every(Number.isFinite)||arr[0]>=arr[2]||arr[1]>=arr[3]))return reply({ok:false,error:'bad_bbox'},400);
  const [w,s,e,n]=arr||[-26,62,-11,68];
  const box=[Math.max(-26,Math.floor(w)),Math.max(62,Math.floor(s)),Math.min(-11,Math.ceil(e)),Math.min(68,Math.ceil(n))];
  const result={ok:true,source:'Vegagerðin',license,geojson:{type:'FeatureCollection',features:[]}};
  if(box[0]>=box[2]||box[1]>=box[3])return reply(result);
  const q=new URLSearchParams({service:'WFS',version:'1.0.0',request:'GetFeature',typeName:'gis:faerdferlar2017_1',outputFormat:'application/json',srsName:'EPSG:4326',propertyName:'SHAPE,IDBUTUR',bbox:box.join(',')+',EPSG:4326'});
  try{
    const [lines,readings]=await Promise.all([upstream(IRCA+'/geoserver/gis/ows?'+q),upstream(IRCA+'/api/faerd2017_1')]);
    if(lines?.type!=='FeatureCollection'||!Array.isArray(lines.features)||!Array.isArray(readings)||!readings.length)throw new Error('bad payload');
    const byId=new Map(readings.filter(x=>Number.isFinite(x?.IdButur)).map(x=>[x.IdButur,x]));
    result.fetchedAt=new Date().toISOString();
    const latest=readings.map(x=>x.DagsKeyrtUt).filter(x=>typeof x==='string'&&Number.isFinite(Date.parse(x))).sort().at(-1);
    result.observedAt=latest||null;
    result.stale=!latest||Date.now()-Date.parse(latest)>2*3600000;
    if(!result.stale){
      for(const row of lines.features){
        const match=byId.get(row.properties?.IDBUTUR);
        if(!match||!['LineString','MultiLineString'].includes(row.geometry?.type))continue;
        result.geojson.features.push({type:'Feature',geometry:row.geometry,properties:{
          name:match.FulltNafnButs||match.StuttNafnButs||'',
          condition:match.AstandLysing||'Engin lýsing',
          code:match.AstandYfirbord||'OTHEKKT',
          reportedAt:match.DagsSkrad||null,
          notice:match.FrkvLysing||match.AsthungiLysing||null
        }});
      }
    }
    return reply(result);
  }catch{return reply({ok:false,error:'vegagerdin_unavailable'},502);}
}
