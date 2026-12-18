const PERIODS={"24h":1,"7d":7,"30d":30};
const MAX_BYTES=1250000;
function json(data,status,cache="no-store"){
 return new Response(JSON.stringify(data),{status,headers:{"content-type":"application/json; charset=utf-8","cache-control":cache}});
}
function decode(s){
 return s.trim().replace(/^<!\[CDATA\[([\s\S]*)\]\]>$/,"$1").replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi,(match,code)=>{
   const named={amp:"&",lt:"<",gt:">",quot:'"',apos:"'"};
   if(!code.startsWith("#"))return named[code.toLowerCase()]??match;
   const n=code[1]?.toLowerCase()==="x"?Number.parseInt(code.slice(2),16):Number(code.slice(1));
   return Number.isInteger(n)&&n>=0&&n<=0x10ffff&&!(n>=0xd800&&n<=0xdfff)?String.fromCodePoint(n):"\uFFFD";
 });
}
function field(xml,tag){return decode(xml.match(new RegExp("<"+tag+"(?:\\s[^>]*)?>([\\s\\S]*?)</"+tag+">","i"))?.[1]??"");}
function link(s){
 try {const u=new URL(s);return u.protocol==="https:"&&u.hostname==="news.google.com"&&!u.username&&!u.password?u.href:null;}catch{return null;}
}
async function capped(response){
 const reader=response.body?.getReader(),decoder=new TextDecoder();
 if(!reader)throw new Error("missing body");
 let result="",num=0;
 try {
   for(;;){
     const {value,done}=await reader.read();
     if(done)return result+decoder.decode();
     num+=value.byteLength;if(num>MAX_BYTES){await reader.cancel();throw new Error("response too long");}
     result+=decoder.decode(value,{stream:true});
   }
 }finally{reader.releaseLock();}
}
export async function onRequestGet({request}){
 const {searchParams:p}=new URL(request.url), q=(p.get("q")??"").trim(), period=p.get("period")??"7d";
 if(!q||q.length>300||!Object.hasOwn(PERIODS,period))return json({ok:false,error:"invalid_query"},400);
 const u=new URL("https://news.google.com/rss/search");
 u.search=new URLSearchParams({q:q+" when:"+PERIODS[period]+"d",hl:"en-GB",gl:"GB",ceid:"GB:en"}).toString();
 const controller=new AbortController(), timer=setTimeout(()=>controller.abort(),8500);
 try{
   const r=await fetch(u,{signal:controller.signal,headers:{accept:"application/rss+xml, application/xml, text/xml"}});
   if(!r.ok)return json({ok:false,error:"source_unavailable"},502);
   const xml=await capped(r);
   if(!/<rss(?:\s|>)/i.test(xml)||!/<channel(?:\s|>)/i.test(xml))return json({ok:false,error:"bad_source_response"},502);
   const now=Date.now(),limit=now-PERIODS[period]*86400000, articles=[],seen=new Set();
   for(const [,item] of xml.matchAll(/<item(?:\s[^>]*)?>([\s\S]*?)<\/item>/gi)){
     const url=link(field(item,"link")), title=field(item,"title").slice(0,450), publisher=field(item,"source").slice(0,140);
     const ts=Date.parse(field(item,"pubDate"));
     if(!url||!title||!Number.isFinite(ts)||ts<limit||ts>now+300000||seen.has(url))continue;
     seen.add(url);articles.push({url,title,publisher,published:new Date(ts).toISOString()});
   }
   articles.sort((a,b)=>b.published.localeCompare(a.published));
   return json({ok:true,source:"google-news-rss",articles:articles.slice(0,30)},200,"public, max-age=180");
 }catch{return json({ok:false,error:"source_unavailable"},502);}finally{clearTimeout(timer);}
}
