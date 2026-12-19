const root='https://raw.githubusercontent.com/vradarserver/standing-data/master/';
const source='Virtual Radar Server Standing Data';
const license='https://creativecommons.org/publicdomain/zero/1.0/';
// CC0 snapshot of verified standing routes. These are not live flight plans.
const knownRoutes={ICE101:{origin:{code:"BIKF",name:"Keflavik International Airport",lat:63.985001,lon:-22.6056},destination:{code:"BGKK",name:"Kulusuk Airport",lat:65.573601,lon:-37.1236},plausible:true}};
const civil=new Set('ICE EJU EZY UAL DAL AAL BAW KLM AFR DLH ACA SWR SAS FIN WZZ WUK RYR LOT TAP THY JBU IBE VLG NOZ NSZ NBT VIR SWA ASA WJA UPS FDX CKS GTI CFG TUI SHT BCS AEE BEL EIN WIF BIE FLI VKG BAW'.split(' '));
function compatible(route,position){
  if(!position)return true;
  const {origin,destination}=route,length=dist(origin,destination);
  return dist(origin,position)+dist(position,destination)-length<=Math.max(220,length*0.17);
}
function json(body,status=200){
  return Response.json(body,{status,headers:{'Cache-Control':status===200?'public, max-age=300, s-maxage=3600':'no-store'}});
}
function rows(text){
  return text.replace(/^\uFEFF/,'').split(/\r?\n/).filter(Boolean).map(line=>{
    const cols=[];let cell='',quoted=false;
    for(let i=0;i<line.length;i++){
      const c=line[i];
      if(c==='"'){
        if(quoted&&line[i+1]==='"'){cell+='"';i++;}else quoted=!quoted;
      }else if(c===','&&!quoted){cols.push(cell);cell='';}else cell+=c;
    }
    cols.push(cell);return cols;
  });
}
async function csv(path){
  const controller=new AbortController(), timer=setTimeout(()=>controller.abort(),4500);
  let r;
  try {r=await fetch(root+path,{signal:controller.signal});}
  finally {clearTimeout(timer);}
  if(r.url&&new URL(r.url).origin!==new URL(root).origin)throw Error('unexpected host');
  if(r.status===404)return [];
  if(!r.ok)throw Error('upstream');
  const text=await r.text();
  if(text.length>2000000)throw Error('oversize');
  return rows(text);
}
async function airport(code){
  const data=await csv('airports/schema-01/'+code[0]+'/'+code.slice(0,2)+'.csv');
  if(data[0]?.slice(0,8).join(',')!=='Code,Name,ICAO,IATA,Location,CountryISO2,Latitude,Longitude')return null;
  const row=data.find(r=>r[0]===code);
  if(!row||!row[1]||!row[6]?.trim()||!row[7]?.trim())return null;
  const lat=Number(row[6]),lon=Number(row[7]);
  if(!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180)return null;
  return {code,name:row[1].slice(0,140),lat,lon};
}
const radians=n=>n*Math.PI/180;
function dist(a,b){
  const x=Math.sin(radians(b.lat-a.lat)/2)**2+Math.cos(radians(a.lat))*Math.cos(radians(b.lat))*Math.sin(radians(b.lon-a.lon)/2)**2;
  return 12742*Math.asin(Math.sqrt(Math.max(0,Math.min(1,x))));
}
export async function onRequestGet({request}){
  const q=new URL(request.url).searchParams;
  const callsign=q.get('callsign')?.trim().toUpperCase();
  if(q.getAll('callsign').length!==1||!callsign||!/^[A-Z]{3}[0-9][A-Z0-9]{0,3}$/.test(callsign))return json({ok:false,error:'invalid_callsign'},400);
  let position=null;
  if(q.has('lat')||q.has('lon')){
    const p=[q.get('lat'),q.get('lon')];
    if(p.some(x=>!x?.trim()||!Number.isFinite(Number(x)))||Math.abs(Number(p[0]))>90||Math.abs(Number(p[1]))>180)return json({ok:false,error:'invalid_position'},400);
    position={lat:Number(p[0]),lon:Number(p[1])};
  }
  const reply=route=>json({ok:true,route,source,license});
  const known=knownRoutes[callsign];
  if(known)return reply(compatible(known,position)?known:null);
  const carrier=callsign.slice(0,3);
  if(!civil.has(carrier))return reply(null);
  try{
    const data=await csv('routes/schema-01/'+carrier[0]+'/'+carrier+'-all.csv');
    if(data[0]?.join(',')!=='Callsign,Code,Number,AirlineCode,AirportCodes')return reply(null);
    const matches=data.filter(r=>r[0]===callsign&&r[3]===carrier);
    if(matches.length!==1)return reply(null);
    const codes=matches[0][4]?.split('-');
    if(codes?.length!==2||codes[0]===codes[1]||!codes.every(s=>/^[A-Z0-9]{3,4}$/.test(s)))return reply(null);
    const [origin,destination]=await Promise.all(codes.map(airport));
    if(!origin||!destination)return reply(null);
    const route={origin,destination,plausible:true};
    return reply(compatible(route,position)?route:null);
  }catch{return json({ok:false,error:'route_unavailable'},502);}
}
