"use strict";
(() => {
const map=window.kortMap;
if(!map)return;
const $=id=>document.getElementById(id), panel=$("profilePanel"), launch=$("startProfile"), msg=$("profileStatus"), chart=$("profileChart"), cursor=$("profileCursor");
const SOURCE="kort-profile-v1", ids=[SOURCE+"-line",SOURCE+"-dots",SOURCE+"-cursor"];
let points=[], samples=[], elevations=[], hovered=null, req=null, on=false;
const D=Math.PI/180;
function km(a,b){const x=Math.sin((b[1]-a[1])*D/2)**2+Math.cos(a[1]*D)*Math.cos(b[1]*D)*Math.sin((b[0]-a[0])*D/2)**2;return 12742*Math.asin(Math.sqrt(Math.min(1,x)));}
function samplesFor(coords){
 const edges=coords.slice(1).map((p,i)=>km(coords[i],p));
 const sum=edges.reduce((a,b)=>a+b,0);
 const n=Math.max(2,Math.min(48,Math.ceil(sum/.09)+1));
 let k=0, at=0;
 return Array.from({length:n},(_,i)=>{
   const m=i*sum/(n-1);
   while(k<edges.length-1&&m>at+edges[k])at+=edges[k++];
   const t=Math.min(1,Math.max(0,(m-at)/(edges[k]||1)));
   const a=coords[k], b=coords[k+1];
   return {distance:m,coordinate:[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]};
 });
}
function fc(){
 const features=[];
 if(points.length>1)features.push({type:"Feature",properties:{part:"line"},geometry:{type:"LineString",coordinates:points}});
 points.forEach(coordinates=>features.push({type:"Feature",properties:{part:"vertex"},geometry:{type:"Point",coordinates}}));
 if(hovered)features.push({type:"Feature",properties:{part:"cursor"},geometry:{type:"Point",coordinates:hovered}});
 return {type:"FeatureCollection",features};
}
function draw(){
 let s=map.getSource(SOURCE);
 if(!s&&!on)return;
 if(!s){
   if(!map.isStyleLoaded())return;
   map.addSource(SOURCE,{type:"geojson",data:fc()});
   map.addLayer({id:ids[0],type:"line",source:SOURCE,filter:["==",["get","part"],"line"],layout:{"line-cap":"round","line-join":"round"},paint:{"line-color":"#fbd180","line-width":4}});
   map.addLayer({id:ids[1],type:"circle",source:SOURCE,filter:["==",["get","part"],"vertex"],paint:{"circle-color":"#fbd180","circle-radius":4,"circle-stroke-color":"#152936","circle-stroke-width":1.5}});
   map.addLayer({id:ids[2],type:"circle",source:SOURCE,filter:["==",["get","part"],"cursor"],paint:{"circle-color":"#c0f3ff","circle-radius":7,"circle-stroke-color":"#12232f","circle-stroke-width":2}});
 }else s.setData(fc());
}
function setStatus(s){msg.textContent=s;}
function resetGraph(){
 if(req){req.abort();req=null;}
 samples=[];elevations=[];hovered=null;$("profileData").hidden=true;chart.replaceChildren();$("profileReadout").textContent="";
 $("profileDraw").disabled=points.length<2;
 $("profileUndo").disabled=!points.length;
}
function add(coord){
 if(!on)return;
 if(coord[1]<62||coord[1]>68||coord[0]<-28||coord[0]>-11){setStatus("Veldu punkt við Ísland.");return;}
 if(points.length>=40){setStatus("Hámark 40 punktar. Þú getur nú reiknað sniðið.");return;}
 if(points.length&&km(points.at(-1),coord)<.003)return;
 points.push(coord);resetGraph();draw();
 setStatus(points.length===1?"Veldu næsta punkt á leiðinni.":"Ýttu á „Reikna snið“ eða bættu við punktum.");
}
function stop(){
 if(!on)return;
 on=false;panel.hidden=true;launch.setAttribute("aria-pressed","false");points=[];resetGraph();
 for(const id of [...ids].reverse())if(map.getLayer(id))map.removeLayer(id);
 if(map.getSource(SOURCE))map.removeSource(SOURCE);
}
function start(){
 $("kortPanel").close();
 if(on){stop();return;}
 if(window.kortMeasure?.isOn())window.kortMeasure.disable();
 if(window.kortCrosshair?.get())window.kortCrosshair.set(false);
 on=true;panel.hidden=false;launch.setAttribute("aria-pressed","true");setStatus("Veldu upphaf leiðar á kortinu.");draw();$("profileCenter").focus({preventScroll:true});
}
function S(name,attrs={}){
 const a=document.createElementNS("http://www.w3.org/2000/svg",name);
 for(const [k,v] of Object.entries(attrs))a.setAttribute(k,v);
 return a;
}
const fmt=(x,dp=1)=>x.toFixed(dp).replace(".",",");
function seek(i){
 if(!elevations.length)return;
 i=Math.min(elevations.length-1,Math.max(0,i));
 const s=samples[i];cursor.value=i;hovered=s.coordinate;draw();
 $("profileReadout").textContent=fmt(s.distance,2)+" km · "+Math.round(elevations[i])+" m";
 const marker=chart.querySelector("[data-cursor]");if(marker){marker.setAttribute("x1",s.x);marker.setAttribute("x2",s.x);}
}
function graph(){
 const total=samples.at(-1).distance,lo=Math.floor(Math.min(...elevations)/10)*10,hi=Math.ceil(Math.max(...elevations)/10)*10;
 const max=Math.max(lo+10,hi), x=d=>42+502*d/Math.max(.001,total), y=h=>103-87*(h-lo)/(max-lo);
 for(const a of [lo,max]){
   const yy=y(a);chart.append(S("line",{x1:42,x2:544,y1:yy,y2:yy,stroke:"#678293"}));
   const label=S("text",{x:36,y:yy+4,"text-anchor":"end",fill:"#c6d7e0","font-size":11});label.textContent=a;chart.append(label);
 }
 for(const s of samples)s.x=x(s.distance);
 chart.append(S("polyline",{points:samples.map((p,i)=>p.x+","+y(elevations[i])).join(" "),fill:"none",stroke:"#fbd180","stroke-width":"3","stroke-linejoin":"round"}));
 chart.append(S("line",{"data-cursor":"",x1:42,x2:42,y1:16,y2:105,stroke:"#c0f3ff","stroke-width":2}));
 let rise=0;
 for(let i=1;i<elevations.length;i++)rise+=Math.max(0,elevations[i]-elevations[i-1]);
 $("profileSummary").textContent=fmt(total,2)+" km · áætluð hækkun "+Math.round(rise)+" m";
 cursor.max=samples.length-1;$("profileData").hidden=false;seek(0);
}
async function lookup(){
 if(points.length<2||req)return;
 const path=samplesFor(points);
 const c=new AbortController();req=c;
 $("profileDraw").disabled=true;setStatus("Sæki hæðir á leiðinni…");
 const p=new URLSearchParams({lat:path.map(x=>x.coordinate[1].toFixed(4)).join(","),lon:path.map(x=>x.coordinate[0].toFixed(4)).join(",")});
 try{
   const r=await fetch("/api/map-profile?"+p,{signal:c.signal}),j=await r.json();
   if(req!==c||!on)return;
   if(!r.ok||!j.ok||j.elevation?.length!==path.length||!j.elevation.every(Number.isFinite))throw Error();
   samples=path;elevations=j.elevation;chart.replaceChildren();graph();
   setStatus("Færðu fingur eftir grafinu til að sjá staðinn á kortinu.");
 }catch{if(req===c)setStatus("Hæðargögn bárust ekki. Leiðin er óbreytt og hægt að reyna aftur.");}
 finally{if(req===c){req=null;$("profileDraw").disabled=points.length<2;}}
}
launch.addEventListener("click",start);
$("profileClose").addEventListener("click",()=>{stop();$("openLayers").focus();});
$("profileCenter").addEventListener("click",()=>{const p=map.getCenter();add([p.lng,p.lat]);});
$("profileUndo").addEventListener("click",()=>{points.pop();resetGraph();draw();setStatus(points.length?"Síðasti punktur fjarlægður.":"Veldu upphaf leiðar á kortinu.");});
$("profileDraw").addEventListener("click",lookup);
cursor.addEventListener("input",()=>seek(+cursor.value));
function pinpoint(e){if(!samples.length)return;const b=chart.getBoundingClientRect();if(!b.width)return;const x=(e.clientX-b.left)*560/b.width;let closest=0;for(let i=1;i<samples.length;i++)if(Math.abs(samples[i].x-x)<Math.abs(samples[closest].x-x))closest=i;seek(closest);}
chart.addEventListener("pointermove",pinpoint);
chart.addEventListener("pointerdown",pinpoint);
map.on("click",e=>{if(on)add([e.lngLat.lng,e.lngLat.lat]);});
map.on("style.load",draw);
map.on("idle",()=>{if(on&&!map.getSource(SOURCE))draw();});
for(const id of ["toggleCrosshair","toggleMeasure","mapPlay"])$(id)?.addEventListener("click",stop,{capture:true});
})();
