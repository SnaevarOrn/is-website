"use strict";
(() => {
  const map=window.kortMap;
  if(!map)return;
  const dialog=document.getElementById("kortSearchOverlay");
  const input=document.getElementById("kortSearchOv");
  const form=document.getElementById("kortSearchFormOv");
  const status=document.getElementById("mapSearchStatus");
  const results=document.getElementById("mapSearchResults");
  let pending=null, marker=null, popup=null;
  const start=document.getElementById("openSearch");
  start.addEventListener("click",()=>{dialog.showModal();input.focus();input.select();});
  document.getElementById("kortSearchOvClose").addEventListener("click",()=>dialog.close());
  dialog.addEventListener("click",e=>{
    if(e.target!==dialog)return;
    const r=dialog.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();
  });
  dialog.addEventListener("close",()=>{pending?.abort();pending=null;});
  input.addEventListener("input",()=>{
    pending?.abort();pending=null;results.replaceChildren();
    status.textContent="Sláðu inn stað eða heimilisfang.";
  });
  function select(r,label){
    dialog.close();
    const point=[r.lng,r.lat];
    if(!marker) marker=new maplibregl.Marker({color:"#177f9b"}).setLngLat(point).addTo(map);
    else marker.setLngLat(point);
    map.flyTo({center:point,zoom:Math.max(13,map.getZoom())});
    popup?.remove();
    const box=document.createElement("div");box.className="kort-popup";
    const title=document.createElement("div");title.className="kort-popup-title";title.textContent=label;
    const desc=document.createElement("p");desc.className="kort-popup-sub";desc.textContent="Til að reikna akstursleið þarf núverandi staðsetningu.";
    const route=document.createElement("button");route.type="button";route.className="kort-mini-btn";route.textContent="Reikna leið héðan";
    route.addEventListener("click",()=>{
      popup?.remove();
      window.kortRouting.setDestination(r.lng,r.lat,label);
      window.kortRouting.startWatch();
    });
    box.append(title,desc,route);
    popup=new maplibregl.Popup({closeOnClick:false,maxWidth:"300px"}).setLngLat(point).setDOMContent(box).addTo(map);
  }
  form.addEventListener("submit",async e=>{
    e.preventDefault();
    const q=input.value.trim();
    if(!q)return;
    pending?.abort();
    const req=new AbortController();pending=req;
    results.replaceChildren();status.textContent="Leita…";
    try{
      const res=await fetch("/api/geocode?"+new URLSearchParams({q,limit:"5"}),{signal:req.signal});
      if(!res.ok)throw new Error("search");
      const d=await res.json();
      if(!d.ok)throw new Error("search");
      if(pending!==req||req.signal.aborted)return;
      const rows=(Array.isArray(d.results)?d.results:d.result?[d.result]:[]).filter(r=>Number.isFinite(r.lat)&&Number.isFinite(r.lng));
      status.textContent=rows.length ? "Veldu stað á listanum." : "Ekkert fannst. Prófaðu annað heiti.";
      for(const r of rows){
        const li=document.createElement("li");
        const b=document.createElement("button");
        const label=typeof r.label==="string" && r.label.trim() ? r.label : "Fundinn staður";
        b.type="button";b.textContent=label;b.addEventListener("click",()=>select(r,label));
        li.append(b);results.append(li);
      }
    } catch {if(pending===req&&!req.signal.aborted)status.textContent="Leitin er ekki tiltæk núna. Reyndu aftur.";}
    finally{if(pending===req)pending=null;}
  });
})();
