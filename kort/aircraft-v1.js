"use strict";
(() => {
 const map=window.kortMap;if(!map)return;
 const operators=Object.freeze({ICE:"Icelandair",WZZ:"Wizz Air Hungary",WMT:"Wizz Air Malta",EJU:"easyJet Europe",EZY:"easyJet UK",BAW:"British Airways",DLH:"Lufthansa",SAS:"SAS",NAX:"Norwegian Air Shuttle",SWR:"Swiss International Air Lines",UAL:"United Airlines",DAL:"Delta Air Lines",ACA:"Air Canada",THY:"Turkish Airlines"});
 const logos={unknown:"#0e7494",inbound:"#09754a",outbound:"#92449c",overflight:"#2458ab",domestic:"#a65c17"};
 const ICON="kort-aircraft-symbols",ROUTE="kort-aircraft-route",DOT="kort-aircraft-airports";
 const shapes="M0 -12 C1.5 -12 2 -9.5 2 -7 L2 -3 10 2 10 4 2 1.7 1.8 7 5 9.3 5 10.6 0 9.4 -5 10.6 -5 9.3 -1.8 7 -2 1.7 -10 4 -10 2 -2 -3 -2 -7 C-2 -9.5 -1.5 -12 0 -12Z";
 const number=new Intl.NumberFormat("is-IS",{maximumFractionDigits:1});
 const time=new Intl.DateTimeFormat("is-IS",{timeZone:"UTC",hour:"2-digit",minute:"2-digit",hourCycle:"h23"});
 const fc=(features=[])=>({type:"FeatureCollection",features});
 const matching=/^([A-Z]{3})[0-9][A-Z0-9]{0,3}$/;
 const routeCache=new Map();
 let source,latest=fc(),current=null,mode=true;
 function label(callsign){const m=matching.exec(callsign);return m&&Object.hasOwn(operators,m[1])?operators[m[1]]:null;}
 function isIceland(airport){return /^BI[A-Z]{2}$/.test(airport.code);}
 function typeOf(route){const a=isIceland(route.origin),b=isIceland(route.destination);return a&&b?"domestic":b?"inbound":a?"outbound":"overflight";}
 const normal=(lon,ref)=>lon+360*Math.round((ref-lon)/360);
 function routeFeatures(item){
  if(!item?.route)return fc();
  const p=item.coordinates,o=item.route.origin,d=item.route.destination;
  return fc([o,d].flatMap((field,i)=>{
   const loc=[normal(field.lon,p[0]),field.lat],leg=i?"destination":"origin";
   return [{type:"Feature",geometry:{type:"LineString",coordinates:i?[p,loc]:[loc,p]},properties:{leg}},
      {type:"Feature",geometry:{type:"Point",coordinates:loc},properties:{leg,code:field.code}}];
  }));
 }
 function ensure(id){
  source=id;
  const needsPaint=!map.getLayer(ICON);
  if(!map.getSource(ROUTE))map.addSource(ROUTE,{type:"geojson",data:routeFeatures(mode?current:null)});
  if(!map.getLayer(ROUTE))map.addLayer({id:ROUTE,source:ROUTE,type:"line",filter:["==",["geometry-type"],"LineString"],paint:{"line-color":["match",["get","leg"],"origin","#67569a","#107933"],"line-width":2.4,"line-dasharray":[1.4,2.4]}},id+"-layer");
  if(!map.getLayer(DOT))map.addLayer({id:DOT,source:ROUTE,type:"circle",filter:["==",["geometry-type"],"Point"],paint:{"circle-radius":5,"circle-color":["match",["get","leg"],"origin","#67569a","#107933"],"circle-stroke-width":2,"circle-stroke-color":"#fff"}});
  for(const [key,color] of Object.entries(logos)){
   const name="kort-plane-"+key;if(map.hasImage(name))continue;
   const c=document.createElement("canvas");c.width=64;c.height=64;const g=c.getContext("2d");
   if(!g)continue;
   g.translate(32,33);g.scale(2,2);g.lineJoin="round";
   const plane=new Path2D(shapes);g.lineWidth=2.5;g.strokeStyle="#fff";g.stroke(plane);g.fillStyle=color;g.fill(plane);
   map.addImage(name,g.getImageData(0,0,64,64),{pixelRatio:2});
  }
  if(!map.getLayer(ICON))map.addLayer({id:ICON,source:id,type:"symbol",filter:["==",["typeof",["get","heading_deg"]],"number"],layout:{
   "icon-image":["match",["get","route_kind"],"inbound","kort-plane-inbound","outbound","kort-plane-outbound","overflight","kort-plane-overflight","domestic","kort-plane-domestic","kort-plane-unknown"],
   "icon-rotate":["number",["get","heading_deg"],0],"icon-rotation-alignment":"map","icon-pitch-alignment":"viewport","icon-size":["interpolate",["linear"],["zoom"],4,0.88,10,1.12],"icon-allow-overlap":true
  }});
  if(needsPaint)paint();
 }
 function paint(){
  const now=Date.now();
  map.getSource(source)?.setData(fc(latest.features.map(f=>{
   const c=f.properties.callsign,cache=routeCache.get(c);
   return cache?.route&&cache.expires>now?{...f,properties:{...f.properties,route_kind:typeOf(cache.route)}}:f;
  })));
  map.getSource(ROUTE)?.setData(routeFeatures(mode?current:null));
 }
 function receive(data){
  latest=data;
  if(current){
   const f=data.features.find(x=>x.properties.callsign&&x.properties.callsign===current.callsign);
   if(f){
    current.coordinates=f.geometry.coordinates;
    current.popup.setLngLat(current.coordinates);
    current.stats(f.properties);
   }else current.popup.remove();
  }
  paint();
 }
 function visible(show){
  if(mode===show)return;
  mode=show;
  for(const id of [ICON,ROUTE,DOT])if(map.getLayer(id))map.setLayoutProperty(id,"visibility",show?"visible":"none");
  if(!show)current?.popup.remove();
 }
 function disable(){
  current?.popup.remove();
  latest=fc();mode=true;
  for(const id of [ICON,DOT,ROUTE])if(map.getLayer(id))map.removeLayer(id);
  if(map.getSource(ROUTE))map.removeSource(ROUTE);
 }
 function div(className,txt){const el=document.createElement("div");el.className=className;el.textContent=txt;return el;}
 function validAirport(v){return v&&typeof v.code==="string"&&/^[A-Z0-9]{3,4}$/.test(v.code)&&typeof v.lat==="number"&&Math.abs(v.lat)<=90&&typeof v.lon==="number"&&Math.abs(v.lon)<=180;}
 function renderRoute(item,route,status){
  if(item!==current)return;
  item.detail.replaceChildren();
  item.route=route;
  if(route){
   item.detail.append(div("kort-popup-title",route.origin.code+" → "+route.destination.code));
   const name = a=>typeof a.name==="string"&&a.name.trim()?a.name:a.code;
   item.detail.append(div("kort-popup-sub",name(route.origin)+" → "+name(route.destination)));
   const note=document.createElement("small");
   const category={inbound:"Til Íslands",outbound:"Frá Íslandi",overflight:"Yfirflug",domestic:"Innanlands"}[typeOf(route)];
   note.textContent=category+" · Áætluð leið út frá kallmerki. Punktalínurnar sýna ekki flugslóð.";
   item.detail.append(note);
   const source=document.createElement("a");source.href="https://github.com/vradarserver/standing-data";source.textContent="Leiðir: Virtual Radar Server · CC0";source.className="kort-popup-meta";source.target="_blank";source.rel="noopener";
   item.detail.append(source,document.createTextNode(" · "));
   const airports=document.createElement("a");airports.href="https://ourairports.com/data/";airports.textContent="Flugvellir: OurAirports";airports.className="kort-popup-meta";airports.target="_blank";airports.rel="noopener";item.detail.append(airports);
  }else item.detail.textContent=status;
  paint();
 }
 function open(ev){
  if(!mode||window.kortMeasure?.isOn()||document.getElementById("profilePanel")?.hidden===false)return;
  const f=ev.features?.[0];if(!f)return;
  current?.popup.remove();
  const p=f.properties||{},callsign=String(p.callsign||"").trim().toUpperCase(),coordinates=f.geometry.coordinates;
  const body=document.createElement("div"),name=label(callsign);
  const title=div("kort-popup-title",name||callsign||"Óauðkennt flug");
  const code=div("kort-popup-sub",name?callsign+" · Flugrekandi úr ICAO-kallmerki":"");
  const stats=div("kort-popup-sub",""),detail=div("kort-flight-route","");
  function updateStats(props){
   const values=[];
   if(Number.isFinite(props.alt_m))values.push(number.format(props.alt_m/1000)+" km hæð");
   if(Number.isFinite(props.velocity_ms))values.push(Math.round(props.velocity_ms*3.6)+" km/klst.");
   if(Number.isFinite(props.heading_deg))values.push(props.heading_deg+"° flugstefna");
   const stamp=Date.parse(props.reportedAt||"");
   stats.replaceChildren(div("kort-popup-sub",values.join(" · ")),div("kort-popup-meta",props.demo===true?"Sýnidæmi · ekki lifandi":Number.isFinite(stamp)?"Mæld staða "+time.format(stamp)+" UTC":""));
  }
  body.append(title,code,stats,detail);updateStats(p);
  const popup=new maplibregl.Popup({focusAfterOpen:false,maxWidth:"305px"}).setLngLat(ev.lngLat).setDOMContent(body);
  const item={callsign,coordinates:[normal(coordinates[0],ev.lngLat.lng),coordinates[1]],popup,detail,route:null,stats:updateStats,request:null};
  current=item;
  popup.on("close",()=>{if(current===item){current=null;item.request?.abort();paint();}});
  popup.addTo(map);
  if(!matching.test(callsign)){renderRoute(item,null,"Engin staðfest leið.");return;}
  const cache=routeCache.get(callsign);
  if(cache?.expires>Date.now()){renderRoute(item,cache.route,"Engin áætluð leið fannst.");return;}
  item.detail.textContent="Athuga hvort áætluð leið finnist…";
  const ac=new AbortController();item.request=ac;const timer=setTimeout(()=>ac.abort(),7000);
  const url="/api/flight-route?callsign="+encodeURIComponent(callsign)+"&lat="+coordinates[1].toFixed(2)+"&lon="+coordinates[0].toFixed(2);
  fetch(url,{signal:ac.signal}).then(async r=>{if(!r.ok)throw Error();return r.json();}).then(j=>{
   if(!j.ok)throw Error();
   const r=j.route, route=r?.plausible===true&&validAirport(r.origin)&&validAirport(r.destination)?r:null;
   if(routeCache.size>=100)routeCache.delete(routeCache.keys().next().value);
   routeCache.set(callsign,{route,expires:Date.now()+(route?30:4)*60000});
   renderRoute(item,route,"Engin áætluð leið fannst.");
  }).catch(()=>renderRoute(item,null,"Leiðargögn náðust ekki.")).finally(()=>clearTimeout(timer));
 }
 function bind(id){
  source=id;
  for(const layer of [ICON,id+"-layer"]){
   map.on("click",layer,open);
   map.on("mouseenter",layer,()=>{map.getCanvas().style.cursor="pointer";});
   map.on("mouseleave",layer,()=>{map.getCanvas().style.cursor="";});
  }
 }
 window.kortAircraft={ensure,receive,visible,disable,bind};
})();
