"use strict";
(() => {
const $ = id => document.getElementById(id);
const unit = (id, sym, name, factor) => ({id,sym,name,factor});
const cat = (label, defaults, entries, note="") => ({label,defaults,units:entries.map(v=>unit(...v)),note});
const categories = {
 length:cat("Lengd",["m","ft"],[["mm","mm","Millímetri",.001],["cm","cm","Sentímetri",.01],["m","m","Metri",1],["km","km","Kílómetri",1000],["in","in","Tomma",.0254],["ft","ft","Fet",.3048],["yd","yd","Yard",.9144],["mi","mi","Míla",1609.344],["nmi","nmi","Sjómíla",1852]]),
 pressure:cat("Þrýstingur",["bar","kPa"],[["Pa","Pa","Pascal",1],["kPa","kPa","Kílópascal",1000],["MPa","MPa","Megapascal",1e6],["mbar","mbar","Millíbar",100],["bar","bar","Bar",1e5],["psi","psi","Pundkraftur á fertommu",6894.75729316836],["atm","atm","Staðalloftþrýstingur",101325]],"Umbreytir aðeins einingunni. Ekki er skipt milli yfirþrýstings og algilds þrýstings."),
 flow:cat("Rúmmálsrennsli",["m3h","ls"],[["mls","mL/s","Millílítrar á sekúndu",.001],["ls","L/s","Lítrar á sekúndu",1],["lmin","L/mín","Lítrar á mínútu",1/60],["m3h","m³/klst.","Rúmmetrar á klukkustund",1000/3600],["m3s","m³/s","Rúmmetrar á sekúndu",1000],["gpm","US gal/mín","Bandarísk gallon á mínútu",3.785411784/60]],"Til að breyta milli rúmmálsrennslis og massarennslis þarftu líka eðlismassa efnisins."),
 massflow:cat("Massarennsli",["kgs","th"],[["gs","g/s","Grömm á sekúndu",.001],["kgs","kg/s","Kílógrömm á sekúndu",1],["kgmin","kg/mín","Kílógrömm á mínútu",1/60],["kgh","kg/klst.","Kílógrömm á klukkustund",1/3600],["th","t/klst.","Tonn á klukkustund",1000/3600]],"Umbreytir massa á tíma, ekki rúmmáli á tíma."),
 temperature:cat("Hitastig",["C","F"],[["C","°C","Celsíus"],["F","°F","Fahrenheit"],["K","K","Kelvin"]],"Formúlurnar gilda fyrir hitastig, ekki hitamun."),
 mass:cat("Massi",["kg","lb"],[["mg","mg","Millígramm",.000001],["g","g","Gramm",.001],["kg","kg","Kílógramm",1],["t","t","Tonn",1000],["lb","lb","Pund",.45359237],["oz","oz","Únsa",.028349523125]]),
 speed:cat("Hraði",["kmh","mps"],[["mps","m/s","Metrar á sekúndu",1],["kmh","km/klst.","Kílómetrar á klukkustund",1/3.6],["mph","mph","Mílur á klukkustund",.44704],["knot","kn","Hnútar",1852/3600]]),
 energy:cat("Orka",["kWh","kJ"],[["J","J","Júl",1],["kJ","kJ","Kílójúl",1000],["MJ","MJ","Megajúl",1e6],["Wh","Wh","Vattstund",3600],["kWh","kWh","Kílóvattstund",3600000],["cal","calₜₕ","Efnafræðileg kaloría",4.184],["kcal","kcalₜₕ","Efnafræðileg kílókaloría",4184]]),
 power:cat("Afl",["kW","hp"],[["W","W","Vatt",1],["kW","kW","Kílóvatt",1000],["MW","MW","Megavatt",1e6],["hp","hp","Vélrænt hestafl",745.69987158227],["PS","PS","Metrískt hestafl",735.49875]]),
 volume:cat("Rúmmál",["L","m3"],[["mL","mL","Millílítri",.001],["L","L","Lítri",1],["m3","m³","Rúmmetri",1000],["galUS","US gal","Bandarískt gallon",3.785411784],["galUK","imp gal","Breskt gallon",4.54609]]),
 area:cat("Flatarmál",["m2","ft2"],[["cm2","cm²","Fersentímetri",.0001],["m2","m²","Fermetri",1],["ha","ha","Hektari",10000],["km2","km²","Ferkílómetri",1e6],["ft2","ft²","Ferfet",.09290304],["acre","acre","Akra",4046.8564224]])
};
const quick = [["flow","m3h","ls"],["pressure","bar","kPa"],["pressure","psi","bar"],["massflow","kgs","th"],["temperature","C","F"],["length","in","mm"],["speed","kmh","mps"],["energy","kWh","kJ"]];
const limits={C:-273.15,F:-459.67,K:0};
const tempFormulas={CF:"°F = °C × 9/5 + 32",FC:"°C = (°F − 32) × 5/9",CK:"K = °C + 273,15",KC:"°C = K − 273,15",FK:"K = (°F + 459,67) × 5/9",KF:"°F = K × 9/5 − 459,67"};
const key="is_umbreytir_v2", legacyKey="is_umbreytir_v1";
function read(k){try{return JSON.parse(localStorage.getItem(k));}catch{return null;}}
const saved=read(key), legacy=saved?null:read(legacyKey);
const validCategory=id=>typeof id==="string"&&Object.hasOwn(categories,id);
const isPrecision=v=>v==="auto"||/^[0-8]$/.test(v??"");
let selected=validCategory(saved?.category)?saved.category:validCategory(legacy?.cat)?legacy.cat:"length";
let pairs=Object.assign(Object.create(null),saved?.pairs??{});
if(legacy?.fromUnit&&legacy?.toUnit)pairs[selected]=[legacy.fromUnit,legacy.toUnit];
let precision=isPrecision(saved?.precision)?saved.precision:"auto";
let rawResult=null, copyValue="", resultGeneration=0;
const source=$("sourceUnit"),target=$("targetUnit"),input=$("amount"),output=$("result"), status=$("status");
const categorySelect=$("category"),precisionSelect=$("precision");
const btnCopy=$("copy"),btnSwap=$("swap"),btnClear=$("clear");
const display=new Map();
function locale(n,dp="auto",grouping=true){
 const mode=dp==="auto"&&(n!==0&&(Math.abs(n)<1e-6||Math.abs(n)>=1e12))?"scientific":"standard";
 const k=[dp,grouping,mode].join("|");
 if(!display.has(k))display.set(k,new Intl.NumberFormat("en-US",{
   useGrouping:grouping,notation:mode,...(dp==="auto"?{maximumSignificantDigits:10}:{minimumFractionDigits:+dp,maximumFractionDigits:+dp})
 }));
 return display.get(k).formatToParts(Object.is(n,-0)?0:n).map(p=>p.type==="decimal"?",":p.type==="group"?"\u202f":p.value).join("");
}
function parseValue(raw){
 let s=raw.trim().replace(/\u2212/g,"-").replace(/[\u00a0\u202f\u2009]/g," ");
 if(!s)return {empty:true};
 const found=s.match(/^([+-]?)([0-9., ]+)([eE][+-]?\d+)?$/);
 if(!found)return {};
 let [,sign,body,exp=""]=found, normal;
 if(body.includes(" ")){
   const grouped=body.match(/^(\d{1,3}(?: \d{3})+)([,.]\d*)?$/);
   if(!grouped)return {};
   normal=grouped[1].replace(/ /g,"")+(grouped[2]??"").replace(",",".");
 }else if(body.includes(".")&&body.includes(",")){
   const is=body.lastIndexOf(",")>body.lastIndexOf(".");
   const m=body.match(is?/^(\d{1,3}(?:\.\d{3})+),(\d+)$/:/^(\d{1,3}(?:,\d{3})+)\.(\d+)$/);
   if(!m)return {};
   normal=m[1].replace(/[.,]/g,"")+"."+m[2];
 }else{
   if(!/^(?:\d+(?:[.,]\d*)?|[.,]\d+)$/.test(body))return {};
   normal=body.replace(",",".");
 }
 const value=Number(sign+normal+exp);
 return Number.isFinite(value)&&!(value===0&&/[1-9]/.test(normal))?{value}:{range:true};
}
function convert(cat,a,b,n){
 if(cat!=="temperature"){
   if(a.id===b.id)return n;
   const v=n*(a.factor/b.factor);
   return Number.isFinite(v)&&!(v===0&&n!==0)?v:null;
 }
 if(n<limits[a.id])return null;
 if(a.id===b.id)return n;
 if(n===limits[a.id])return limits[b.id];
 const v=a.id==="C"?(b.id==="F"?n*1.8+32:n+273.15):
   a.id==="F"?(b.id==="C"?(n-32)/1.8:(n+459.67)/1.8):
   b.id==="C"?n-273.15:n*1.8-459.67;
 return Number.isFinite(v)?Math.max(limits[b.id],v):null;
}
function opt(id,label){return new Option(label,id);}
function unitBy(id){return categories[selected].units.find(u=>u.id===id);}
function persist(){pairs[selected]=[source.value,target.value];try{localStorage.setItem(key,JSON.stringify({category:selected,pairs,precision}));}catch{}}
function setStatus(text,error=false){status.textContent=text;status.toggleAttribute("data-error",error);}
function setUnits(choice){
 const c=categories[selected], pair=Array.isArray(choice)?choice:pairs[selected];
 for(const [i,sel] of [source,target].entries()){
  sel.replaceChildren(...c.units.map(u=>opt(u.id,u.name+" ("+u.sym+")")));
  sel.value=unitBy(pair?.[i])?pair[i]:c.defaults[i];
 }
}
function compute(){
 resultGeneration++;
 const a=unitBy(source.value),b=unitBy(target.value),c=categories[selected],v=parseValue(input.value);
 if(!a||!b)return;
 rawResult=null;copyValue="";btnCopy.disabled=true;input.removeAttribute("aria-invalid");
 output.textContent="–";$("table-wrap").hidden=true;$("more-empty").hidden=false;$("unit-rows").replaceChildren();
 setStatus("");$("category-note").textContent=c.note;
 $("formula").textContent=a.id===b.id?"Sama eining: gildið breytist ekki.":selected==="temperature"?tempFormulas[a.id+b.id]:
  b.sym+" = "+a.sym+" × "+locale(a.factor/b.factor,"auto",false);
 document.querySelectorAll("[data-preset]").forEach((el,i)=>el.setAttribute("aria-pressed",String(quick[i].join("/") === [selected,a.id,b.id].join("/"))));
 if(v.empty)return;
 if(!Number.isFinite(v.value)){
  input.setAttribute("aria-invalid","true");setStatus(v.range?"Talan er utan reiknisviðs.":"Sláðu inn gilda tölu, t.d. 12,5 eða 1 250,5.",true);return;
 }
 const n=convert(selected,a,b,v.value);
 if(n===null){
  input.setAttribute("aria-invalid","true");
  setStatus(selected==="temperature"&&v.value<limits[a.id]?"Hitastig getur ekki verið undir alkuli.":"Niðurstaðan er utan reiknisviðs.",true);return;
 }
 rawResult=n;
 const pretty=locale(n,precision), plain=locale(n,precision,false);
 copyValue=plain;
 const symbol=document.createElement("small");symbol.textContent=b.sym;
 output.replaceChildren(document.createTextNode(pretty+" "),symbol);
 btnCopy.disabled=false;
 if(n!==0&&parseValue(plain).value===0)setStatus("Námundað í núll. Sjálfvirk birting: "+locale(n)+" "+b.sym+".");
 const table=$("unit-rows");
 for(const u of c.units){
   const m=convert(selected,a,u,v.value);
   const tr=document.createElement("tr"), name=document.createElement("td"), val=document.createElement("td");
   const button=document.createElement("button");
   button.type="button";button.textContent=u.sym;button.setAttribute("aria-label","Velja "+u.name+" sem niðurstöðueiningu");
   button.addEventListener("click",()=>{target.value=u.id;persist();compute();target.focus();});
   name.append(button);val.textContent=m===null?"Utan reiknisviðs":locale(m,precision);tr.append(name,val);table.append(tr);
 }
 $("table-wrap").hidden=false;$("more-empty").hidden=true;
}
categorySelect.replaceChildren(...Object.entries(categories).map(([id,c])=>opt(id,c.label)));
categorySelect.value=selected;precisionSelect.value=precision;
for(const [id,a,b] of quick){
 const el=document.createElement("button");
 el.type="button";el.dataset.preset="";
 el.textContent=categories[id].units.find(u=>u.id===a).sym+" → "+categories[id].units.find(u=>u.id===b).sym;
 el.addEventListener("click",()=>{categorySelect.value=selected=id;setUnits([a,b]);persist();compute();input.focus();});
 $("quick").append(el);
}
categorySelect.addEventListener("change",()=>{selected=categorySelect.value;setUnits();persist();compute();});
for(const el of [source,target])el.addEventListener("change",()=>{persist();compute();});
precisionSelect.addEventListener("change",()=>{precision=precisionSelect.value;persist();compute();});
input.addEventListener("input",compute);
btnSwap.addEventListener("click",()=>{
 const a=source.value;source.value=target.value;target.value=a;
 if(rawResult!==null)input.value=String(rawResult).replace(".",",");
 persist();compute();
});
btnClear.addEventListener("click",()=>{input.value="";compute();input.focus();});
btnCopy.addEventListener("click",async()=>{
 if(!copyValue)return;
 const gen=resultGeneration;
 try {await navigator.clipboard.writeText(copyValue);if(gen===resultGeneration)setStatus("Gildið afritað.");}
 catch{if(gen===resultGeneration)setStatus("Ekki tókst að afrita. Þú getur valið og afritað textann.");}
});
const themeBtn=$("theme");
function syncTheme(){const light=document.documentElement.dataset.theme==="light";$("themeColor").content=light?"#edf3f6":"#111921";themeBtn.textContent=light?"Dökkt þema":"Ljóst þema";}
themeBtn.addEventListener("click",()=>{
 const t=document.documentElement.dataset.theme==="light"?"dark":"light";
 document.documentElement.dataset.theme=t;
 try{window.prefs?.set("theme",t);}catch{}
 syncTheme();
});
window.addEventListener("storage",e=>{if(e.key==="is.pref.theme")syncTheme();});
syncTheme();setUnits();compute();
})();
