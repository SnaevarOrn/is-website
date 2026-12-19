"use strict";

(() => {
  const map = window.kortMap;
  if (!map) return;

  const storageKey="kort_addons_on_v1", empty=()=>({type:"FeatureCollection",features:[]});
  const time = new Intl.DateTimeFormat("is-IS",{timeZone:"UTC",day:"numeric",month:"short",hour:"2-digit",minute:"2-digit",hourCycle:"h23"});
  const defs={
    flights:{label:"Flugvélar",id:"addon-flights",min:4.5,period:240000,
      src:"https://www.adsb.lol/docs/open-data/api",credit:"adsb.lol contributors",license:"ODbL 1.0",licenseUrl:"https://opendatacommons.org/licenses/odbl/1-0/",
      paint:{"circle-radius":5,"circle-color":"#597587","circle-stroke-width":1.5,"circle-stroke-color":"#fff"}},
    roads:{label:"Færð á vegum",id:"addon-roads",min:7,period:120000,
      src:"https://www.vegagerdin.is/vegagerdin/gagnasafn/faerd-gagnasnid",credit:"Vegagerðin · Færð",license:"CC BY 4.0",licenseUrl:"https://creativecommons.org/licenses/by/4.0/",
      paint:{"line-width":3,"line-opacity":0.95,"line-color":["match",["get","code"],
        ["LOKAD","OFAERT_VEDUR","OFAERT_ANNAD"],"#d62e4c",["HALKA","HALKUBLETTIR"],"#186ece",["SNJOTHEKJA","THAEFINGUR"],"#7055b9","GREIDFAERT","#219876","#878f99"]}}
  };
  const states={flights:{},roads:{}};
  const demoFlight=/^kort-flugvelar\.is-website-1za\.pages\.dev$/.test(location.hostname)
    && new URLSearchParams(location.search).get("flug")==="synidaemi";
  const normalize=k=>k==="roadcond"?"roads":k;
  const url = key => {
    if(key==="flights")return "/api/flights";
    const b=map.getBounds();
    return "/api/roads?bbox="+[Math.floor(b.getWest()),Math.floor(b.getSouth()),Math.ceil(b.getEast()),Math.ceil(b.getNorth())].join(",");
  };
  function timeText(value){
    const n=Date.parse(value);
    return Number.isFinite(n)?time.format(n)+" UTC":"";
  }
  function status(key,message, fetchedAt){
    const d=defs[key], st=states[key], button=document.querySelector('[data-addon="'+(key==="roads"?"roadcond":key)+'"]');
    if(!button)return;
    let el=st.status;
    if(!el||!el.isConnected){
      el=document.createElement("p");el.setAttribute("role","status");
      el.style.cssText="margin:0;padding:4px 0 9px;font-size:.8rem;grid-column:1/-1";
      button.insertAdjacentElement("afterend",el);st.status=el;
    }
    el.replaceChildren(document.createTextNode(d.label+": "+message+" "));
    for(const [href,caption] of [[d.src,d.credit],[d.licenseUrl,d.license]]){
      const a=document.createElement("a");a.href=href;a.textContent=caption;el.append(a,document.createTextNode(" · "));
    }
    el.append(document.createTextNode(fetchedAt?"Sótt "+timeText(fetchedAt)+".":(key==="roads"?"Sjá umferdin.is fyrir opinberar upplýsingar.":"Ófullkomin flugumferð; aðeins til upplýsingar.")));
  }
  function ensure(key){
    const d=defs[key], st=states[key];
    if(!map.getSource(d.id))map.addSource(d.id,{type:"geojson",data:st.data||empty(),attribution:d.credit+" · "+d.license});
    if(!map.getLayer(d.id+"-layer"))map.addLayer({id:d.id+"-layer",type:key==="roads"?"line":"circle",source:d.id,paint:d.paint,...(key==="flights"?{filter:["!=",["typeof",["get","heading_deg"]],"number"]}:{})});
    if(key==="flights")window.kortAircraft?.ensure(d.id);
  }
  function flag(key,show){
    try{if(map.getLayer(defs[key].id+"-layer"))map.setLayoutProperty(defs[key].id+"-layer","visibility",show?"visible":"none");if(key==="flights")window.kortAircraft?.visible(show);}catch{}
  }
  function erase(key){
    const id=defs[key].id;
    if(key==="flights")window.kortAircraft?.disable();
    try{if(map.getLayer(id+"-layer"))map.removeLayer(id+"-layer");if(map.getSource(id))map.removeSource(id);}catch{}
  }
  async function refresh(key,reason){
    const d=defs[key], st=states[key];
    if(!st.on)return;
    if(map.getZoom()<d.min){
      flag(key,false);
      if(!st.zoomedOut)status(key,"Stækkaðu kortið til að sjá lagið.");
      st.zoomedOut=true;
      return;
    }
    st.zoomedOut=false;
    try{ensure(key);}catch{return;}
    flag(key,true);
    if(key==="flights"&&demoFlight){
      if(!st.last){
        st.last=Date.now();
        st.data={type:"FeatureCollection",features:[{type:"Feature",geometry:{type:"Point",coordinates:[-22.46,64.12]},properties:{callsign:"ICE101",heading_deg:299,alt_m:4200,velocity_ms:153,demo:true}}]};
        window.kortAircraft?.receive(st.data);
        status(key,"Sýnidæmi, ekki lifandi flug.");
      }
      return;
    }
    const endpoint=url(key);
    if(reason!=="timer"&&st.url===endpoint&&(st.request||Date.now()-(st.last||0)<d.period))return;
    if(st.request&&st.url===endpoint)return;
    if(st.request)st.request.abort();
    const controller=new AbortController();
    st.request=controller;st.url=endpoint;
    if(!st.last)status(key,"Sæki gögn…");
    try{
      const res=await fetch(endpoint,{signal:controller.signal,headers:{Accept:"application/json"}});
      if(!res.ok)throw Error("unavailable");
      const data=await res.json();
      if(!data?.ok||data.geojson?.type!=="FeatureCollection"||!Array.isArray(data.geojson.features))throw Error("bad payload");
      if(!st.on||st.request!==controller||controller.signal.aborted)return;
      st.data=data.geojson;
      if(key==="flights"&&window.kortAircraft)window.kortAircraft.receive(st.data);else map.getSource(d.id)?.setData(st.data);
      const when=timeText(data.observedAt);
      const msg=data.stale?"Gögn eru of gömul til að sýna.":!st.data.features.length?"Engin gögn fundust fyrir svæðið.":(key==="roads"?"Nýjasta útgáfa Vegagerðarinnar: ":(data.delayed?"Seinkuð staða frá ":"Staða frá "))+(when||"óþekktum tíma")+".";
      status(key,msg,data.fetchedAt||data.observedAt);
    }catch{
      if(!controller.signal.aborted&&st.request===controller&&st.on){
        st.data=empty();
        if(key==="flights"&&window.kortAircraft)window.kortAircraft.receive(st.data);else map.getSource(d.id)?.setData(st.data);
        status(key,"Ekki náðist í gögn. Reynum aftur eftir smástund.");
      }
    }finally{
      if(st.request===controller){st.request=null;st.last=Date.now();}
    }
  }
  function persist(){try{localStorage.setItem(storageKey,JSON.stringify(Object.keys(states).filter(k=>states[k].on)));}catch{}}
  function toggle(key,on){
    key=normalize(key);
    if(!(key in defs))return false;
    const d=defs[key],st=states[key];
    st.on=typeof on==="boolean"?on:!st.on;
    clearInterval(st.interval);
    if(st.on){
      st.last=0;refresh(key,"toggle");st.interval=setInterval(()=>refresh(key,"timer"),d.period);
    }else{
      st.request?.abort();st.request=null;st.last=0;st.data=null;st.zoomedOut=false;st.status?.remove();erase(key);
    }
    if(!demoFlight)persist();return st.on;
  }
  const both=reason=>Object.keys(defs).forEach(k=>refresh(k,reason));
  map.on("moveend",()=>both("move"));
  map.on("idle",()=>both("idle"));
  map.on("style.load",()=>both("style"));
  for(const [key,d] of Object.entries(defs)){
    if(key==="flights"&&window.kortAircraft){window.kortAircraft.bind(d.id);continue;}
    map.on("click",d.id+"-layer",ev=>{
      const p=ev.features?.[0]?.properties;
      if(!p||!window.maplibregl)return;
      const content=document.createElement("div"), h=document.createElement("strong"), text=document.createElement("div");
      h.className="kort-popup-title";
      text.className="kort-popup-sub";
      h.textContent=key==="roads"?(p.name||"Vegakafli"):(p.callsign||"Óauðkennt flug");
      text.textContent=key==="roads"?p.condition+(p.notice?" · "+p.notice:""):[Number.isFinite(p.alt_m)?(p.alt_m/1000).toLocaleString("is-IS")+" km":null,Number.isFinite(p.velocity_ms)?Math.round(p.velocity_ms*3.6)+" km/klst.":null].filter(Boolean).join(" · ");
      const date=document.createElement("small");
      date.className="kort-popup-meta";
      date.textContent=timeText(p.reportedAt);
      content.append(h,text,date);
      new maplibregl.Popup().setLngLat(ev.lngLat).setDOMContent(content).addTo(map);
    });
  }
  try{const saved=JSON.parse(localStorage.getItem(storageKey)||"[]");if(!demoFlight&&Array.isArray(saved))saved.forEach(k=>{if(k==="roads"||k==="flights")toggle(k,true);});}catch{}
  if(demoFlight){map.jumpTo({center:[-22.46,64.12],zoom:8});toggle("flights",true);window.kortNotify("Sýnidæmi: ekki lifandi flug.",{duration:6500});}
  window.kortAddonsLive={toggle,set:(k,on)=>toggle(k,!!on),isOn:k=>!!states[normalize(k)]?.on,refresh:()=>both("style"),list:()=>["flights","roadcond"]};
})();
