(() => {
  "use strict";
  const {date:D, holidays:H} = window.dagatal;
  const $ = id => document.getElementById(id);
  const months = ["janúar","febrúar","mars","apríl","maí","júní","júlí","ágúst","september","október","nóvember","desember"];
  const weekdays = ["mán","þri","mið","fim","fös","lau","sun"];
  const dayNames = ["mánudagur","þriðjudagur","miðvikudagur","fimmtudagur","föstudagur","laugardagur","sunnudagur"];
  const weekday = d => dayNames[D.monIndex(d.getDay())];
  const longDate = d => weekday(d) + " " + d.getDate() + ". " + months[d.getMonth()] + " " + d.getFullYear();
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
  const at = (y,m,d=1) => new Date(y,m,d,12);
  const today = () => new Date();
  const iso = D.isoDate;
  const fromIso = s => { const [y,m,d]=s.split("-").map(Number); return at(y,m-1,d); };
  const isWeekend = d => D.monIndex(d.getDay()) >= 5;
  const half = d => d.getMonth() === 11 && [24,31].includes(d.getDate());
  const min = 1583, max = 9999;
  const now = today();
  const state = {y:now.getFullYear(),m:now.getMonth(),view:"month",special:true,moon:false,listHoliday:true,listSpecial:false};
  const dataCache = new Map();
  let infoData;
  let openDay;
  try {
    const prefs=JSON.parse(localStorage.getItem("is.calendar.v2")||"{}");
    state.special=prefs.special!==false;
    state.moon=prefs.moon===true;
  } catch {}
  function save() {
    try {localStorage.setItem("is.calendar.v2", JSON.stringify({special:state.special,moon:state.moon}));} catch {}
  }
  function el(tag, className, value) {
    const node=document.createElement(tag);
    if(className) node.className=className;
    if(value!==undefined) node.textContent=value;
    return node;
  }
  function button(cls, value) {
    const node=el("button",cls,value); node.type="button"; return node;
  }
  function data(y) {
    if(!dataCache.has(y)) {
      if(dataCache.size>=12) dataCache.delete(dataCache.keys().next().value);
      dataCache.set(y,{holiday:D.getIcelandHolidayMap(y),special:D.getIcelandSpecialDays(y),info:infoData?H.buildInfoMapForYear(y,infoData):new Map()});
    }
    const entry=dataCache.get(y);
    if(state.moon && !entry.moon) entry.moon=D.computeMoonMarkersForYear(y);
    return entry;
  }
  function marks(d) {
    const s=iso(d), entry=data(d.getFullYear());
    return {h:entry.holiday.get(s),s:entry.special.get(s),moon:entry.moon?.get(s),info:entry.info.get(s)};
  }
  function isoWeek(d) {
    const anchor=new Date(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate()));
    anchor.setUTCDate(anchor.getUTCDate()+3-D.monIndex(anchor.getUTCDay()));
    const year=anchor.getUTCFullYear();
    const first=Date.UTC(year,0,1);
    return {year,week:1+Math.floor((anchor.getTime()-first)/604800000)};
  }
  function dayCell(d,todayKey) {
    const {h,s,moon}=marks(d), key=iso(d), isHalf=h&&half(d);
    const b=button("day");
    b.dataset.day=key;
    b.classList.toggle("weekend",isWeekend(d));
    b.classList.toggle("outside",d.getMonth()!==state.m);
    b.classList.toggle("holiday",Boolean(h));
    const visible=[h,state.special?s:null].filter(Boolean);
    b.setAttribute("aria-label",[longDate(d),...visible,isHalf?"hálfur frídagur":null,state.moon&&moon?(moon==="full"?"fullt tungl":"nýtt tungl"):null].filter(Boolean).join(", "));
    if(key===todayKey) b.setAttribute("aria-current","date");
    b.append(el("span","number",String(d.getDate())));
    const dot=el("span","markers");
    dot.setAttribute("aria-hidden","true");
    if(h) dot.append(el("i","marker"+(isHalf?" half":"")));
    if(state.special&&s&&!h) dot.append(el("i","marker special"));
    if(state.moon&&moon) dot.append(el("i","marker moon",moon==="full"?"🌕":"🌑"));
    b.append(dot);
    if(visible.length) b.append(el("small","",visible[0]));
    return b;
  }
  function monthly(showWeeks) {
    const grid=el("div","grid"+(showWeeks?" weekly":""));
    if(showWeeks) grid.append(el("span","dow","Vika"));
    weekdays.forEach(w=>grid.append(el("span","dow",w)));
    const first=at(state.y,state.m), offset=D.monIndex(first.getDay());
    const count=Math.ceil((offset+D.daysInMonth(state.y,state.m))/7)*7;
    const current=iso(today());
    for(let i=0;i<count;i++) {
      const d=at(state.y,state.m,i-offset+1);
      if(showWeeks&&i%7===0) {
        const {week,year}=isoWeek(d), label=el("span","week-label",String(week));
        label.title="Vika "+week+", "+year;
        label.setAttribute("aria-label",label.title);
        grid.append(label);
      }
      grid.append(dayCell(d,current));
    }
    const legend=el("ul","legend");
    const items=[["","Frídagur"],[" half","Hálfur frídagur"]];
    if(state.special) items.push([" special","Merkisdagur"]);
    items.forEach(([cls,label])=>{
      const li=el("li"); const marker=el("i","marker"+cls);
      marker.setAttribute("aria-hidden","true"); li.append(marker,label); legend.append(li);
    });
    return [grid,legend];
  }
  function yearView() {
    const grid=el("div","year-grid"), current=iso(today()), map=data(state.y).holiday;
    months.forEach((name,m)=>{
      const b=button("mini",cap(name)); b.dataset.month=String(m);
      const dots=el("span","mini-grid"); dots.setAttribute("aria-hidden","true");
      for(let i=0;i<D.monIndex(at(state.y,m).getDay());i++) dots.append(el("i","blank"));
      for(let day=1;day<=D.daysInMonth(state.y,m);day++) {
        const key=iso(at(state.y,m,day));
        dots.append(el("i",[(map.has(key)?"mark":""),(key===current?"current":"")].join(" ").trim()));
      }
      b.append(dots); grid.append(b);
    });
    return [grid];
  }
  function row(key,name,isHoliday) {
    const d=fromIso(key), li=el("li"), b=button("");
    b.dataset.day=key;
    b.dataset.holiday=String(isHoliday);
    const date=el("span","date-tile",String(d.getDate()));
    date.append(el("small","",months[d.getMonth()].slice(0,3)));
    const details=el("span");
    let label=cap(weekday(d));
    if(isHoliday) label+=" · "+(half(d)?"Hálfur frídagur · ":"")+(isWeekend(d)?"Helgi":"Virkur dagur");
    details.append(el("strong","",name),el("span","meta",label));
    b.append(date,details); li.append(b);return li;
  }
  function upcoming() {
    const n=today(), y=n.getFullYear(), key=iso(n), list=$("upcomingList");
    const values=[...data(y).holiday,...data(y+1).holiday].filter(([s])=>s>=key).sort(([a],[b])=>a.localeCompare(b)).slice(0,3);
    list.replaceChildren(...values.map(([s,name])=>row(s,name,true)));
  }
  function holidayView() {
    const entry=data(state.y), filters=el("div","filters"), list=el("ul","agenda");
    const empty=el("p","stats","Veldu hvaða daga þú vilt sjá.");
    function refresh() {
      const items=[];
      if(state.listHoliday) entry.holiday.forEach((n,k)=>items.push([k,n,true]));
      if(state.listSpecial) entry.special.forEach((n,k)=>{if(!state.listHoliday||entry.holiday.get(k)!==n) items.push([k,n,false]);});
      items.sort(([a],[b])=>a.localeCompare(b));
      list.replaceChildren(...items.map(item=>row(...item)));
      empty.hidden=items.length>0;
    }
    for(const [prop,title] of [["listHoliday","Frídagar"],["listSpecial","Merkisdagar"]]){
      const label=el("label"), input=el("input");
      input.type="checkbox";input.checked=state[prop];input.addEventListener("change",()=>{
        state[prop]=input.checked;
        refresh();
      });
      label.append(input,title);filters.append(label);
    }
    refresh();
    const stats=el("details","stats"), s=D.computeSwingHolidayStats(state.y);
    stats.append(el("summary","","Áreinkunn frídaga"),el("p","",s.score100+"/100 · "+s.verdict),
      el("p","","Af "+s.total+" völdum frídögum lenda "+s.weekdayCount+" á virkum dögum og "+s.weekendCount+" um helgi."));
    return [filters,list,empty,stats];
  }
  function render(announce=false) {
    const {view,y,m}=state, jumpWholeYear=view==="year"||view==="holidays";
    const title=view==="holidays"?"Frídagar "+y:view==="year"?"Árið "+y:cap(months[m])+" "+y;
    const entry=data(y);
    const onWeekday=[...entry.holiday.keys()].filter(key=>{const d=fromIso(key);return !isWeekend(d)&&!half(d);}).length;
    const note=view==="holidays"||view==="year"?onWeekday+" heilir frídagar á virkum dögum":view==="weeks"?"Vikunúmer skv. ISO 8601":"Veldu dag til að sjá nánar";
    $("viewTitle").textContent=title;$("viewNote").textContent=note;
    if(announce) $("announcement").textContent=title;
    const previous=$("previous"), next=$("next");
    previous.setAttribute("aria-label",jumpWholeYear?"Fyrra ár":"Fyrri mánuður");
    next.setAttribute("aria-label",jumpWholeYear?"Næsta ár":"Næsti mánuður");
    previous.disabled=y===min&&(jumpWholeYear||m===0);
    next.disabled=y===max&&(jumpWholeYear||m===11);
    document.querySelectorAll("[data-view]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.view===view)));
    $("content").replaceChildren(...(view==="holidays"?holidayView():view==="year"?yearView():monthly(view==="weeks")));
  }
  function change(delta) {
    if(["holidays","year"].includes(state.view)) state.y+=delta;
    else {
      const d=at(state.y,state.m+delta);state.y=d.getFullYear();state.m=d.getMonth();
    }
    render(true);
  }
  function setView(view) {state.view=view;render(true);}
  function showDay(d,keepOpen=false) {
    const {h,s,moon,info}=marks(d);
    const body=$("dayBody"), dialog=$("dayDialog");
    openDay=d;$("dayTitle").textContent=cap(longDate(d));
    body.replaceChildren();
    const {week,year}=isoWeek(d);
    body.append(el("p","",["Vika "+week+(year!==d.getFullYear()?", "+year:""),isWeekend(d)?"Helgi":"Virkur dagur",h?(half(d)?"Hálfur frídagur":"Frídagur"):null].filter(Boolean).join(" · ")));
    [...new Set([h,s].filter(Boolean))].forEach(name=>body.append(el("h3","",name)));
    if(info&&!h&&!s&&info.title) body.append(el("h3","",info.title));
    if(info?.summary) body.append(el("p","",info.summary));
    if(info?.body) {
      const detail=el("details","stats");detail.append(el("summary","","Lesa meira"));
      String(info.body).split(/\n\s*\n/).forEach(p=>detail.append(el("p","",p)));
      const links=el("ul");
      for(const item of Array.isArray(info.sources)?info.sources:[]) {
        try {
          const link=new URL(item.url);if(!["https:","http:"].includes(link.protocol)) continue;
          const li=el("li"), a=el("a","",item.label||link.hostname);
          a.href=link.href;a.target="_blank";a.rel="noopener noreferrer";li.append(a);links.append(li);
        } catch {}
      }
      if(links.childElementCount) detail.append(links);
      body.append(detail);
    }
    if(state.moon&&moon) body.append(el("p","",moon==="full"?"🌕 Fullt tungl (nálgun)":"🌑 Nýtt tungl (nálgun)"));
    if(!h&&!s&&!info&&!(state.moon&&moon)) body.append(el("p","","Enginn skráður frídagur eða merkisdagur."));
    if(!keepOpen) dialog.showModal();
  }
  $("dayDialog").addEventListener("close",()=>{openDay=null;});
  for(const id of ["content","upcomingList"]) $(id).addEventListener("click",e=>{
    const b=e.target.closest("button");
    if(b?.dataset.day) showDay(fromIso(b.dataset.day));
    else if(b?.dataset.month!==undefined) {
      state.m=Number(b.dataset.month);setView("month");$("jump").focus();
    }
  });
  for(const [id,d] of [["previous",-1],["next",1]]) $(id).addEventListener("click",()=>change(d));
  $("today").addEventListener("click",()=>{
    const n=today();state.y=n.getFullYear();state.m=n.getMonth();setView("month");upcoming();
  });
  $("allHolidays").addEventListener("click",()=>{
    const n=today();state.y=n.getFullYear();state.m=n.getMonth();setView("holidays");
    const toggle=document.querySelector('nav [data-view="holidays"]');
    toggle.focus({preventScroll:true});
    window.scrollTo(0,0);
  });
  document.querySelectorAll("[data-view]").forEach(b=>b.addEventListener("click",()=>{
    if($("settingsDialog").open) {$("settingsDialog").close();$("settings").focus();}
    setView(b.dataset.view);
  }));
  $("settings").addEventListener("click",()=>$("settingsDialog").showModal());
  for(const [id,prop] of [["showSpecial","special"],["showMoon","moon"]]){
    $(id).checked=state[prop];
    $(id).addEventListener("change",()=>{state[prop]=$(id).checked;save();render();});
  }
  months.forEach((name,m)=>{const o=el("option","",cap(name));o.value=String(m);$("jumpMonth").append(o);});
  $("jump").addEventListener("click",()=>{
    $("jumpMonth").value=String(state.m);$("jumpYear").value=String(state.y);$("jumpDialog").showModal();
  });
  $("jumpForm").addEventListener("submit",e=>{
    e.preventDefault();
    const y=Number($("jumpYear").value);
    if(!Number.isInteger(y)||y<min||y>max)return;
    state.y=y;state.m=Number($("jumpMonth").value);
    if(state.view==="holidays"||state.view==="year")state.view="month";
    $("jumpDialog").close();render(true);
  });
  render();upcoming();
  H.load().then(source=>{
    infoData=source;dataCache.clear();
    if(openDay&&$("dayDialog").open)showDay(openDay,true);
  });
})();
