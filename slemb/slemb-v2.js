"use strict";
(() => {
  const $=s=>document.querySelector(s);
  const WORD=4294967296;
  const buffer=new Uint32Array(1);
  const word=()=>crypto.getRandomValues(buffer)[0];
  function int(min,max){
    const n=max-min+1;
    if(!Number.isSafeInteger(min)||!Number.isSafeInteger(max)||!Number.isSafeInteger(n)||n<1||n>WORD)throw new RangeError("Ógilt talnabil");
    const cap=WORD-WORD%n;
    let v; do {v=word();} while(v>=cap);
    return min+v%n;
  }
  function shuffle(list){
    const result=Array.from(list);
    for(let i=result.length-1;i>0;i--){const j=int(0,i); [result[i],result[j]]=[result[j],result[i]];}
    return result;
  }
  function announce(el,text){
    el.textContent=text;
    el.classList.remove("pop");
    if(!reducedMotion()){void el.offsetWidth;el.classList.add("pop");}
  }
  function reducedMotion(){return window.matchMedia("(prefers-reduced-motion: reduce)").matches||readPref("reduceMotion",false)===true;}
  async function copy(text,el){
    try {await navigator.clipboard.writeText(String(text)); if(el)el.textContent="Afritað.";}
    catch{if(el)el.textContent="Ekki tókst að afrita. Þú getur valið niðurstöðuna og afritað hana.";}
  }
  function readPref(key,fallback){try{return window.prefs?.get(key,fallback)??fallback;}catch{return fallback;}}
  window.slemb={int,unit:()=>word()/WORD,shuffle,copy,announce,reducedMotion};
  const themes=$("#slembTheme");
  function theme(t,save=false){
    const light=t==="light";
    document.documentElement.dataset.theme=light?"light":"dark";
    themes.textContent=light?"Dökkt þema":"Ljóst þema";
    themes.setAttribute("aria-pressed",String(light));
    $("#metaThemeColor").content=light?"#f7f3ff":"#13101d";
    if(save)try{window.prefs?.set("theme",light?"light":"dark");}catch{}
  }
  theme(readPref("theme","dark"));
  themes.addEventListener("click",()=>theme(document.documentElement.dataset.theme==="light"?"dark":"light",true));
  window.addEventListener("storage",e=>{if(e.key==="is.pref.theme")theme(readPref("theme","dark"));});
  const panels=Array.from(document.querySelectorAll("[data-mode]"));
  const home=$("#slembHome"), back=$("#slembBack");
  let lastTool="", initialized=false;
  function navigate(){
    const key=location.hash.slice(1);
    const panel=panels.find(x=>x.dataset.mode===key);
    panels.forEach(x=>{x.hidden=x!==panel;});
    home.hidden=!!panel;
    back.hidden=!panel;
    document.title=panel?panel.querySelector("h2").textContent.trim()+" | Slembival":"Slembival | ís.is";
    if(panel){
      lastTool=key;
      if(initialized){const heading=panel.querySelector("h2");heading.tabIndex=-1;heading.focus({preventScroll:true});}
      window.scrollTo(0,0);
    }else if(initialized&&lastTool){
      const tool=Array.from(document.querySelectorAll("[data-tool]")).find(x=>x.dataset.tool===lastTool);
      tool?.focus();
    }
    initialized=true;
  }
  addEventListener("hashchange",navigate);
  navigate();
})();
