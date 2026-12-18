"use strict";
(() => {
 const $=id=>document.getElementById(id);
 const storageKey="is.timi.v3";
 const field=(id,label,min,max,value)=>({id,label,min,max,value});
 const box=(id,label,value)=>({id,label,value,check:true});
 const prep=field("prep","Undirbúningur (sek.)",0,60,10);
 const config={
   skeidklukka:{title:"Skeiðklukka",help:"Tíminn telur upp. Merktu millitíma án þess að stöðva.",fields:[box("hundredths","Sýna hundraðshluta",true),box("minuteBeep","Hljóðmerki á heilli mínútu",false)],presets:[]},
   nidurtalning:{title:"Niðurtalning",help:"Veldu lengd. Bættu við undirbúningi ef þú þarft tíma til að koma þér fyrir.",fields:[field("hours","Klukkustundir",0,23,0),field("mins","Mínútur",0,59,5),field("secs","Sekúndur",0,59,0),{...prep,value:0},box("hundredths","Sýna hundraðshluta",false)],presets:[["1 mín.",{hours:0,mins:1,secs:0}],["5 mín.",{hours:0,mins:5,secs:0}],["10 mín.",{hours:0,mins:10,secs:0}]]},
   amrap:{title:"AMRAP",help:"Gerðu eins margar umferðir og þú nærð. Ýttu á „+ Umferð“ til að halda talningu.",fields:[field("mins","Lengd (mín.)",0,240,12),field("secs","Auka sekúndur",0,59,0),prep,box("up","Telja upp í stað þess að telja niður",false)],presets:[["8 mín.",{mins:8,secs:0}],["12 mín.",{mins:12,secs:0}],["20 mín.",{mins:20,secs:0}]]},
   emom:{title:"EMOM",help:"Ný lota hefst með jöfnu millibili. Hvíldu það sem eftir er af lotunni.",fields:[field("rounds","Fjöldi lota",1,999,10),field("work","Lengd lotu (sek.)",1,600,60),prep],presets:[["10 × 1 mín.",{rounds:10,work:60}],["12 × 1 mín.",{rounds:12,work:60}],["E2MOM × 6",{rounds:6,work:120}]]},
   interval:{title:"Vinna / hvíld",help:"Tímamælirinn skiptir á milli vinnu og hvíldar. Síðasta lotan endar án hvíldar.",fields:[field("work","Vinna (sek.)",1,1200,20),field("rest","Hvíld (sek.)",0,1200,10),field("rounds","Fjöldi lota",1,120,8),prep],presets:[["Tabata: 20 / 10",{work:20,rest:10,rounds:8}],["40 / 20 × 6",{work:40,rest:20,rounds:6}],["60 / 30 × 5",{work:60,rest:30,rounds:5}]]}
 };
 const isMode=id=>Object.hasOwn(config,id);
 const read=()=>{try{return JSON.parse(localStorage.getItem(storageKey))||{};}catch{return {};}};
 const pref=(name,fallback)=>{try{return window.prefs?.get(name,fallback)??fallback;}catch{return fallback;}};
 const saved=read(), perMode=Object.assign(Object.create(null),saved.modes??{});
 let mode=isMode(location.hash.slice(1))?location.hash.slice(1):isMode(saved.mode)?saved.mode:"skeidklukka";
 let settings, engine, last=null, loop=0, counted=0, splits=[], audio, wake=null,wakePending=false,wakeEpoch=0;
 const stage=$("stage"), readout=$("readout"), whole=document.createTextNode("00:00");
 const fraction=document.createElement("small");readout.replaceChildren(whole,fraction);
 const controls=Array.from(document.querySelectorAll("[data-mode]"));
 const sound=$("sound"), volume=$("volume"), awake=$("awake"), feedback=$("feedback");
 const val=Number(saved.volume??pref("soundVolume",40));
 sound.checked=typeof saved.sound==="boolean"?saved.sound:pref("soundEnabled",true)!==false;
 volume.value=String(Number.isFinite(val)?Math.round(Math.max(0,Math.min(100,val))):40);
 awake.checked=saved.awake!==false;
 function persist(){try{localStorage.setItem(storageKey,JSON.stringify({modes:perMode,mode,sound:sound.checked,volume:+volume.value,awake:awake.checked}));}catch{}}
 function note(text,error=false){feedback.textContent=text;feedback.toggleAttribute("data-error",error);}
 const pad=n=>String(n).padStart(2,"0");
 function timestamp(ms,ceil=false){
  const s=Math.max(0,ceil?Math.ceil(ms/1000):Math.floor(ms/1000));
  const h=Math.floor(s/3600),m=Math.floor(s/60)%60;
  return (h?pad(h)+":":"")+pad(m)+":"+pad(s%60);
 }
 function registerFields(){
   const fields=$("fields");fields.replaceChildren();
   for(const f of config[mode].fields){
     const label=document.createElement("label"),input=document.createElement("input"),cached=perMode[mode]?.[f.id];
     label.className=f.check?"field check":"field";input.id="set-"+f.id;
     if(f.check){input.type="checkbox";input.checked=typeof cached==="boolean"?cached:f.value;label.append(input,document.createTextNode(f.label));}
     else{input.type="number";input.min=f.min;input.max=f.max;input.step="1";input.inputMode="numeric";input.required=true;input.value=Number.isInteger(cached)&&cached>=f.min&&cached<=f.max?cached:f.value;label.append(document.createTextNode(f.label),input);}
     fields.append(label);
   }
   const presets=$("presets");presets.replaceChildren();
   for(const [name,options] of config[mode].presets){
     const button=document.createElement("button");button.type="button";button.textContent=name;
     button.addEventListener("click",()=>{for(const [id,v] of Object.entries(options))$("set-"+id).value=v;rebuild(true);});
     presets.append(button);
   }
 }
 function values(){
   const out={};
   for(const f of config[mode].fields){
     const el=$("set-"+f.id);el.removeAttribute("aria-invalid");
     if(f.check){out[f.id]=el.checked;continue;}
     const v=el.valueAsNumber;
     if(!Number.isInteger(v)||v<f.min||v>f.max){
       el.setAttribute("aria-invalid","true");
       note(f.label+": veldu heiltölu frá "+f.min+" til "+f.max+".",true);
       return null;
     }
     out[f.id]=v;
   }
   if((mode==="nidurtalning"||mode==="amrap")&&!((out.hours||0)*3600+out.mins*60+out.secs)){
     $("set-secs").setAttribute("aria-invalid","true");note("Veldu að minnsta kosti eina sekúndu.",true);return null;
   }
   return out;
 }
 function make(s){
   if(mode==="skeidklukka")return new TimiEngine();
   const phases=[];
   const add=(secs,label,kind,round)=>{if(secs)phases.push({label,kind,round,duration:secs*1000});};
   add(s.prep,"Undirbúningur","prep",0);
   if(mode==="nidurtalning")add(s.hours*3600+s.mins*60+s.secs,"Niðurtalning","work",1);
   if(mode==="amrap")add(s.mins*60+s.secs,"AMRAP","work",1);
   if(mode==="emom"||mode==="interval")for(let i=1;i<=s.rounds;i++){
     add(s.work,mode==="emom"?"EMOM":"Vinna","work",i);
     if(mode==="interval"&&i<s.rounds)add(s.rest,"Hvíld","rest",i);
   }
   return new TimiEngine({phases});
 }
 function changeText(el,value){if(el.textContent!==value)el.textContent=value;}
 function describe(s){
   const workUp=s.state!=="done"&&mode==="amrap"&&settings?.up&&s.phase?.kind==="work";
   let ms=s.total===null?s.elapsed:workUp?s.phase.duration-s.remaining:s.remaining;
   if(s.state==="done"&&mode==="amrap"&&settings?.up)ms=s.phase.duration;
   const precise=settings?.hundredths&&s.phase?.kind!=="prep";
   const n=precise?(s.total!==null?Math.ceil(ms/10):Math.floor(ms/10)):0;
   const main=timestamp(precise?n*10:ms,!precise&&s.total!==null&&!workUp&&s.state!=="done");
   if(whole.nodeValue!==main)whole.nodeValue=main;
   changeText(fraction,precise?","+pad(n%100):"");
   const phase=s.state==="idle"?"Tilbúið":s.state==="paused"?"Pása · "+(s.phase?.label??"Skeiðklukka"):s.state==="done"?"Lokið":s.phase?.label??"Í gangi";
   changeText($("phase"),phase);
   stage.dataset.kind=s.state==="done"?"done":s.phase?.kind??"work";
   let r="";
   if(mode==="amrap")r=counted===1?"1 umferð":counted+" umferðir";
   if((mode==="emom"||mode==="interval")&&s.phase?.round)r="Lota "+s.phase.round+" af "+settings.rounds;
   changeText($("round-line"),r);
   const progress=$("progress");progress.hidden=s.total===null;
   if(s.total!==null)progress.value=(s.elapsed/s.total)*100;
 }
 function syncButtons(s){
   const active=s.state==="running"||s.state==="paused";
   changeText($("start"),s.state==="running"?"Pása":s.state==="paused"?"Halda áfram":s.state==="done"?"Byrja aftur":"Byrja");
   $("start").disabled=!engine;
   $("reset").disabled=!engine||s.state==="idle";
   $("split").hidden=mode!=="amrap"&&mode!=="skeidklukka";
   changeText($("split"),mode==="amrap"?"+ Umferð":"Millitími");
   $("split").disabled=s.state!=="running"||s.phase?.kind==="prep";
   $("config-fields").disabled=active;
   for(const el of controls)el.disabled=active&&el.dataset.mode!==mode;
 }
 function render(s,notify=false){
   describe(s);syncButtons(s);
   if(notify&&last?.state==="running"&&document.visibilityState==="visible"){
     if(s.state==="done")tone("done");
     else if(s.state==="running"&&s.phaseIndex!==last.phaseIndex)tone(s.phase?.kind==="rest"?"rest":"start");
     else if(s.state==="running"&&s.phase?.kind==="prep"){
       const sec=Math.ceil(s.remaining/1000);if(sec>=1&&sec<=3&&sec!==Math.ceil(last.remaining/1000))tone("prep");
     }else if(s.state==="running"&&mode==="skeidklukka"&&settings.minuteBeep&&Math.floor(s.elapsed/60000)>Math.floor(last.elapsed/60000))tone("prep");
   }
   last=s;
   if(s.state==="done")dropWake();
 }
 function pump(notify=true){
   clearTimeout(loop);if(!engine)return;
   const s=engine.snapshot();render(s,notify);
   if(s.state==="running"&&!document.hidden)loop=setTimeout(pump,settings?.hundredths?32:90);
 }
 function resetCounts(){counted=0;splits=[];$("splits").replaceChildren();$("history").hidden=true;$("history-note").textContent="";}
 function rebuild(remember=false){
   clearTimeout(loop);note(""); const v=values();
   if(!v){engine=null;last=null;render({state:"idle",phase:null,elapsed:0,total:null},false);return;}
   settings=v;engine=make(v);last=null;
   if(remember){perMode[mode]=v;persist();}
   render(engine.snapshot());
 }
 function pick(id,write=true){
   if(!isMode(id)||((last?.state==="running"||last?.state==="paused")&&id!==mode))return false;
   if(write&&location.hash!=="#"+id)history.pushState(null,"","#"+id);
   mode=id;resetCounts();dropWake();note("");
   for(const el of controls)el.setAttribute("aria-pressed",String(el.dataset.mode===id));
   changeText($("stage-title"),config[id].title);changeText($("mode-help"),config[id].help);
   document.title=config[id].title+" | Tími á ís.is";
   registerFields();rebuild();return true;
 }
 function activateAudio(){
   if(!sound.checked)return;
   try{const C=window.AudioContext||window.webkitAudioContext;if(C){audio??=new C();if(audio.state!=="running")audio.resume().catch(()=>{});}}catch{}
 }
 function tone(type){
   if(!sound.checked||!audio||audio.state!=="running"||+volume.value===0)return;
   try{
     const values=type==="done"?[660,880,1100]:type==="rest"?[440]:type==="start"?[880]:[620];
     for(const [i,hz] of values.entries()){
       const osc=audio.createOscillator(), gain=audio.createGain(), start=audio.currentTime+i*.13;
       osc.frequency.value=hz;osc.connect(gain);gain.connect(audio.destination);
       gain.gain.setValueAtTime(.0001,start);
       gain.gain.exponentialRampToValueAtTime(Math.max(.0002,+volume.value/100*.19),start+.02);
       gain.gain.exponentialRampToValueAtTime(.0001,start+.11);osc.start(start);osc.stop(start+.12);
     }
   }catch{}
 }
 async function takeWake(){
   if(!awake.checked||!navigator.wakeLock||wake||wakePending||document.hidden||engine?.snapshot().state!=="running")return;
   const epoch=wakeEpoch;wakePending=true;
   try{
     const lock=await navigator.wakeLock.request("screen");
     if(epoch!==wakeEpoch||!awake.checked||engine?.snapshot().state!=="running"||document.hidden){await lock.release();return;}
     wake=lock;lock.addEventListener("release",()=>{if(wake===lock)wake=null;});
   }catch{}finally{wakePending=false;if(epoch!==wakeEpoch&&engine?.snapshot().state==="running")takeWake();}
 }
 function dropWake(){wakeEpoch++;const lock=wake;wake=null;if(lock)lock.release().catch(()=>{});}
 controls.forEach(el=>el.addEventListener("click",()=>{if(el.dataset.mode!==mode){pick(el.dataset.mode);persist();}}));
 window.addEventListener("hashchange",()=>{
   const next=location.hash.slice(1);
   if(!isMode(next)||next===mode)return;
   if(!pick(next,false))history.replaceState(null,"","#"+mode);
 });
 $("config").addEventListener("submit",e=>e.preventDefault());
 $("config-fields").addEventListener("input",()=>rebuild(true));
 $("start").addEventListener("click",()=>{
   if(!engine)return;
   const current=engine.snapshot();
   if(current.state==="running"){engine.pause();dropWake();pump(false);return;}
   activateAudio();
   if(current.state==="done"){engine.reset();resetCounts();}
   if(current.state==="idle")resetCounts();
   engine.start();pump(false);takeWake();persist();
 });
 $("reset").addEventListener("click",()=>{if(!engine)return;resetCounts();engine.reset();dropWake();pump(false);$("start").focus();});
 $("split").addEventListener("click",()=>{
   const s=engine?.snapshot();if(s?.state!=="running"||s.phase?.kind==="prep")return;
   if(mode==="amrap"){counted++;render(s);return;}
   if(splits.length>=500)return;
   const prev=splits.at(-1)??0;splits.push(s.elapsed);
   const row=document.createElement("tr");
   for(const t of [String(splits.length),timestamp(s.elapsed-prev)+","+pad(Math.floor((s.elapsed-prev)/10)%100),timestamp(s.elapsed)+","+pad(Math.floor(s.elapsed/10)%100)]){
     const cell=document.createElement("td");cell.textContent=t;row.append(cell);
   }
   $("splits").prepend(row);$("history").hidden=false;
   $("history-note").textContent=splits.length>=500?"Hámarki 500 millitíma náð.":"";
 });
 $("copy-history").addEventListener("click",async()=>{
   if(!splits.length)return;
   const rows=[...$("splits").rows].reverse().map(r=>[...r.cells].map(c=>c.textContent).join("\t"));
   try{await navigator.clipboard.writeText(["Nr.\tFrá síðasta\tSamtals",...rows].join("\n"));$("history-note").textContent="Millitímar afritaðir.";}
   catch{$("history-note").textContent="Ekki tókst að afrita sjálfkrafa. Þú getur valið og afritað töfluna.";}
 });
 for(const e of [sound,volume,awake])e.addEventListener("input",()=>{persist();if(e===sound)activateAudio();if(e===awake){if(awake.checked)takeWake();else dropWake();}});
 document.addEventListener("visibilitychange",()=>{if(document.hidden){clearTimeout(loop);dropWake();}else {pump(true);takeWake();}});
 const other=[document.querySelector(".topbar"),document.querySelector(".intro"),$("modes"),document.querySelector(".setup"),$("history"),document.querySelector("footer")];
 function focusMode(on){
   document.body.classList.toggle("focus-time",on);
   $("focus-mode").setAttribute("aria-pressed",String(on));
   changeText($("focus-mode"),on?"Loka stórum skjá":"Stór skjár");
   for(const el of other)el.inert=on;
   $("focus-mode").focus();
 }
 $("focus-mode").addEventListener("click",()=>focusMode(!document.body.classList.contains("focus-time")));
 document.addEventListener("keydown",e=>{if(e.key==="Escape"&&document.body.classList.contains("focus-time"))focusMode(false);});
 function theme(){const light=document.documentElement.dataset.theme==="light";changeText($("theme"),light?"Dökkt þema":"Ljóst þema");$("themeColor").content=light?"#eef3f7":"#101922";}
 $("theme").addEventListener("click",()=>{const t=document.documentElement.dataset.theme==="light"?"dark":"light";document.documentElement.dataset.theme=t;try{window.prefs?.set("theme",t);}catch{}theme();});
 addEventListener("storage",e=>{if(e.key==="is.pref.theme")theme();});
 theme();pick(mode,false);
})();
