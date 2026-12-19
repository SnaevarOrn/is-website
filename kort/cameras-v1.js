"use strict";
(() => {
const m=window.kortMap,btn=document.getElementById("toggleCameras");
if(!m||!btn)return;
const SRC="kort-cameras-v1",LAYER="kort-cameras-markers",status=document.getElementById("mapLayerStatus");
let on=false,data=null,popup=null,busy=false;
function paint(){
 if(!on||!data||!m.isStyleLoaded())return;
 if(!m.getSource(SRC))m.addSource(SRC,{type:"geojson",data:{type:"FeatureCollection",features:data.map((s,i)=>({type:"Feature",geometry:{type:"Point",coordinates:[s.lon,s.lat]},properties:{i}}))}});
 if(!m.getLayer(LAYER))m.addLayer({id:LAYER,type:"circle",source:SRC,minzoom:6,paint:{"circle-radius":["interpolate",["linear"],["zoom"],6,4,10,7],"circle-color":"#72d6cb","circle-stroke-color":"#10303a","circle-stroke-width":2}});
}
m.on("style.load",paint);
m.on("idle",()=>{if(on&&!m.getSource(SRC))paint();});
m.on("mouseenter",LAYER,()=>{m.getCanvas().style.cursor="pointer";});
m.on("mouseleave",LAYER,()=>{m.getCanvas().style.cursor="";});
m.on("click",LAYER,e=>{
 const f=e.features?.[0],s=data?.[f?.properties?.i];if(!on||!s||window.kortMeasure?.isOn()||!document.getElementById("profilePanel").hidden)return;
 popup?.remove();
 const host=document.createElement("div");host.className="mx-camera-popup";
 const h=document.createElement("b");h.textContent=s.name;host.append(h);
 const select=document.createElement("select");select.setAttribute("aria-label","Veldu sjónarhorn");
 const img=document.createElement("img");
 const note=document.createElement("p");
 const source=document.createElement("a");source.href="https://umferdin.is/";source.textContent="Vegagerðin · Umferðin";source.target="_blank";source.rel="noopener";
 for(const [i,v] of s.photos.entries()){const o=document.createElement("option");o.value=i;o.textContent=v.label;select.append(o);}
 function show(){const v=s.photos[+select.value];if(!v)return;note.hidden=true;img.hidden=false;img.alt=v.label;img.src=v.url;}
 img.addEventListener("error",()=>{img.hidden=true;note.textContent="Myndin fékkst ekki. Skoðaðu stöðina á Umferðinni.";note.hidden=false;});
 select.addEventListener("change",show);
 host.append(select,img,note,source);show();
 popup=new maplibregl.Popup({closeButton:true,maxWidth:"300px"}).setLngLat(f.geometry.coordinates).setDOMContent(host).addTo(m);
});
btn.addEventListener("click",async()=>{
 if(busy)return;
 if(on){
   on=false;btn.setAttribute("aria-pressed","false");popup?.remove();
   if(m.getLayer(LAYER))m.removeLayer(LAYER);if(m.getSource(SRC))m.removeSource(SRC);
   status.textContent="Vefmyndavélar faldar.";return;
 }
 busy=true;btn.disabled=true;status.textContent="Sæki vefmyndavélar…";
 try{
   if(!data){const res=await fetch("/api/map-cameras"),j=await res.json();if(!res.ok||!j.ok||!Array.isArray(j.stations))throw Error();data=j.stations;}
   on=true;btn.setAttribute("aria-pressed","true");paint();document.getElementById("kortPanel").close();
   window.kortNotify("Vefmyndavélar virkar. Færðu kortið nær og ýttu á grænan punkt.");
 }catch{status.textContent="Vefmyndavélarnar bárust ekki. Prófaðu aftur síðar.";}
 finally{busy=false;btn.disabled=false;}
});
})();
