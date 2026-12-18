"use strict";
(() => {
const $=id=>document.getElementById(id),input=$("number"),guess=$("guess"),stage=$("stage");
const pad=n=>String(n).padStart(4,"0");
const parse=v=>/^\d{1,4}$/.test(v.trim())?pad(v.trim()):null;
const repeated=s=>s[0]===s[1]&&s[1]===s[2]&&s[2]===s[3];
const count=n=>String(n).replace(/\B(?=(\d{3})+(?!\d))/g,"\u202f");
const stepN=n=>n===1?"1 skref":n+" skref";
function stepFor(s){
 const digits=s.split("").sort();
 const low=digits.join(""), high=digits.reverse().join("");
 return {high,low,out:pad(+high-+low)};
}
function trace(s){
 const list=[];let value=s;
 for(let i=0;i<7&&value!=="6174"&&value!=="0000";i++){
  const step=stepFor(value);list.push(step);value=step.out;
 }
 return {list,value};
}
let state=null,timer=null,token=0,stats=null;
function status(s){$("status").textContent=s;}
function equation(step){
 $("larger").textContent=step?.high??"····";
 $("smaller").textContent=step?.low??"····";
 $("difference").textContent=step?.out??"····";
}
function buttons(){
 const active=timer!==null;
 $("auto").textContent=active?"Gera hlé":"Spila sjálfkrafa";
 $("auto").setAttribute("aria-pressed",String(active));
 $("step").disabled=active||!!state?.done;
 $("all").disabled=!!state?.done;
 $("auto").disabled=!!state?.done;
 $("copy").disabled=!(state?.index>0);
 guess.disabled=state!==null;
}
function stop(){if(timer!==null)clearTimeout(timer);timer=null;buttons();}
function clear(message="Ýttu á „Næsta skref“ til að byrja."){
 stop();state=null;token++;input.removeAttribute("aria-invalid");stage.dataset.state="idle";
 $("steps").replaceChildren();$("blank").hidden=false;$("copy-status").textContent="";
 const n=parse(input.value);$("from-label").textContent=n?"Upphaf: "+n:"Upphaf: –";
 $("steps-label").textContent="0 skref";equation(null);status(message);buttons();
}
function init(){
 if(state)return !state.done;
 const n=parse(input.value);
 if(n===null){
  stage.dataset.state="error";input.setAttribute("aria-invalid","true");status("Sláðu inn einn til fjóra tölustafi.");input.focus();return false;
 }
 input.removeAttribute("aria-invalid");$("from-label").textContent="Upphaf: "+n;
 const solution=trace(n);
 state={start:n,solution,index:0,done:false,guess:guess.value};
 if(!solution.list.length){
  equation(stepFor(n));finish();return false;
 }
 stage.dataset.state="playing";buttons();return true;
}
function finish(){
 if(!state)return;
 state.done=true;const {value}=state.solution;const n=state.index;
 stage.dataset.state=value==="6174"?"hit":value==="0000"?"zero":"error";
 if(value==="6174"){
   const message=n?"6174 náðist í "+stepN(n)+".":"Þú byrjaðir á 6174. Það tekur því 0 skref að komast þangað.";
   const g=state.guess;
   status(message+(g===""?"":Number(g)===n?" Rétt giskað!":" Þú giskaðir á "+stepN(Number(g))+"."));
 }else if(value==="0000")status(n?"Allir stafirnir eru eins. Mismunurinn er 0000 og helst þar.":"0000 er líka fastapunktur, en leiðir ekki til 6174.");
 else status("Ekki tókst að finna niðurstöðu innan sjö skrefa.");
 stop();
}
function next(){
 if(!init())return;
 const step=state.solution.list[state.index];
 if(!step){finish();return;}
 state.index++;
 equation(step);
 const li=document.createElement("li"),n=document.createElement("span"),parts=document.createElement("span"),out=document.createElement("strong");
 n.className="step-number";n.textContent=String(state.index);n.setAttribute("aria-hidden","true");
 parts.className="steps-equation";out.textContent=step.out;
 parts.append(document.createTextNode(step.high+" − "+step.low+" = "),out);li.append(n,parts);
 li.toggleAttribute("data-hit",step.out==="6174");$("steps").append(li);$("blank").hidden=true;
 $("steps-label").textContent=stepN(state.index);
 if(state.index===state.solution.list.length)finish();
 else{status("Skref "+state.index+": "+step.high+" mínus "+step.low+" er "+step.out+".");buttons();}
}
function schedule(){
 timer=setTimeout(()=>{
  timer=null;next();
  if(state&&!state.done)schedule();
 },620);
 buttons();
}
function summarize(){
 if(stats)return stats;
 const bins=Array(8).fill(0), seven=[];let zero=0, other=0;
 for(let i=0;i<10000;i++){
  const s=pad(i), {list,value}=trace(s);
  if(value==="6174"){bins[list.length]++;if(list.length===7)seven.push(s);}
  else if(value==="0000")zero++;else other++;
 }
 return stats={bins,seven,zero,other};
}
function pick(arr){return arr[Math.floor(Math.random()*arr.length)];}
function random(){
 let s;do{s=pad(Math.floor(Math.random()*10000));}while(repeated(s)||s==="6174");
 input.value=s;guess.value="";clear("Ný slembitala. Giskaðu á fjölda skrefa eða byrjaðu strax.");guess.focus();
}
function drawStats(){
 const {bins,zero,other}=summarize();const reach=bins.reduce((a,b)=>a+b,0), max=Math.max(...bins);
 $("distribution-note").textContent=count(reach)+" af 10.000 tölum ná 6174 í allt að sjö skrefum. Hinar "+count(zero)+" enda í 0000."+(other?" Óflokkaðar: "+other+".":"");
 const bars=$("bars");bars.replaceChildren();
 for(const [steps,n] of bins.entries()){
  const li=document.createElement("li"),label=document.createElement("span"),bar=document.createElement("meter"),v=document.createElement("span");
  label.textContent=stepN(steps);bar.min=0;bar.max=max;bar.value=n;bar.setAttribute("aria-label",stepN(steps)+": "+count(n)+" upphafstölur");
  v.textContent=count(n);li.append(label,bar,v);bars.append(li);
 }
}
input.addEventListener("input",()=>clear());
$("play").addEventListener("submit",e=>{
 e.preventDefault();stop();if(!init())return;
 while(!state.done)next();
});
$("step").addEventListener("click",next);
$("auto").addEventListener("click",()=>{
 if(timer!==null){stop();return;}
 if(!init())return;
 next();if(!state.done)schedule();
});
$("reset").addEventListener("click",()=>{guess.value="";clear("Endurstillt. Þú getur prófað sömu tölu aftur.");input.focus();});
$("random").addEventListener("click",random);
$("challenge").addEventListener("click",()=>{
 input.value=pick(summarize().seven);guess.value="";clear("Þessi tekur sjö skref. Prófaðu að reikna fyrsta skrefið áður en þú smellir.");$("step").focus();
});
$("distribution").addEventListener("toggle",()=>{if($("distribution").open&&!$("bars").children.length)drawStats();});
$("copy").addEventListener("click",async()=>{
 if(!state?.index)return;
 const g=token;
 const value=state.solution.list.slice(0,state.index).map(s=>s.high+" − "+s.low+" = "+s.out).join("\n");
 try{await navigator.clipboard.writeText(value);if(token===g)$("copy-status").textContent="Skrefin afrituð.";}
 catch{if(token===g)$("copy-status").textContent="Ekki tókst að afrita sjálfkrafa. Þú getur valið textann og afritað hann.";}
});
function theme(){const light=document.documentElement.dataset.theme==="light";$("theme").textContent=light?"Dökkt þema":"Ljóst þema";$("theme-color").content=light?"#f6f1ff":"#171424";}
$("theme").addEventListener("click",()=>{const next=document.documentElement.dataset.theme==="light"?"dark":"light";document.documentElement.dataset.theme=next;try{window.prefs?.set("theme",next);}catch{}theme();});
addEventListener("storage",e=>{if(e.key==="is.pref.theme")theme();});
theme();clear();
})();
