"use strict";
(() => {
  const by = id => document.getElementById(id);
  const setup = by("gameSetup"), form = by("gameForm"), launch = by("mapPlay"), shell = by("mapShell"), screen = by("gameScreen");
  if (!setup || !form || !launch) return;
  const level = by("gameDifficulty"), progress = by("gameProgress"), prompt = by("gamePrompt"), score = by("gameScore"), feedback = by("gameFeedback");
  const guessButton = by("gameConfirm"), next = by("gameNext"), center = by("gameCenter"), again = by("gameAgain"), back = by("gameBack");
  const bounds = [[63.29,-24.65],[66.6,-13.40]];
  const rounds = 5, hints = {
    towns: {easy:"Stærri staðir, með að minnsta kosti 2.500 íbúa.",medium:"Staðir með að minnsta kosti 500 íbúa.",hard:"Blandað úrval. Að minnsta kosti þrjár spurningar um staði með færri en 500 íbúa."},
    glaciers: {easy:"Stærstu og þekktustu jöklarnir.",medium:"Stórir og minni jöklar.",hard:"Blandað úrval, líka litlir og óþekktari jöklar."}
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
      fetch("/kort/game-data-v1.json").then(r=>{if(!r.ok)throw new Error("data");return r.json();})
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
  const bestKey=()=> "is.kort.game.best."+type+"."+difficulty;
  function getBest(){try{return Math.max(0, Number(localStorage.getItem(bestKey()))||0);}catch{return 0;}}
  function saveBest(){try{localStorage.setItem(bestKey(),String(best));}catch{}}
  function zoomAll(){
    map.fitBounds(bounds,{paddingTopLeft:[10,88],paddingBottomRight:[10,105],animate:false});
  }
  function showScore(){score.textContent=total+" / "+(deck.length*100)+" stig";}
  function setRound(){
    phase="guess";guess=null;overlays.clearLayers();ghost=null;
    progress.textContent=(type==="towns" ? "BÆIR" : "JÖKLAR")+" · "+(index+1)+" AF "+deck.length;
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
    index=total=0;best=getBest();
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
  function showResult(){
    if(!guess||phase!=="guess")return;
    phase="reveal";
    const entry=deck[index], target=[entry.lat,entry.lng], km=distance(guess,target);
    const pts=points(km,type==="glaciers"?entry.grace:1);
    total+=pts;showScore();
    L.polyline([guess,target],{color:"#ffe086",weight:3,dashArray:"7 6",interactive:false}).addTo(overlays);
    L.circleMarker(target,{radius:9,fillColor:"#8df6c5",color:"#123430",weight:3,fillOpacity:1,interactive:false}).addTo(overlays);
    if(km>0.15)map.fitBounds([guess,target],{paddingTopLeft:[30,95],paddingBottomRight:[30,120],maxZoom:8,animate:false});
    const error=new Intl.NumberFormat("is-IS",{maximumFractionDigits:1}).format(km);
    feedback.textContent=pts+" stig · "+error+" km frá "+(type==="glaciers"?"viðmiðunarpunkti":"réttum stað")+".";
    if(type==="towns")feedback.textContent+=" "+entry.pop.toLocaleString("is-IS")+" íbúar ("+entry.popLabel+").";
    center.hidden=guessButton.hidden=true; next.hidden=false;
    by("gameReticle").hidden=true;
    next.textContent=index+1===deck.length?"Sjá niðurstöðu":"Næsta umferð";
    next.focus({preventScroll:true});
  }
  function finish(){
    phase="done";
    progress.textContent="LEIK LOKIÐ";
    prompt.textContent=total+" af "+deck.length*100+" stigum";
    const record=total>best;
    if(record){best=total;saveBest();}
    feedback.textContent=record?"Nýtt persónulegt met!":"Besta skor á þessu stigi: "+best+" stig.";
    next.hidden=true;again.hidden=back.hidden=false;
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
