import {Body,HelioVector,GeoMoon,RotateVector,Rotation_EQJ_ECL} from "./astronomy-engine-2.1.19.mjs";

export const AU_KM=149597870.7;
export const DAY=86400000;
export const MIN_DATE="1900-01-01", MAX_DATE="2099-12-31", MAX_DAYS=365;
export const planets=Object.freeze({
 mercury:{body:Body.Mercury,label:"Merkúr",color:"#c5b9a8",radius:3.7},
 venus:{body:Body.Venus,label:"Venus",color:"#ffe09e",radius:5},
 earth:{body:Body.Earth,label:"Jörð",color:"#70d9ff",radius:6},
 mars:{body:Body.Mars,label:"Mars",color:"#ff906f",radius:4.5},
 jupiter:{body:Body.Jupiter,label:"Júpíter",color:"#efd0ae",radius:8},
 saturn:{body:Body.Saturn,label:"Satúrnus",color:"#dcc598",radius:7}
});
export const ids=Object.keys(planets);
const rot=Rotation_EQJ_ECL();
export const iso=ms=>new Date(ms).toISOString().slice(0,10);
export function dateMs(s){
 if(typeof s!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(s)||s<MIN_DATE||s>MAX_DATE)return null;
 const n=Date.parse(s+"T00:00:00Z");
 return Number.isFinite(n)&&iso(n)===s?n:null;
}
export function requestRange(q,defaultDays=30){
 const start=q.get("start")??iso(Date.now());
 const ms=dateMs(start), raw=q.get("days");
 const days=raw===null?defaultDays:/^\d{1,3}$/.test(raw)?Number(raw):0;
 if(ms===null)throw new RangeError("start þarf að vera gild dagsetning frá 1900 til 2099 (YYYY-MM-DD).");
 if(days<1||days>MAX_DAYS||ms+(days-1)*DAY>dateMs(MAX_DATE))throw new RangeError("days þarf að vera 1–365 og allt tímabilið innan dagsetningamarka.");
 if((q.get("step")??"1d").trim().toLowerCase().replace(/\s+/g,"")!=="1d")throw new RangeError("Aðeins daglegt skref er stutt (step=1d).");
 return {start,ms,days};
}
export function bodyList(q){
 const raw=q.get("bodies");
 if(raw===null)return ids;
 const values=[...new Set(raw.split(",").map(s=>s.trim().toLowerCase()).filter(Boolean))];
 if(!values.length||values.some(id=>!Object.hasOwn(planets,id)))throw new RangeError("Óþekkt reikistjarna í bodies.");
 return ids.filter(id=>values.includes(id));
}
function point(v){const {x,y,z}=RotateVector(rot,v);return {x,y,z};}
const series=(ms,n,fn)=>Array.from({length:n},(_,i)=>fn(new Date(ms+i*DAY)));
const base=(ms,days,frame)=>({ok:true,source:"astronomy-engine-2.1.19",frame,units:"AU",start:iso(ms),end:iso(ms+(days-1)*DAY),count:days,step:"1d",dates:Array.from({length:days},(_,i)=>iso(ms+i*DAY))});
export function ephemeris(ms,days,bodies=ids){
 return {...base(ms,days,"heliocentric-ecliptic-j2000"),series:Object.fromEntries(bodies.map(id=>[id,series(ms,days,d=>point(HelioVector(planets[id].body,d)))]))};
}
export function moonEphemeris(ms,days){return {...base(ms,days,"geocentric-ecliptic-j2000"),series:{moon:series(ms,days,d=>point(GeoMoon(d)))}};}
const rad=Math.PI/180;
export function moonInfo(earth,moon){
 const elong=((Math.atan2(moon.y,moon.x)-Math.atan2(-earth.y,-earth.x))/rad+360)%360;
 const toSun={x:-(earth.x+moon.x),y:-(earth.y+moon.y),z:-(earth.z+moon.z)};
 const dist=Math.hypot(moon.x,moon.y,moon.z);
 const cosine=-(moon.x*toSun.x+moon.y*toSun.y+moon.z*toSun.z)/(dist*Math.hypot(toSun.x,toSun.y,toSun.z));
 const lit=(1+Math.max(-1,Math.min(1,cosine)))/2;
 const name=elong<10||elong>=350?"Nýtt tungl":elong<80?"Vaxandi sigð":elong<100?"Fyrsta kvartil":elong<170?"Vaxandi tungl":elong<190?"Fullt tungl":elong<260?"Minnkandi tungl":elong<280?"Síðasta kvartil":"Minnkandi sigð";
 return {lit,elong,name,km:dist*AU_KM};
}
