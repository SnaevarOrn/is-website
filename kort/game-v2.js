"use strict";
(() => {
  const by = id => document.getElementById(id);
  const setup = by("gameSetup"), form = by("gameForm"), launch = by("mapPlay"), shell = by("mapShell"), screen = by("gameScreen");
  if (!setup || !form || !launch) return;
  const level = by("gameDifficulty"), progress = by("gameProgress"), prompt = by("gamePrompt"), score = by("gameScore"), feedback = by("gameFeedback");
  const guessButton = by("gameConfirm"), next = by("gameNext"), center = by("gameCenter"), again = by("gameAgain"), back = by("gameBack");
  const bounds = [[63.29,-24.65],[66.6,-13.40]];
  const rounds = 5, categoryNames={towns:"BÆIR",glaciers:"JÖKLAR",fjords:"FIRÐIR",islands:"EYJAR"};
  const bottom=by("gameBottom"), summary=by("gameSummary"), summaryList=by("gameSummaryList");
  const pct = n => {const v=Math.round(n*10)/10;return String(v).replace(".",",")+"%";};
  const kmText = n => String(Math.round(n*10)/10).replace(".",",")+" km";
  let history=[];
  const hints = {
    towns: {easy:"Stærri staðir, með að minnsta kosti 2.500 íbúa.",medium:"Staðir með að minnsta kosti 500 íbúa.",hard:"Blandað úrval. Að minnsta kosti þrjár spurningar um staði með færri en 500 íbúa."},
    glaciers: {easy:"Stærstu og þekktustu jöklarnir.",medium:"Stórir og minni jöklar.",hard:"Blandað úrval, líka litlir og óþekktari jöklar."},
    fjords:{easy:"Stóru og þekktu firðirnir.",medium:"Þekktir firðir í fleiri landshlutum.",hard:"Blandað úrval með minni fjörðum."},
    islands:{easy:"Stærri og þekktari eyjar.",medium:"Þekktar eyjar og nokkrar minni.",hard:"Blandað úrval með minni eyjum."}
  };
  let map, overlays, data, loading, deck=[], type, difficulty, index, total, best, guess, phase="off", ghost;
  const category = () => form.elements.gameType.value;
  const hint = () => {by("gameDifficultyHelp").textContent=hints[category()][level.value];};
  form.addEventListener("change",hint);
  hint();
  function ready(){
    if (!loading) loading = Promise.all([
      new Promise((resolve,reject)=>{
        if(window.L){resolve();return;}
        const s=document.createElement("script");
        s.src="/kort/game-leaflet-1.9.4.js";
        s.onload=()=>window.L ? resolve() : reject(new Error("map"));
        s.onerror=()=>{s.remove();reject(new Error("map"));};document.head.append(s);
      }),
      fetch("/kort/game-data-v2.json").then(r=>{if(!r.ok)throw new Error("data");return r.json();})
    ]).then(([,rows])=>{data=rows;}).catch(e=>{loading=null;throw e;});
    return loading;
  }
  launch.addEventListener("click",()=>{by("gameSetupStatus").hidden=true;setup.showModal();});
  by("gameSetupClose").addEventListener("click",()=>setup.close());
  function shuffled(a){
    const o=a.slice();
    for(let i=o.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[o[i],o[j]]=[o[j],o[i]];}
    return o;
  }
  function choose(rows,kind,grade){
    if(kind==="towns"){
      if(grade==="easy")return shuffled(rows.filter(x=>x.pop>=2500)).slice(0,rounds);
      if(grade==="medium")return shuffled(rows.filter(x=>x.pop>=500)).slice(0,rounds);
      const small=shuffled(rows.filter(x=>x.pop<500)).slice(0,3);
      const used=new Set(small.map(x=>x.name));
      return shuffled(small.concat(shuffled(rows.filter(x=>!used.has(x.name))).slice(0,rounds-small.length)));
    }
    const rank={easy:1,medium:2,hard:3}[grade];
    if(rank<3)return shuffled(rows.filter(x=>x.rank<=rank)).slice(0,rounds);
    const small=shuffled(rows.filter(x=>x.rank===3)).slice(0,2);
    const used=new Set(small.map(x=>x.name));
    return shuffled(small.concat(shuffled(rows.filter(x=>!used.has(x.name))).slice(0,rounds-small.length)));
  }
  function distance(a,b){
    const rad=n=>n*Math.PI/180, y=rad(b[0]-a[0]), x=rad(b[1]-a[1]);
    const h=Math.sin(y/2)**2+Math.cos(rad(a[0]))*Math.cos(rad(b[0]))*Math.sin(x/2)**2;
    return 12742 * Math.asin(Math.sqrt(Math.min(1,h)));
  }
  function points(km,grace){
    return Math.round(100 * Math.max(0,1-Math.max(0,km-grace)/240)**1.65);
  }
  const bestKey=()=> "is.kort.game.v2.best."+type+"."+difficulty;
  function getBest(){try{return Math.max(0, Number(localStorage.getItem(bestKey()))||0);}catch{return 0;}}
  function saveBest(){try{localStorage.setItem(bestKey(),String(best));}catch{}}
  function zoomAll(){
    map.fitBounds(bounds,{paddingTopLeft:[12,49],paddingBottomRight:[12,165],animate:false});
  }
  function showScore(){score.textContent=history.length ? "Skor "+pct(total/history.length) : "Skor —";}
  function setRound(){
    phase="guess";guess=null;overlays.clearLayers();ghost=null;
    bottom.dataset.phase=phase; bottom.removeAttribute("data-tone");summary.hidden=true;
    prompt.classList.remove("game-pop");
    progress.textContent=categoryNames[type]+" · "+(index+1)+" AF "+deck.length;
    prompt.textContent="Hvar er "+deck[index].name+"?";
    feedback.textContent="Pikkaðu á kortið eða veldu miðju og staðfestu.";
    feedback.removeAttribute("data-tone");
    center.hidden=guessButton.hidden=false;guessButton.disabled=true;
    next.hidden=again.hidden=back.hidden=true;
    by("gameReticle").hidden=false;
    showScore();
  }
  function play(){
    deck=choose(data[type]||[],type,difficulty);
    if(deck.length!==rounds)throw new Error("short deck");
    index=total=0;history=[];best=getBest();
    setRound();zoomAll();
    prompt.focus({preventScroll:true});
  }
  function pick(lat,lng){
    if(phase!=="guess")return;
    guess=[lat,lng];
    if(!ghost)ghost=L.circleMarker(guess,{radius:8,fillColor:"#ffe086",color:"#172a32",weight:3,fillOpacity:1,interactive:false}).addTo(overlays);
    else ghost.setLatLng(guess);
    feedback.textContent="Gisk valið. Þú getur fært punktinn áður en þú staðfestir.";
    guessButton.disabled=false;
  }
  // Geometry is stored as GeoJSON-style multi-polygons with [lat,lng] tuples for Leaflet.
  function inRing(p,ring){
    let yes=false;
    for(let i=0,k=ring.length-1;i<ring.length;k=i++){
      const a=ring[i],b=ring[k];
      if((a[0]>p[0])!==(b[0]>p[0])&&p[1]<(b[1]-a[1])*(p[0]-a[0])/(b[0]-a[0])+a[1])yes=!yes;
    }
    return yes;
  }
  function nearestSegment(p,a,b){
    const xScale=Math.cos(p[0]*Math.PI/180);
    const x=(b[1]-a[1])*xScale,y=b[0]-a[0],den=x*x+y*y;
    const k=den?Math.min(1,Math.max(0,(((p[1]-a[1])*xScale)*x+(p[0]-a[0])*y)/den)):0;
    return [a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k];
  }
  function evaluateGuess(p,entry){
    const target=[entry.lat,entry.lng];
    if(!entry.area?.length){
      const km=distance(p,target);
      return {target,anchor:target,km,inside:km<=(entry.grace??1),pts:points(km,entry.grace??1),area:false};
    }
    if(entry.area.some(([outer,...holes])=>inRing(p,outer)&&!holes.some(r=>inRing(p,r)))){
      return {target,anchor:p,km:0,inside:true,pts:100,area:true};
    }
    let km=Infinity,anchor=target;
    for(const poly of entry.area)for(const ring of poly)for(let i=0;i<ring.length;i++){
      const q=nearestSegment(p,ring[i],ring[(i+1)%ring.length]);
      const d=distance(p,q);if(d<km){km=d;anchor=q;}
    }
    return {target,anchor,km,inside:km<0.02,pts:km<0.02?100:Math.min(99,points(km,0)),area:true};
  }
  function tone(n){return n>=90?"great":n>=55?"near":"far";}
  function verdict(n){return n===100?"Beint í mark!":n>=90?"Svo gott sem í mark!":n>=75?"Mjög nálægt!":n>=55?"Vel giskað!":n>=30?"Smá út af sporinu":"Langt frá í þetta sinn";}
  function accuracy(s,withName){
    if(s.area&&s.inside)return withName?"Innan svæðisins":"Innan svæðis";
    if(s.area)return kmText(s.km)+" frá mörkum";
    return kmText(s.km)+(withName?" frá viðmiðunarpunkti":" frá punkti");
  }
  function paintRound(s,focused){
    if(focused && s.entry.area) L.polygon(s.entry.area,{color:"#8df6c5",fillColor:"#8df6c5",fillOpacity:.22,weight:2,interactive:false}).addTo(overlays);
    if(!s.area || !s.inside) L.polyline([s.guess,s.anchor],{color:"#ffe086",weight:focused?3:2,opacity:focused?1:.62,dashArray:"7 6",interactive:false}).addTo(overlays);
    L.circleMarker(s.guess,{radius:focused?7:5,fillColor:"#ffe086",color:"#172a32",weight:2,fillOpacity:1,interactive:false}).addTo(overlays);
    L.circleMarker(s.area&&s.inside?s.target:s.anchor,{radius:focused?8:5,fillColor:"#8df6c5",color:"#123430",weight:2,fillOpacity:1,interactive:false}).addTo(overlays);
  }
  function fitResults(items,focused=false){
    const coords=items.flatMap(s=>[s.guess, s.anchor, ...(s.area&&s.inside?[s.target]:[]), ...(focused&&s.entry.area?s.entry.area.flat(2):[])]);
    const panelHeight=Math.min(bottom.offsetHeight||160,innerHeight*.58);
    map.fitBounds(coords,{paddingTopLeft:[26,56],paddingBottomRight:[28,panelHeight+36],maxZoom:focused?8:7,animate:false});
  }
  function showResult(){
    if(!guess||phase!=="guess")return;
    phase="reveal";
    bottom.dataset.phase=phase;
    const entry=deck[index], hit=evaluateGuess(guess,entry);
    const s={...hit,guess:guess.slice(),entry};
    history.push(s);total+=s.pts;showScore();
    overlays.clearLayers();ghost=null;
    paintRound(s,true);
    progress.textContent="NIÐURSTAÐA · "+(index+1)+" AF "+deck.length;
    const title=pct(s.pts)+" · "+verdict(s.pts);
    bottom.dataset.tone=tone(s.pts);
    prompt.textContent=title;
    prompt.classList.add("game-pop");
    feedback.textContent=entry.name+" · "+accuracy(s,true)+".";
    if(type==="towns")feedback.textContent+=" "+entry.pop.toLocaleString("is-IS")+" íbúar ("+entry.popLabel+").";
    center.hidden=guessButton.hidden=true;next.hidden=false;
    by("gameReticle").hidden=true;
    next.textContent=index+1===deck.length?"Sjá niðurstöður":"Næsta umferð";
    fitResults([s],true);
    next.focus({preventScroll:true});
  }
  function selectResult(i){
    const items=i===null?history:[history[i]];
    for(const [idx,b] of [...summaryList.querySelectorAll("button")].entries())b.setAttribute("aria-pressed",String(idx===i));
    overlays.clearLayers();for(const s of items)paintRound(s,i!==null);
    fitResults(items,i!==null);
  }
  by("gameShowAll").addEventListener("click",()=>{if(phase==="done")selectResult(null);});
  function finish(){
    phase="done";
    const final=total/history.length, record=final>best;
    if(record){best=final;saveBest();}
    bottom.dataset.phase="summary";
    bottom.dataset.tone=tone(final);
    progress.textContent=categoryNames[type]+" · LEIK LOKIÐ";
    score.textContent="Met "+pct(best);
    prompt.textContent=pct(final)+" · "+(final>=97?"Næstum ótrúlegt!":final>=80?"Frábær umferð!":final>=60?"Vel spilað!":final>=35?"Á réttri leið":"Næst gengur betur");
    const full=history.filter(s=>s.pts===100).length;
    feedback.textContent=(record?"Nýtt met! ":"")+(full?full+" af "+history.length+" beint í mark. ":"")+"Veldu umferð til að sjá giskið og rétta staðinn.";
    summaryList.replaceChildren();
    for(const [i,s] of history.entries()){
      const li=document.createElement("li"), button=document.createElement("button");
      const copy=document.createElement("span"), name=document.createElement("strong"), detail=document.createElement("small");
      const value=document.createElement("b");
      button.type="button";button.setAttribute("aria-pressed","false");
      name.textContent=(i+1)+". "+s.entry.name;
      detail.textContent=accuracy(s,false);
      value.textContent=pct(s.pts);
      copy.append(name,detail);button.append(copy,value);li.append(button);summaryList.append(li);
      button.addEventListener("click",()=>selectResult(i));
    }
    summary.hidden=false;next.hidden=true;again.hidden=back.hidden=false;
    selectResult(null);
    prompt.focus({preventScroll:true});
  }
  function stop(){
    if(phase==="off"&&screen.hidden)return;
    phase="off";
    if(map){map.remove();map=null;}
    screen.hidden=true;shell.inert=false;launch.focus({preventScroll:true});
  }
  form.addEventListener("submit",async e=>{
    e.preventDefault();
    if(!setup.open)return;
    const start=by("gameStart"), status=by("gameSetupStatus");
    start.disabled=true;status.textContent="Hleð leik…";status.hidden=false;
    try{
      await ready();if(!setup.open)return;
      type=category();difficulty=level.value;
      setup.close();shell.inert=true;screen.hidden=false;
      map=L.map("gameMap",{zoomControl:false,attributionControl:true,zoomSnap:0.25,maxZoom:12,minZoom:4,maxBounds:[[61,-30],[69,-9]],maxBoundsViscosity:.8,keyboard:true});
      map.attributionControl.setPrefix(false);
      L.control.zoom({position:"topright",zoomInTitle:"Auka aðdrátt",zoomOutTitle:"Minnka aðdrátt"}).addTo(map);
      let failure;
      L.tileLayer("https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",{
        maxZoom:12,attribution:"© Esri, Maxar, Earthstar Geographics"
      }).on("tileerror",()=>{if(!failure&&phase==="guess"){failure=true;feedback.textContent="Sumir kortafletir náðu ekki að hlaðast. Prófaðu að færa kortið.";}}).addTo(map);
      overlays=L.layerGroup().addTo(map);
      map.on("click",e=>pick(e.latlng.lat,e.latlng.lng));
      map.invalidateSize(false);play();
    }catch{
      if(!screen.hidden)stop();
      if(!setup.open)setup.showModal();
      status.textContent="Leikurinn náði ekki að hlaðast. Prófaðu aftur.";
    }finally{start.disabled=false;}
  });
  center.addEventListener("click",()=>{const c=map.getCenter();pick(c.lat,c.lng);});
  guessButton.addEventListener("click",showResult);
  next.addEventListener("click",()=>{if(phase!=="reveal")return;if(++index===deck.length)finish();else{setRound();zoomAll();prompt.focus({preventScroll:true});}});
  again.addEventListener("click",()=>{stop();setup.showModal();});
  back.addEventListener("click",stop);
  by("gameExit").addEventListener("click",stop);
  document.addEventListener("keydown",e=>{if(e.key==="Escape"&&!screen.hidden){e.preventDefault();stop();}});
})();

