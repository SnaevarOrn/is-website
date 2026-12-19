const q = id => document.getElementById(id);
const asNum = new Intl.NumberFormat('is-IS',{maximumFractionDigits:1});
const asDate = new Intl.DateTimeFormat('is-IS',{timeZone:'UTC',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
const asTime = new Intl.DateTimeFormat('is-IS',{timeZone:'UTC',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
const buoys = q('buoys'), refresh = q('refresh'), status = q('status'), hStatus=q('historyStatus');
const chart = q('chart'), series = q('series'), readings=q('readings');
const ns = 'http://www.w3.org/2000/svg';
const originalId = new URL(location.href).searchParams.get('id');
let stations=[], historyController, historyData=null, listAt=null, snapshot=null;
const dateText = x => asDate.format(new Date(x));
const unit = (v,u) => Number.isFinite(v) ? asNum.format(v)+' '+u : '—';
const setStatus = (el,text,warn=false) => {el.textContent=text;el.classList.toggle('warn',warn);};
const add = (svg,type,attrs,txt='') => {
  const item=document.createElementNS(ns,type);
  for (const [key,value] of Object.entries(attrs)) item.setAttribute(key,value);
  if(txt) item.textContent=txt;
  svg.append(item);
};
function showChart(data){
  const {points,start,end}=data;
  chart.removeAttribute("hidden");
  const W=Math.max(212,chart.clientWidth), H=210, x0=36, x1=W-12, y0=14,y1=177;
  chart.setAttribute('viewBox','0 0 '+W+' '+H);
  chart.replaceChildren();
  const top=Math.max(1,Math.ceil(Math.max(...points.map(p=>p.height))*2)/2);
  const t0=Date.parse(start),t1=Date.parse(end);
  const xx=t=> x0+(t-t0)/(t1-t0)*(x1-x0);
  const yy=v=>y1-v/top*(y1-y0);
  for(let i=0;i<=4;i++){
    const val=i*top/4;
    add(chart,'line',{x1:x0,x2:x1,y1:yy(val),y2:yy(val),class:'rule'});
    add(chart,'text',{x:x0-6,y:yy(val)+4,'text-anchor':'end',class:'axis'},asNum.format(val));
  }
  for(let i=0;i<=4;i++){
    const time=t0+i*(t1-t0)/4;
    add(chart,'text',{x:xx(time),y:H-10,'text-anchor':i===0?'start':i===4?'end':'middle',class:'axis'},asTime.format(time));
  }
  let path='', prev=null;
  const values=[];
  for(const point of points){
    const ms=Date.parse(point.date);
    const x=xx(ms),y=yy(point.height);
    const gap=prev===null || ms-prev.t>61*60000;
    path+=(gap?'M':'L')+x.toFixed(2)+' '+y.toFixed(2)+' ';
    values.push({x,y,gap});
    prev={t:ms};
  }
  add(chart,'path',{d:path,class:'chart-line'});
  values.forEach(({x,y,gap},i)=>{
    if((gap&&(i===values.length-1||values[i+1]?.gap))||i===values.length-1)
      add(chart,'circle',{cx:x,cy:y,r:3,fill:'var(--aqua)'});
  });
}
async function getData(path,signal=AbortSignal.timeout(10000)){
  const res=await fetch(path,{signal,headers:{Accept:'application/json'}});
  if(!res.ok) throw new Error('Sjólag unavailable');
  return res.json();
}
async function savedData(signal=AbortSignal.timeout(5000)){
  if(snapshot)return snapshot;
  const data=await getData('/kort/sjor/snapshot-v1.json',signal);
  if(!data.snapshot||!data.buoys?.length)throw Error('no snapshot');
  return snapshot=data;
}
let showingSnapshot=false;
async function showStation(){
  const s=stations.find(x=>String(x.id)===buoys.value);
  if(!s)return;
  const link=new URL(location.href);link.searchParams.set('id',s.id);
  history.replaceState(null,'',link);
  q('source').href='https://sjolag.is/dufl/'+s.slug+'/';
  q('measurement').hidden=false;
  q('height').textContent=unit(s.height,'m');
  q('temp').textContent=unit(s.temperature,'°C');
  q('measuredAt').textContent=s.date?dateText(s.date)+' UTC':'—';
  if (s.date) q('measuredAt').dateTime=s.date; else q('measuredAt').removeAttribute('datetime');
  let msg='Mælitímar eru á íslenskum tíma (UTC).';
  const stale=s.date && Date.now()-Date.parse(s.date)>2*3600000;
  if(stale) msg='Athugið: síðasta mæling er eldri en tvær klukkustundir.';
  if(s.height===null||!s.date)msg='Nýjasta ölduhæð liggur ekki fyrir frá þessu dufli.';
  if(showingSnapshot)msg='Vistað afrit frá '+dateText(listAt)+' UTC. Þetta eru ekki lifandi mælingar.';
  setStatus(status,msg,showingSnapshot||stale||s.height===null||!s.date);
  chart.setAttribute("hidden","");series.hidden=true;
  historyData=null;
  if(historyController)historyController.abort();
  const controller=new AbortController();
  historyController=controller;
  setStatus(hStatus,'Sæki mælingar síðasta sólarhrings…');
  q('fetched').textContent=listAt?'Yfirlit sótt '+dateText(listAt)+' UTC.':'';
  try{
    let data, saved=false;
    try{
      if(showingSnapshot)throw Error('snapshot mode');
      data=await getData('/api/sjolag?id='+s.id,AbortSignal.any([controller.signal,AbortSignal.timeout(13500)]));
    }catch{
      if(controller.signal.aborted)return;
      const cached=await savedData(AbortSignal.any([controller.signal,AbortSignal.timeout(5000)]));
      data=cached.history?.[s.id];saved=true;
    }
    if (controller!==historyController||controller.signal.aborted)return;
    if(!Array.isArray(data.points))throw new Error('invalid records');
    q('fetched').textContent='Yfirlit sótt '+dateText(listAt)+' UTC; tímaraðir '+dateText(data.fetchedAt)+' UTC.';
    if(!data.points.length){setStatus(hStatus,saved?'Engin tímaröð í vistaða afritinu.':'Engar öldumælingar fundust síðasta sólarhring.',saved);return;}
    historyData=data;
    showChart(data);
    readings.replaceChildren();
    for(const point of data.points.slice().reverse()){
      const tr=readings.insertRow(),t=tr.insertCell(),v=tr.insertCell();
      t.textContent=dateText(point.date);v.textContent=unit(point.height,'m');
    }
    series.hidden=false;
    setStatus(hStatus,(saved?'Vistað afrit · ':'')+asNum.format(data.points.length)+' mælingar · '+dateText(data.start)+' til '+dateText(data.end)+' UTC',saved);
  }catch{
    if (!controller.signal.aborted && controller===historyController) setStatus(hStatus,'Ekki tókst að sækja mælingar síðasta sólarhrings. Prófaðu „Uppfæra“.',true);
  }
}
async function load(){
  const pick=buoys.value||originalId||'14100';
  refresh.disabled=true;
  buoys.disabled=true;
  setStatus(status,'Sæki nýjustu mælingar…');
  try{
    let result;
    try { result=await getData('/api/sjolag',AbortSignal.timeout(13500)); }
    catch { result=await savedData(); }
    showingSnapshot=result.snapshot===true;
    if(!result.buoys?.length)throw new Error('no data');
    stations=result.buoys;
    listAt=result.fetchedAt;
    buoys.replaceChildren(...stations.map(s=>new Option(s.name,s.id)));
    buoys.value=stations.some(s=>String(s.id)===pick)?pick:String(stations[0].id);
    buoys.disabled=false;
    await showStation();
  }catch{
    if(stations.length){
      buoys.disabled=false;
      setStatus(status,'Ekki tókst að uppfæra; enn eru sýndar áður sóttar mælingar.',true);
    }else{
      buoys.replaceChildren(new Option('Ekki náðist í öldudufl',''));
      setStatus(status,'Ekki náðist í mælingar frá Vegagerðinni. Prófaðu aftur eða opnaðu Sjólag hér að neðan.',true);
    }
  }finally{refresh.disabled=false;}
}
refresh.addEventListener('click',load);
buoys.addEventListener('change',showStation);
window.addEventListener('resize',()=>{if(historyData)showChart(historyData);},{passive:true});
load();
