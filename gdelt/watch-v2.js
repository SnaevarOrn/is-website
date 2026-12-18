"use strict";
(() => {
const $=id=>document.getElementById(id);
const input=$("query"),period=$("period"),go=$("go"),load=$("load-timeline"),status=$("status"),fallback=$("fallback");
const ranges={"24h":"Síðustu 24 klst.","7d":"Síðustu 7 dagar","30d":"Síðustu 30 dagar"};
let active=null, running=false, failed=null, articles=[], showing=0, cooldownUntil=0, cooldownTimer=0, chartDone=false, source=null;
function say(el,text,isError=false){el.textContent=text;el.toggleAttribute("data-error",isError);}
function date(raw){
 const s=String(raw??"");const m=s.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})Z?)?$/);
 const value=m?Date.parse(m[1]+"-"+m[2]+"-"+m[3]+"T"+(m[4]||"00")+":"+(m[5]||"00")+":"+(m[6]||"00")+"Z"):/^\d{4}-\d{2}-\d{2}(?:T.*Z)?$/.test(s)?Date.parse(s):NaN;
 return Number.isFinite(value)?value:null;
}
function utc(ms,short=false){
 if(ms===null)return "";
 const d=new Date(ms),pad=x=>String(x).padStart(2,"0");
 const day=d.getUTCDate()+"."+pad(d.getUTCMonth()+1)+".";
 return short?day+" "+pad(d.getUTCHours())+":"+pad(d.getUTCMinutes()):day+d.getUTCFullYear()+" · "+pad(d.getUTCHours())+":"+pad(d.getUTCMinutes())+" UTC";
}
function publicURL(raw){
 try{const u=new URL(raw);return ["http:","https:"].includes(u.protocol)&&!u.username&&!u.password?u:null;}catch{return null;}
}
function sync(){
 clearTimeout(cooldownTimer);
 const secs=Math.max(0,Math.ceil((cooldownUntil-Date.now())/1000));
 go.disabled=running;fallback.disabled=running;
 load.disabled=running||secs>0||chartDone;
 load.textContent=chartDone?"Tímalína sótt":secs?"Sækja tímalínu eftir "+secs+" sek.":"Sækja tímalínu";
 if(secs)cooldownTimer=setTimeout(sync,300);
}
function lockGdelt(ms=5500){cooldownUntil=Math.max(cooldownUntil,Date.now()+Math.min(60000,Math.max(0,ms)));}
function buildSource(q,t){
 const url=new URL("https://api.gdeltproject.org/api/v2/doc/doc");
 url.search=new URLSearchParams({query:q,timespan:t,mode:"artlist",format:"html"}).toString();
 return url.href;
}
function googleSource(q,t){
 const url=new URL("https://news.google.com/search");
 url.search=new URLSearchParams({q:q+" when:"+(t==="24h"?"1d":t),hl:"en-GB",gl:"GB",ceid:"GB:en"}).toString();
 return url.href;
}
async function get(path,params){
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),12500);
 try{
   const r=await fetch(path+"?"+new URLSearchParams(params),{signal:controller.signal,headers:{accept:"application/json"}});
   let data;try{data=await r.json();}catch{throw new Error("unavailable");}
   if(!r.ok||!data?.ok){
     if(r.status===429||data?.status===429){const wait=Number(data.retryAfterMs);lockGdelt(Number.isFinite(wait)?Math.max(5500,wait):5500);throw new Error("rate");}
     throw new Error("unavailable");
   }
   return data;
 }finally{clearTimeout(timer);}
}
function showFallback(q,t){
 failed={q,t};
 $("fallback-link").href=googleSource(q,t);
 $("fallback-box").hidden=false;
}
function parseArticles(payload,provider){
 const list=provider==="gdelt"?payload.data?.articles:payload.articles;
 if(!Array.isArray(list)){
   if(provider==="gdelt"&&payload.data&&typeof payload.data==="object"&&!Array.isArray(payload.data)&&Object.keys(payload.data).length===0)return [];
   throw Error("unavailable");
 }
 const seen=new Set(),out=[];
 for(const a of list){
  const url=publicURL(a?.url), title=typeof a?.title==="string"?a.title.trim().slice(0,450):"";
  if(!url||!title||seen.has(url.href))continue;
  seen.add(url.href);
  out.push({url:url.href,title,site:provider==="google"?(typeof a.publisher==="string"?a.publisher.slice(0,140):"Google News"):(typeof a.domain==="string"?a.domain.slice(0,140):url.hostname),
    country:typeof a.sourcecountry==="string"?a.sourcecountry.trim().slice(0,120):"",time:date(provider==="gdelt"?a.seendate:a.published)});
 }
 return out;
}
function renderMore(){
 const target=$("articles"),batch=articles.slice(showing,showing+10);
 for(const a of batch){
   const li=document.createElement("li"),link=document.createElement("a"),meta=document.createElement("p");
   link.href=a.url;link.textContent=a.title;link.target="_blank";link.rel="noopener noreferrer";
   meta.className="article-meta";
   meta.textContent=[a.site,a.time===null?"":(source==="gdelt"?"Fannst ":"Birt samkvæmt RSS ")+utc(a.time)].filter(Boolean).join(" · ");
   li.append(link,meta);target.append(li);
 }
 showing+=batch.length;$("more").hidden=showing>=articles.length;
}
function renderCountries(){
 const labels=new Map();
 for(const a of articles)if(a.country)labels.set(a.country,(labels.get(a.country)||0)+1);
 const top=[...labels].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0])).slice(0,6);
 const list=$("countries");list.replaceChildren();
 for(const [label,n] of top){
  const li=document.createElement("li"),country=document.createElement("span"),num=document.createElement("b");
  country.textContent=label;num.textContent=String(n);li.append(country,num);list.append(li);
 }
 $("countries-note").textContent=top.length?"Byggt á greinunum sem fundust í leitinni.":"Engin gögn um lönd miðla í niðurstöðunum.";
}
function results(q,t,provider,list){
 active={q,t};source=provider;articles=list;showing=0;chartDone=false;
 $("results-title").textContent=q+" · "+ranges[t].toLowerCase();
 const els=$("open-source");els.href=provider==="gdelt"?buildSource(q,t):googleSource(q,t);
 els.textContent=provider==="gdelt"?"Opna í GDELT ↗":"Opna í Google News ↗";
 $("articles").replaceChildren();
 $("articles-note").textContent=articles.length?
  (articles.length===1?"1 grein":articles.length+" greinar")+" í sýnishorni frá "+(provider==="gdelt"?"GDELT.":"Google News."):
  "Engar greinar fundust. Prófaðu önnur leitarorð eða lengra tímabil.";
 $("layout")?.classList.toggle("solo",provider==="google");
 $("country-panel").hidden=provider==="google";$("timeline-panel").hidden=provider==="google";
 $("timeline-data").hidden=true; say($("timeline-status"),"");renderMore();renderCountries();
 $("results").hidden=false;
}
async function search(provider,q,t){
 if(running)return;
 if(!q||!Object.hasOwn(ranges,t)){
   input.setAttribute("aria-invalid","true");say(status,"Sláðu inn leitarorð.",true);input.focus();return;
 }
 if(provider==="gdelt"&&Date.now()<cooldownUntil){
   say(status,"Bíddu í nokkrar sekúndur áður en þú leitar aftur í GDELT.",true);return;
 }
 running=true;sync();input.removeAttribute("aria-invalid");$("fallback-box").hidden=true;
 if(provider==="gdelt")failed=null;
 say(status,provider==="gdelt"?"Leita að fréttum í GDELT…":"Leita í Google News í staðinn…");
 try{
   const data=provider==="gdelt"?await get("/api/GDELT",{q,recent:t,mode:"ArtList",format:"json",max:30,sort:"DateDesc"}):
    await get("/api/gdelt-fallback",{q,period:t});
   const list=parseArticles(data,provider);
   results(q,t,provider,list);
   say(status,provider==="gdelt"?"Leit lokið · GDELT":"Leit lokið · Google News. Tímalínan fæst aðeins úr GDELT.");
 }catch(e){
   showFallback(q,t);
   const suffix=$("results").hidden?"":" Síðasta heppnaða leit er enn sýnileg fyrir neðan.";
   say(status,(provider==="gdelt"?(e.message==="rate"?"GDELT tekur ekki við fleiri beiðnum í bili.":"GDELT svaraði ekki. Þú getur prófað aðra gagnalind."):"Google News svaraði ekki heldur. Prófaðu hlekkinn hér að neðan.")+suffix,true);
 }finally{
   if(provider==="gdelt")lockGdelt();
   running=false;sync();
 }
}
function svg(name,attrs={}){
 const el=document.createElementNS("http://www.w3.org/2000/svg",name);
 for(const [k,v] of Object.entries(attrs))el.setAttribute(k,String(v));return el;
}
function chart(data){
 const timeline=data.data?.timeline;
 if(!Array.isArray(timeline))throw Error("unavailable");
 const chosen=timeline.find(s=>/article\s*count|matching|result/i.test(s?.series??""))??timeline.find(s=>!/total|norm/i.test(s?.series??""));
 if(!Array.isArray(chosen?.data))throw Error("unavailable");
 const unique=new Map();
 for(const p of chosen.data.slice(0,1000)){
   const d=date(p?.date),v=typeof p?.value==="number"?p.value:typeof p?.value==="string"&&p.value.trim()?Number(p.value):NaN;
   if(d!==null&&Number.isSafeInteger(v)&&v>=0)unique.set(d,v);
 }
 const points=[...unique].sort((a,b)=>a[0]-b[0]);
 if(!points.length){say($("timeline-status"),"Engin tímalínugögn fundust.");return;}
 const maxValue=Math.max(...points.map(p=>p[1]));
 const top=Math.max(1,Math.ceil(maxValue/4)*4);
 const first=points[0][0],last=points.at(-1)[0];
 const host=$("chart");host.replaceChildren();
 for(let j=0;j<=4;j++){
   const val=top*j/4,y=177-156*j/4;
   host.append(svg("line",{x1:56,y1:y,x2:624,y2:y,class:"gridline"}));
   if(Number.isInteger(val)){
    const text=svg("text",{x:49,y:y+5,class:"plot-label","text-anchor":"end"});text.textContent=String(val);host.append(text);
   }
 }
 const path=points.map(([d,v])=>[first===last?340:56+568*(d-first)/(last-first),177-156*v/top]);
 if(path.length>1)host.append(svg("polyline",{points:path.map(x=>x.join(",")).join(" "),class:"plotline"}));
 else host.append(svg("circle",{cx:path[0][0],cy:path[0][1],r:5,class:"plotpoint"}));
 $("chart-first").textContent=utc(first,true);$("chart-last").textContent=first===last?"":utc(last,true);
 const rows=$("chart-rows");rows.replaceChildren();
 for(const [d,v] of points){
  const row=document.createElement("tr"),t=document.createElement("th"),n=document.createElement("td");
  t.scope="row";t.textContent=utc(d);n.textContent=String(v);row.append(t,n);rows.append(row);
 }
 $("timeline-data").hidden=false;
 say($("timeline-status"),"Flestar greinar á einu tímabili: "+maxValue+".");
}
load.addEventListener("click",async()=>{
 if(running||!active||source!=="gdelt"||chartDone||Date.now()<cooldownUntil)return;
 running=true;sync();say($("timeline-status"),"Sæki tímalínu frá GDELT…");
 try {
   const {q,t}=active;
   chart(await get("/api/GDELT",{q,recent:t,mode:"TimelineVolRaw",format:"json",max:30,sort:"DateDesc"}));
   chartDone=true;
 }catch{
   say($("timeline-status"),"Tímalínan náðist ekki. Fréttalistinn fyrir ofan er óbreyttur.",true);
 }finally{lockGdelt();running=false;sync();}
});
$("search").addEventListener("submit",e=>{e.preventDefault();search("gdelt",input.value.trim(),period.value);});
$("presets").addEventListener("click",e=>{const b=e.target.closest("[data-q]");if(!b||running)return;input.value=b.dataset.q;search("gdelt",input.value,period.value);});
fallback.addEventListener("click",()=>{if(failed)search("google",failed.q,failed.t);});
$("more").addEventListener("click",renderMore);
for(const el of [input,period])el.addEventListener("input",()=>{failed=null;$("fallback-box").hidden=true;input.removeAttribute("aria-invalid");});
function theme(){const light=document.documentElement.dataset.theme==="light";$("theme").textContent=light?"Dökkt þema":"Ljóst þema";$("theme-color").content=light?"#edf4f7":"#101a24";}
$("theme").addEventListener("click",()=>{const t=document.documentElement.dataset.theme==="light"?"dark":"light";document.documentElement.dataset.theme=t;try{window.prefs?.set("theme",t);}catch{}theme();});
addEventListener("storage",e=>{if(e.key==="is.pref.theme")theme();});
theme();sync();
})();
