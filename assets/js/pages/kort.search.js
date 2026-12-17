"use strict";
(() => {
  const map=window.kortMap;
  if(!map)return;
  const el=id=>document.getElementById(id);
  const dialog=el("kortSearchOverlay"),input=el("kortSearchOv"),form=el("kortSearchFormOv"),status=el("mapSearchStatus");
  const dock=el("mapMatches"),list=el("mapMatchesList"),toggle=el("mapMatchesToggle"),start=el("openSearch");
  if(!dock || !list || !toggle)return;
  let pending=null,selected=null,routePopup=null,labelPopup=null,pinned=null,items=[];
  const closeDialog=()=>{if(dialog.open)dialog.close();};
  start.addEventListener("click",()=>{dialog.showModal();input.focus();input.select();});
  el("kortSearchOvClose").addEventListener("click",closeDialog);
  dialog.addEventListener("click",e=>{
    if(e.target!==dialog)return;
    const r=dialog.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)closeDialog();
  });
  dialog.addEventListener("close",()=>{if(!dialog.open){pending?.abort();pending=null;}});
  input.addEventListener("input",()=>{
    pending?.abort();pending=null;
    status.textContent="Sláðu inn stað eða heimilisfang.";
  });
  toggle.addEventListener("click",()=>{list.hidden=!list.hidden;toggle.setAttribute("aria-expanded",String(!list.hidden));});
  el("mapMatchesClose").addEventListener("click",()=>{clearMatches();start.focus({preventScroll:true});});
  document.addEventListener("keydown",e=>{
    if(e.key!=="Escape"||dialog.open||(!dock.hidden&&el("gameSetup")?.open)||!el("gameScreen")?.hidden)return;
    if(!dock.hidden){clearMatches();start.focus({preventScroll:true});}
  });
  function pretty(r){
    return typeof r.label==="string"&&r.label.trim()?r.label.trim():"Fundinn staður";
  }
  function clearLabel(){
    labelPopup?.remove();labelPopup=null;
    for(const it of items){it.button.classList.remove("is-preview");it.point.classList.remove("is-preview");}
  }
  function clearMatches(){
    pinned=null;clearLabel();
    for(const it of items)it.marker.remove();
    items=[];list.replaceChildren();dock.hidden=true;
  }
  function clearSelection(){
    selected?.remove();selected=null;
    routePopup?.remove();routePopup=null;
  }
  function select(r,label){
    closeDialog();clearMatches();clearSelection();
    const point=[r.lng,r.lat];
    selected=new maplibregl.Marker({color:"#177f9b"}).setLngLat(point).addTo(map);
    map.flyTo({center:point,zoom:Math.max(13,map.getZoom())});
    const box=document.createElement("div");box.className="kort-popup";
    const title=document.createElement("div");title.className="kort-popup-title";title.textContent=label;
    const desc=document.createElement("p");desc.className="kort-popup-sub";desc.textContent="Til að reikna akstursleið þarf núverandi staðsetningu.";
    const route=document.createElement("button");route.type="button";route.className="kort-mini-btn";route.textContent="Reikna leið héðan";
    route.addEventListener("click",()=>{
      routePopup?.remove();
      window.kortRouting?.setDestination(r.lng,r.lat,label);
      window.kortRouting?.startWatch();
    });
    box.append(title,desc,route);
    routePopup=new maplibregl.Popup({closeOnClick:false,maxWidth:"300px"}).setLngLat(point).setDOMContent(box).addTo(map);
  }
  function labelFor(it,keep=false){
    if(pinned&&!keep&&pinned!==it)return;
    clearLabel();
    if(keep)pinned=it;
    it.button.classList.add("is-preview");it.point.classList.add("is-preview");
    const box=document.createElement("div"),text=document.createElement("span");
    text.textContent=it.label;box.append(text);
    if(keep){
      const choose=document.createElement("button");choose.type="button";choose.textContent="Velja stað";
      choose.addEventListener("click",()=>select(it.r,it.label));box.append(choose);
    }
    labelPopup=new maplibregl.Popup({
      closeButton:false,closeOnClick:false,focusAfterOpen:false,offset:22,maxWidth:"245px",
      className:"map-match-label"+(keep?" is-pinned":"")
    }).setLngLat([it.r.lng,it.r.lat]).setDOMContent(box).addTo(map);
  }
  function showMatches(rows){
    closeDialog();clearMatches();clearSelection();
    const bounds=new maplibregl.LngLatBounds();
    items=rows.map((r,i)=>{
      const label=pretty(r), num=String(i+1);
      const point=document.createElement("button");point.type="button";point.className="map-match-marker";point.setAttribute("role","button");point.setAttribute("aria-label",num+". "+label);point.textContent=num;
      const li=document.createElement("li"),button=document.createElement("button"),badge=document.createElement("span"),text=document.createElement("span");
      button.type="button";badge.className="map-match-number";badge.textContent=num;badge.setAttribute("aria-hidden","true");text.textContent=label;button.append(badge,text);li.append(button);list.append(li);
      bounds.extend([r.lng,r.lat]);
      const marker=new maplibregl.Marker({element:point,anchor:"center"}).setLngLat([r.lng,r.lat]).addTo(map);
      const item={r,label,button,point,marker};
      for(const target of [button,point]){
        target.addEventListener("pointerenter",e=>{if(e.pointerType==="mouse")labelFor(item);});
        target.addEventListener("pointerleave",e=>{if(e.pointerType==="mouse"&&!pinned&&target!==document.activeElement)clearLabel();});
        target.addEventListener("focus",()=>{if(!pinned)labelFor(item);});
        target.addEventListener("blur",()=>{if(!pinned)clearLabel();});
      }
      point.addEventListener("click",e=>{
        e.stopPropagation();
        if((e.pointerType==="touch"||matchMedia("(hover: none)").matches)&&e.detail!==0){
          if(pinned===item)select(r,label);
          else labelFor(item,true);
        }else select(r,label);
      });
      button.addEventListener("click",()=>select(r,label));
      return item;
    });
    toggle.textContent=rows.length+" niðurstöður";
    list.hidden=false;toggle.setAttribute("aria-expanded","true");dock.hidden=false;
    requestAnimationFrame(()=>{
      if(dock.hidden||items.length!==rows.length||items[0]?.r!==rows[0])return;
      const height=map.getContainer().clientHeight;
      const top=Math.min(Math.floor(height*.54),Math.ceil(dock.getBoundingClientRect().bottom)+18);
      map.fitBounds(bounds,{padding:{top,bottom:Math.min(70,Math.floor(height*.22)),left:45,right:45},maxZoom:16,duration:680});
      toggle.focus({preventScroll:true});
    });
  }
  map.on("click",()=>{if(pinned){pinned=null;clearLabel();}});
  form.addEventListener("submit",async e=>{
    e.preventDefault();
    const q=input.value.trim();
    if(!q)return;
    pending?.abort();
    const req=new AbortController();pending=req;
    status.textContent="Leita…";
    try{
      const res=await fetch("/api/geocode?"+new URLSearchParams({q,limit:"5"}),{signal:req.signal});
      if(!res.ok)throw new Error("search");
      const d=await res.json();
      if(!d.ok)throw new Error("search");
      if(pending!==req||req.signal.aborted)return;
      const rows=(Array.isArray(d.results)?d.results:d.result?[d.result]:[]).filter(r=>r&&Number.isFinite(r.lat)&&Number.isFinite(r.lng)&&Math.abs(r.lat)<=90&&Math.abs(r.lng)<=180);
      if(rows.length===0){status.textContent="Ekkert fannst. Prófaðu annað heiti.";return;}
      if(rows.length===1)select(rows[0],pretty(rows[0]));
      else showMatches(rows);
      status.textContent="Sláðu inn stað eða heimilisfang.";
    } catch {if(pending===req&&!req.signal.aborted)status.textContent="Leitin er ekki tiltæk núna. Reyndu aftur.";}
    finally{if(pending===req)pending=null;}
  });
})();
