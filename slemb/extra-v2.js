"use strict";
(() => {
  const $=id=>document.getElementById(id);
  const {int,copy,announce}=window.slemb;
  const dates=new Intl.DateTimeFormat("is-IS",{dateStyle:"full",timeZone:"UTC"});
  const dayMS=86400000;
  function today(){const d=new Date();return Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),d.getUTCDate());}
  $("date-from").value=new Date(today()).toISOString().slice(0,10);
  $("date-to").value=new Date(today()+6*dayMS).toISOString().slice(0,10);
  const clock=$("time-on"), start=$("time-from"), end=$("time-to");
  const timeResult=$("time-result"), timeCopy=$("time-copy");
  const mins=s=>{const m=s.match(/^([01]\d|2[0-3]):([0-5]\d)$/);return m?+m[1]*60+ +m[2]:NaN;};
  function timeControls(){start.disabled=end.disabled=$("time-window").hidden=!clock.checked;}
  clock.addEventListener("change",timeControls);
  timeControls();
  let timeText="";
  $("time-form").addEventListener("input",()=>{
    timeText="";timeCopy.disabled=true;$("time-status").textContent=""; timeResult.textContent="Dragðu aftur með nýju stillingunum.";
  });
  $("time-form").addEventListener("submit",e=>{
    e.preventDefault();timeText="";timeCopy.disabled=true;$("time-status").textContent="";
    const a=$("date-from").valueAsNumber,b=$("date-to").valueAsNumber;
    if(!Number.isFinite(a)||!Number.isFinite(b)||a>b){announce(timeResult,"Lokadagurinn má ekki vera fyrir upphafsdaginn.");return;}
    let suffix="";
    if(clock.checked){
      const c=mins(start.value),d=mins(end.value);
      if(!Number.isFinite(c)||!Number.isFinite(d)||c>d){announce(timeResult,"Veldu gilt tímabil innan dags, t.d. 09:00 til 17:00.");return;}
      const m=int(c,d), f=n=>String(n).padStart(2,"0");
      suffix=" kl. "+f(Math.floor(m/60))+":"+f(m%60);
    }
    timeText=dates.format(new Date(a+dayMS*int(0,Math.round((b-a)/dayMS))))+suffix;
    announce(timeResult,timeText);timeCopy.disabled=false;
  });
  timeCopy.addEventListener("click",()=>{if(timeText)copy(timeText,$("time-status"));});

  $("coin-toss").addEventListener("click",()=>announce($("coin-result"),int(0,1)?"Þorskur 🐟":"Skjaldarmerki"));
  let colors=[];
  function hex(h,s,l){
    const a=s*Math.min(l,1-l);
    const f=n=>{const k=(n+h/30)%12;const v=l-a*Math.max(-1,Math.min(k-3,9-k,1));return Math.round(255*v).toString(16).padStart(2,"0");};
    return ("#"+f(0)+f(8)+f(4)).toUpperCase();
  }
  function palette(){
    const hue=int(0,359),offsets=[0,18,37,180,205];
    colors=offsets.map((d,i)=>hex((hue+d)%360,.63,[.22,.39,.57,.72,.88][i]));
    const list=$("palette-swatches");list.replaceChildren();
    for(const value of colors){
      const li=document.createElement("li"), b=document.createElement("button"), swatch=document.createElement("span"), label=document.createElement("span");
      b.type="button";b.setAttribute("aria-label","Afrita "+value);swatch.className="swatch";swatch.style.backgroundColor=value;swatch.setAttribute("aria-hidden","true");label.textContent=value;
      b.append(swatch,label);li.append(b);list.append(li);b.addEventListener("click",()=>copy(value,$("palette-status")));
    }
    $("palette-copy").disabled=false;$("palette-status").textContent="Ýttu á lit til að afrita hann.";
  }
  $("palette-new").addEventListener("click",palette);
  $("palette-copy").addEventListener("click",()=>copy(colors.join(", "),$("palette-status")));
  palette();
})();
