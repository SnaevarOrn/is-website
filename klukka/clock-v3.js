"use strict";
(() => {
const $=id=>document.getElementById(id);
const svgNS="http://www.w3.org/2000/svg";
const zones={"Atlantic/Reykjavik":"Reykjavík","UTC":"UTC","Europe/London":"London","Europe/Paris":"París","Europe/Berlin":"Berlín","America/New_York":"New York","America/Chicago":"Chicago","America/Los_Angeles":"Los Angeles","Asia/Dubai":"Dúbaí","Asia/Singapore":"Singapúr","Asia/Tokyo":"Tókýó","Australia/Sydney":"Sydney"};
try{const z=Intl.DateTimeFormat().resolvedOptions().timeZone;if(z&&!Object.hasOwn(zones,z))zones[z]="Tímabelti tækisins";}catch{}
const dropdown=$("zone");
for(const [zone,label] of Object.entries(zones)){
 try{new Intl.DateTimeFormat("en",{timeZone:zone});dropdown.add(new Option(label,zone));}catch{}
}
const boolIds={analog:"showAnalog",digital:"showDigital","hour-numbers":"showHourNums","minute-numbers":"showMinNums",segment:"sevenSeg"};
const key="is.clock.v3";
const read=(k)=>{try{return localStorage.getItem(k);}catch{return null;}};
let prior;try{prior=JSON.parse(read(key))||{};}catch{prior={};}
let zone=prior.zone??read("tz")??"Atlantic/Reykjavik";
if(!Array.from(dropdown.options).some(x=>x.value===zone))zone=dropdown.options[0]?.value||"UTC";
dropdown.value=zone;
$("format").value=(prior.format??read("timeFormat"))==="12"?"12":"24";
$("motion").value=(prior.motion??read("handMode"))==="smooth"?"smooth":"tick";
for(const [id,old] of Object.entries(boolIds)) $(id).checked=typeof prior[id]==="boolean"?prior[id]:id==="analog"||id==="digital"?read(old)!=="false":read(old)==="true";
if(!$("analog").checked&&!$("digital").checked)$("digital").checked=true;
let color=prior.color??(read("digitColor")==="#eaf6ff"||read("digitColor")==="#111111"?null:read("digitColor"));
if(typeof color!=="string"||!/^#[\da-f]{6}$/i.test(color))color=null;
function save(){
 const p={zone:dropdown.value,format:$("format").value,motion:$("motion").value,color};
 for(const id of Object.keys(boolIds))p[id]=$(id).checked;
 try{localStorage.setItem(key,JSON.stringify(p));}catch{}
}
function node(tag,attrs,value){
 const el=document.createElementNS(svgNS,tag);
 for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v);
 if(value!==undefined)el.textContent=value;
 return el;
}
function polar(r,deg){ const a=(deg-90)*Math.PI/180;return [120+r*Math.cos(a),120+r*Math.sin(a)]; }
for(let i=0;i<60;i++){
 const [x1,y1]=polar(i%5?104:100,i*6),[x2,y2]=polar(109,i*6);
 $("ticks").append(node("line",{x1,y1,x2,y2,class:i%5?"minor":"major"}));
}
function faceLabels(){
 const hrs=$("hours"),mins=$("minutes");hrs.replaceChildren();mins.replaceChildren();
 const both=$("minute-numbers").checked&&$("hour-numbers").checked;
 const out=both?82:87;
 for(let i=0;i<12;i++){
  const [x,y]=polar(out,i*30);
  if($("hour-numbers").checked){
   hrs.append(node("text",{x,y},i||12));
   if($("format").value==="24"){const [ox,oy]=polar(out-14,i*30);hrs.append(node("text",{x:ox,y:oy,class:"inner"},i===0?0:i+12));}
  }
  if($("minute-numbers").checked){const [mx,my]=polar(both?96:87,i*30);mins.append(node("text",{x:mx,y:my},String(i*5).padStart(2,"0")));}
 }
}
const coords=["9,0 35,0 40,4 35,8 9,8 4,4","36,9 41,5 45,10 45,29 41,34 36,29","36,40 41,35 45,40 45,59 41,64 36,59","9,62 35,62 40,66 35,70 9,70 4,66","0,40 4,35 9,40 9,59 4,64 0,59","0,10 4,5 9,10 9,29 4,34 0,29","10,31 34,31 39,35 34,39 10,39 5,35"];
const masks=["012345","12","01346","01236","1256","02356","023456","012","0123456","012356"];
const digitCols=[];
for(const x of [0,51,120,171,240,291]){
 const group=node("g",{transform:"translate("+x+" 0)"}), polys=coords.map(points=>node("polygon",{points,class:"off"}));
 group.append(...polys);$("digits").append(group);digitCols.push(polys);
}
for(const x of [107,227])for(const y of [25,47])$("digits").append(node("circle",{cx:x,cy:y,r:3}));
let timeFmt,dateFmt,offsetFmt;
function formatters(){
 const timeZone=dropdown.value;
 timeFmt=new Intl.DateTimeFormat("en-US",{timeZone,hour:"2-digit",minute:"2-digit",second:"2-digit",hourCycle:"h23",numberingSystem:"latn"});
 dateFmt=new Intl.DateTimeFormat("is-IS",{timeZone,weekday:"long",day:"numeric",month:"long",year:"numeric"});
 try{offsetFmt=new Intl.DateTimeFormat("en",{timeZone,timeZoneName:"longOffset"});}catch{offsetFmt=null;}
}
const media=matchMedia("(prefers-reduced-motion: reduce)");
let lastSecond=null, model=null, timer;
const clock=$("timestamp"), segments=$("digital-segments"), period=$("day-period");
const pad=n=>String(n).padStart(2,"0");
function paintSecond(d){
 const fields=Object.fromEntries(timeFmt.formatToParts(d).map(p=>[p.type,p.value]));
 model=[+fields.hour,+fields.minute,+fields.second];
 const [h,m,s]=model, use12=$("format").value==="12", hours=use12?h%12||12:h;
 const ampm=use12?(h<12?"AM":"PM"):"";
 const text=pad(hours)+":"+pad(m)+":"+pad(s);
 const tag=document.createElement("span");tag.className="period";tag.textContent=ampm;
 clock.replaceChildren(document.createTextNode(text),tag);
 clock.dateTime=d.toISOString();
 period.textContent=ampm;period.hidden=!(ampm&&$("digital").checked&&$("segment").checked);
 const chars=text.replace(/:/g,"");
 digitCols.forEach((col,i)=>col.forEach((p,j)=>p.setAttribute("class",masks[+chars[i]].includes(String(j))?"on":"off")));
 $("date").textContent=dateFmt.format(d);
 const off=offsetFmt?.formatToParts(d).find(p=>p.type==="timeZoneName")?.value;
 $("offset").textContent=off?off.replace("GMT","UTC"):"";
}
function run(){
 clearTimeout(timer);if(document.hidden)return;
 const d=new Date(), second=Math.floor(d.getTime()/1000);
 if(second!==lastSecond){lastSecond=second;paintSecond(d);}
 const smooth=$("analog").checked&&$("motion").value==="smooth"&&!media.matches;
 if($("analog").checked&&model){
  const [h,m,s]=model, precise=s+(smooth?d.getMilliseconds()/1000:0);
  const vals=[(h+m/60+precise/3600)*30,(m+precise/60)*6,precise*6];
  ["hour","minute","second"].forEach((n,i)=>$("hand-"+n).setAttribute("transform","rotate("+vals[i]+" 120 120)"));
 }
 timer=setTimeout(run,smooth?48:Math.max(15,1005-d.getMilliseconds()));
}
function update(){
 const analog=$("analog").checked,digital=$("digital").checked,seg=$("segment").checked;
 $("stage").classList.toggle("no-face",!analog);
 $("face").hidden=!analog;clock.classList.toggle("visually-hidden",!digital||seg);segments.toggleAttribute("hidden",!digital||!seg);
 $("location").textContent=zones[dropdown.value]||dropdown.value;
 const root=document.documentElement;
 root.style.setProperty("--digit-color",color||"var(--accent)");
 $("digit-color").value=color||(root.dataset.theme==="light"?"#145b47":"#a3efcf");
 for(const b of document.querySelectorAll("[data-zone]"))b.setAttribute("aria-pressed",String(b.dataset.zone===dropdown.value));
 formatters();faceLabels();lastSecond=null;run();
}
function change(e){
 if(!$("analog").checked&&!$("digital").checked)$(e.target.id==="analog"?"digital":"analog").checked=true;
 save();update();
}
for(const id of [...Object.keys(boolIds),"format","motion","zone"])$(id).addEventListener("change",change);
$("digit-color").addEventListener("input",e=>{color=e.target.value;save();update();});
$("color-reset").addEventListener("click",()=>{color=null;save();update();});
for(const b of document.querySelectorAll("[data-zone]"))b.addEventListener("click",()=>{dropdown.value=b.dataset.zone;save();update();});
function syncTheme(){const l=document.documentElement.dataset.theme==="light";$("metaThemeColor").content=l?"#eef4f7":"#101922";$("theme").textContent=l?"Dökkt þema":"Ljóst þema";update();}
$("theme").addEventListener("click",()=>{
 const t=document.documentElement.dataset.theme==="light"?"dark":"light";
 document.documentElement.dataset.theme=t;
 try{window.prefs?.set("theme",t);}catch{}
 syncTheme();
});
window.addEventListener("storage",e=>{
 if(e.key!=="is.pref.theme")return;
 let t;try{t=JSON.parse(e.newValue);}catch{}
 if(t==="dark"||t==="light"){document.documentElement.dataset.theme=t;syncTheme();}
});
const focus=$("focus");
function focusMode(on){
 document.body.toggleAttribute("data-focus",on);
 focus.setAttribute("aria-pressed",String(on));focus.textContent=on?"Loka stækkaðri sýn":"Stækka";
}
async function closeFocus(){focusMode(false);if(document.fullscreenElement)try{await document.exitFullscreen();}catch{}}
focus.addEventListener("click",async()=>{
 if(document.body.hasAttribute("data-focus")){await closeFocus();return;}
 focusMode(true);try{if(document.documentElement.requestFullscreen)await document.documentElement.requestFullscreen();}catch{}
});
document.addEventListener("fullscreenchange",()=>{if(!document.fullscreenElement)focusMode(false);});
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&document.body.hasAttribute("data-focus"))closeFocus();});
document.addEventListener("visibilitychange",run);
media.addEventListener?.("change",run);
syncTheme();
})();
