const $=id=>document.getElementById(id);
const error=$("notice");
try{
 const {DAY,MIN_DATE,MAX_DATE,iso,dateMs,planets,ids,ephemeris,moonEphemeris,moonInfo}=await import("./model-v2.mjs");
 const cv=$("space"), ctx=cv.getContext("2d");
 const start=$("start"),days=$("days"),timeline=$("timeline");
 const todayMs=()=>Math.max(dateMs(MIN_DATE),Math.min(dateMs(MAX_DATE),Date.now()-Date.now()%DAY));
 let anchor=todayMs(), index=0, count=30, ep, moon;
 let resizeFrame=0;
 const bodies=ids.map(id=>{
   const label=document.createElement("label"), check=document.createElement("input"), swatch=document.createElement("span");
   check.type="checkbox";check.value=id;check.checked=["earth","mars"].includes(id);
   swatch.className="swatch";swatch.style.setProperty("--planet",planets[id].color);swatch.setAttribute("aria-hidden","true");
   label.append(check,swatch,document.createTextNode(planets[id].label));$("planet-list").append(label);
   check.addEventListener("change",render);return check;
 });
 const dates=["janúar","febrúar","mars","apríl","maí","júní","júlí","ágúst","september","október","nóvember","desember"];
 const dateLabel=ms=>{const d=new Date(ms);return d.getUTCDate()+". "+dates[d.getUTCMonth()]+" "+d.getUTCFullYear();};
 const kmFmt=n=>String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g,"\u202f");
 const num=n=>(Math.abs(n)<.00005?0:n).toFixed(4).replace(".",",");
 const project=(v,c,f)=>[c[0]+v.x*f,c[1]-v.y*f];
 function ring(p,r,fill,stroke){
    ctx.beginPath();ctx.arc(p[0],p[1],r,0,Math.PI*2);if(fill){ctx.fillStyle=fill;ctx.fill();}
    if(stroke){ctx.strokeStyle=stroke;ctx.stroke();}
 }
 function line(points,color,opacity=1){
   if(points.length<2)return;
   ctx.beginPath();ctx.moveTo(...points[0]);for(const p of points.slice(1))ctx.lineTo(...p);
   ctx.strokeStyle=color;ctx.globalAlpha=opacity;ctx.stroke();ctx.globalAlpha=1;
 }
 function label(text,p,w,h){
   ctx.font="650 12px system-ui, sans-serif";
   const width=ctx.measureText(text).width,x=Math.max(6,Math.min(w-width-6,p[0]+11)),y=Math.max(14,Math.min(h-5,p[1]-9));
   ctx.strokeStyle="#0a1221";ctx.lineWidth=3;ctx.strokeText(text,x,y);
   ctx.fillStyle="#ecf4ff";ctx.fillText(text,x,y);ctx.lineWidth=1;
 }
 function phaseShape({lit,elong}){
    const r=28,rx=Math.max(.001,r*Math.abs(lit*2-1));
    const l=$("moon-light");
    l.setAttribute("transform",elong>180?"translate(64 0) scale(-1 1)":"");
    l.setAttribute("d",lit<.001?"":"M32 4 A28 28 0 0 1 32 60 A"+rx+" 28 0 0 "+(lit<.5?0:1)+" 32 4 Z");
 }
 function plot(selection,earth,geoMoon){
   if(!ctx)return;
   const w=cv.clientWidth,h=cv.clientHeight;
   if(w<1||h<1)return;
   const dpr=Math.min(2,devicePixelRatio||1),ww=Math.round(w*dpr),hh=Math.round(h*dpr);
   if(cv.width!==ww||cv.height!==hh){cv.width=ww;cv.height=hh;}
   ctx.setTransform(dpr,0,0,dpr,0,0);
   ctx.clearRect(0,0,w,h);
   for(let i=1;i<=78;i++){
     const x=((i*2089)%1009)/1009*w,y=((i*i*2047)%1021)/1021*h;
     ctx.fillStyle=i%9===0?"#b9d8f077":"#88acc42e";ctx.fillRect(x,y,i%9===0?1.4:1,1);
   }
   const c=[w/2,h/2],showEarth=selection.includes("earth"),showMoon=$("show-moon").checked,trueMoon=$("true-moon").checked;
   const available=new Set(selection);
   if(showMoon||trueMoon)available.add("earth");
   let radius=.45;
   for(const id of available)for(const p of ep.series[id])radius=Math.max(radius,Math.hypot(p.x,p.y));
   const f=(Math.min(w,h)*.373)/radius;
   if($("trails").checked)for(const id of selection){
     line(ep.series[id].map(p=>project(p,c,f)),planets[id].color,.48);
   }
   const glow=ctx.createRadialGradient(c[0],c[1],0,c[0],c[1],37);glow.addColorStop(0,"#ffbd596b");glow.addColorStop(1,"#ffbd5900");
   ring(c,37,glow);ring(c,8,"#ffca6c");label("Sól",c,w,h);
   for(const id of selection){
     const p=project(ep.series[id][index],c,f), info=planets[id];
     ring(p,info.radius,info.color);
     if(id==="saturn"){
       ctx.beginPath();ctx.ellipse(p[0],p[1],11,3,-.4,0,Math.PI*2);ctx.strokeStyle=info.color;ctx.stroke();
     }
     label(info.label,p,w,h);
   }
   if(showMoon||trueMoon){
     const e=project(earth,c,f);
     const truePos=project({x:earth.x+geoMoon.x,y:earth.y+geoMoon.y},c,f);
     if(trueMoon)ring(truePos,2.6,"#fff","#47506a");
     if(showMoon){
       const factor=10000,ml=[e[0]+geoMoon.x*factor,e[1]-geoMoon.y*factor];
       line([e,ml],"#a9bfd1",.7);
       if(!showEarth)ring(e,3,"#70d9ff");
       ring(ml,4,"#fff1ce","#697a98");label("Tungl ×",ml,w,h);
     }
   }
 }
 function render(){
   if(!ep||!moon)return;
   timeline.value=String(index);
   const time=$("active-date"),ms=anchor+DAY*index;
   time.dateTime=iso(ms);time.textContent=dateLabel(ms);
   timeline.setAttribute("aria-valuetext",dateLabel(ms));
   $("prev").disabled=ms<=dateMs(MIN_DATE);$("next").disabled=ms>=dateMs(MAX_DATE);
   const selected=bodies.filter(x=>x.checked).map(x=>x.value);
   const earth=ep.series.earth[index],geoMoon=moon.series.moon[index], info=moonInfo(earth,geoMoon);
   $("moon-phase").textContent=info.name;
   $("moon-percent").textContent=(info.lit*100).toFixed(1).replace(".",",")+" % lýst";
   $("moon-distance").textContent=kmFmt(info.km)+" km frá jörðu";
   phaseShape(info);plot(selected,earth,geoMoon);
   const rows=$("position-rows");rows.replaceChildren();
   for(const id of selected){
     const p=ep.series[id][index],row=document.createElement("tr");
     const name=document.createElement("th");name.scope="row";name.textContent=planets[id].label;row.append(name);
     for(const v of [p.x,p.y,Math.hypot(p.x,p.y,p.z)]){const cell=document.createElement("td");cell.textContent=num(v);row.append(cell);}
     rows.append(row);
   }
   if(!selected.length){const tr=document.createElement("tr"),td=document.createElement("td");td.colSpan=4;td.textContent="Engin reikistjarna valin.";tr.append(td);rows.append(tr);}
 }
 function rebuild(ms,selectedDate=ms){
   anchor=Math.max(dateMs(MIN_DATE),Math.min(dateMs(MAX_DATE),ms));
   count=Math.min(+days.value,Math.round((dateMs(MAX_DATE)-anchor)/DAY)+1);
   index=Math.max(0,Math.min(count-1,Math.round((selectedDate-anchor)/DAY)));
   start.value=iso(anchor);timeline.max=String(count-1);timeline.disabled=count<=1;
   ep=ephemeris(anchor,count);moon=moonEphemeris(anchor,count);
   const shortened=count<+days.value;
   error.hidden=!shortened;error.classList.remove("error");
   if(shortened)error.textContent="Tímabilið var stytt við síðasta dag líkansins.";
   start.removeAttribute("aria-invalid");
   render();
 }
 function shift(delta){
   const next=anchor+(index+delta)*DAY;
   if(next<dateMs(MIN_DATE)||next>dateMs(MAX_DATE))return;
   if(index+delta<0)rebuild(next);else if(index+delta>=count)rebuild(next);else {index+=delta;render();}
 }
 for(const id of ["start","days","today","planets","overlays"] )$(id).disabled=false;
 start.addEventListener("change",()=>{
   const next=dateMs(start.value);
   if(next===null){start.setAttribute("aria-invalid","true");error.textContent="Veldu gilda dagsetningu frá 1900 til 2099.";error.classList.add("error");error.hidden=false;return;}
   rebuild(next);
 });
 days.addEventListener("change",()=>{rebuild(anchor,anchor+DAY*index);});
 timeline.addEventListener("input",()=>{index=+timeline.value;render();});
 $("prev").addEventListener("click",()=>shift(-1));$("next").addEventListener("click",()=>shift(1));
 $("today").addEventListener("click",()=>rebuild(todayMs()));
 for(const id of ["trails","show-moon","true-moon"])$(id).addEventListener("change",render);
 rebuild(anchor);
 if(typeof ResizeObserver!=="undefined")new ResizeObserver(()=>{
    cancelAnimationFrame(resizeFrame);resizeFrame=requestAnimationFrame(()=>{if(ep)plot(bodies.filter(x=>x.checked).map(x=>x.value),ep.series.earth[index],moon.series.moon[index]);});
 }).observe(cv);
 else window.addEventListener("resize",render);
}catch(e){
 error.hidden=false;error.classList.add("error");error.textContent="Sólkerfið náði ekki að hlaðast. Prófaðu að endurhlaða síðuna.";
 console.error(e);
}
