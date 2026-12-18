import {requestRange,bodyList,ephemeris} from "../../solkerfi/model-v2.mjs";

function reply(data,status){
 return new Response(JSON.stringify(data),{status,headers:{"content-type":"application/json; charset=utf-8","cache-control":status===200?"public, max-age=900":"no-store"}});
}
export function onRequestGet({request}){
 const query=new URL(request.url).searchParams;
 try {
   const {ms,days}=requestRange(query);
   return reply(ephemeris(ms,days,bodyList(query)),200);
 } catch(e){
   if(e instanceof RangeError)return reply({ok:false,error:e.message},400);
   console.error(e);
   return reply({ok:false,error:"Ekki tókst að reikna staðsetningar."},500);
 }
}
