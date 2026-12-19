"use strict";
(() => {
const map=window.kortMap,btn=document.getElementById("toggleBuoys");
if(!map||!btn)return;
const id="kort-buoys-v1", status=document.getElementById("mapLayerStatus");
let on=false,data=[],requester=null, popup=null,saved=false;
function draw(){
 if(!on||!data.length||!map.isStyleLoaded())return;
 if(!map.getSource(id))map.addSource(id,{type:"geojson",data:{type:"FeatureCollection",features:data.map((x,i)=>({type:"Feature",geometry:{type:"Point",coordinates:[x.lon,x.lat]},properties:{i}}))}});
 if(!map.getLayer(id))map.addLayer({id,type:"circle",source:id,paint:{"circle-radius":7,"circle-color":"#72ccff","circle-stroke-color":"#0b3046","circle-stroke-width":2}});
}
map.on("style.load",draw);
map.on("idle",()=>{if(on&&!map.getSource(id))draw();});
map.on("mouseenter",id,()=>{map.getCanvas().style.cursor="pointer";});
map.on("mouseleave",id,()=>{map.getCanvas().style.cursor="";});
map.on("click",id,e=>{
 if(!on||window.kortMeasure?.isOn()||!document.getElementById("profilePanel").hidden)return;
 const f=e.features?.[0],x=data[f?.properties?.i];if(!x)return;
 const div=document.createElement("div"),name=document.createElement("b"),measure=document.createElement("p"),link=document.createElement("a");
 name.textContent=x.name;const date=new Date(x.date);
 const validDate=x.date!=null&&Number.isFinite(date.getTime());
 const fresh=validDate&&Date.now()-date.getTime()<21600000&&date.getTime()<=Date.now();
 measure.textContent=Number.isFinite(x.height)?x.height.toFixed(1).replace(".",",")+" m · "+(validDate?date.toISOString().slice(0,16).replace("T"," ")+" UTC":"ódagsett")+(saved?" · vistað afrit":fresh?"":" · ekki ný mæling"):"Engin ölduhæð skráð";
 link.textContent="Sjá mælingar duflsins";link.href="/kort/sjor/?id="+encodeURIComponent(String(x.id));
 div.append(name,measure,link);popup?.remove();popup=new maplibregl.Popup({maxWidth:"280px"}).setLngLat(f.geometry.coordinates).setDOMContent(div).addTo(map);
});
btn.addEventListener("click",async()=>{
 if(requester)return;
 if(on){
   on=false;btn.setAttribute("aria-pressed","false");popup?.remove();
   if(map.getLayer(id))map.removeLayer(id);if(map.getSource(id))map.removeSource(id);status.textContent="Öldudufl falin.";return;
 }
 btn.disabled=true;status.textContent="Sæki öldudufl…";
 const c=new AbortController();requester=c;const t=setTimeout(()=>c.abort(),13500);
 try{
   let j;
   try {
     const r=await fetch("/api/sjolag",{signal:c.signal});j=await r.json();
     if(!r.ok||!Array.isArray(j.buoys))throw Error();
   }catch{
     const r=await fetch("/kort/sjor/snapshot-v1.json",{signal:AbortSignal.timeout(5000)});j=await r.json();
     if(!r.ok||!j.snapshot)throw Error();
   }
   saved=j.snapshot===true;
   data=j.buoys.filter(x=>x&&typeof x.name==="string"&&/^\d{5}$/.test(String(x.id))&&Number.isFinite(x.lat)&&Number.isFinite(x.lon)&&x.lat>=60&&x.lat<=70&&x.lon>=-35&&x.lon<=-8);
   if(!data.length)throw Error();on=true;btn.setAttribute("aria-pressed","true");draw();
   document.getElementById("kortPanel").close();window.kortNotify(saved?"Vistað afrit úr ölduduflum, ekki lifandi mælingar.":"Ýttu á blátt öldudufl við ströndina.");
 } catch {status.textContent="Gögn úr ölduduflum bárust ekki. Prófaðu aftur síðar.";}
 finally{clearTimeout(t);requester=null;btn.disabled=false;}
});
})();
