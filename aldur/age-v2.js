"use strict";
(() => {
const $=id=>document.getElementById(id);
const DAY=86400000,HOUR=3600000;
const MIN="1800-01-01",MAX="2200-12-31";
const MONTHS=["janúar","febrúar","mars","apríl","maí","júní","júlí","ágúst","september","október","nóvember","desember"];
const ORBITS=[["Merkúr",87.9691],["Venus",224.701],["Jörð",365.256363004],["Mars",686.98],["Júpíter",4332.589],["Satúrnus",10759.22],["Úranus",30688.5],["Neptúnus",60182]];
const TARGETS=[1000,5000,10000,15000,20000,25000,30000,40000,50000,60000,75000,100000,125000,150000];
const asISO=ms=>new Date(ms).toISOString().slice(0,10);
const fromISO=s=>{
 if(typeof s!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(s)||s<MIN||s>MAX)return null;
 const n=Date.parse(s+"T00:00:00Z");
 return Number.isFinite(n)&&asISO(n)===s?n:null;
};
function fmt(n,d=0){
 const [n1,n2]=n.toFixed(d).split(".");
 return n1.replace(/\B(?=(\d{3})+(?!\d))/g,"\u202f")+(n2?","+n2:"");
}
const one=n=>n%10===1&&n%100!==11;
const count=(n,s,p)=>fmt(n)+" "+(one(n)?s:p);
function civil(n){const d=new Date(n);return [d.getUTCFullYear(),d.getUTCMonth(),d.getUTCDate()];}
function printDate(n){const [y,m,d]=civil(n);return d+". "+MONTHS[m]+" "+y;}
function monthAt(n,offset){
 const [y,m,d]=civil(n);
 const end=new Date(Date.UTC(y,m+offset+1,0)).getUTCDate();
 return Date.UTC(y,m+offset,Math.min(end,d));
}
function calendar(a,b){
 const [y,m]=civil(a), [Y,M]=civil(b);
 let months=(Y-y)*12+M-m;
 if(monthAt(a,months)>b)months--;
 return {years:Math.floor(months/12),months:months%12,days:Math.round((b-monthAt(a,months))/DAY)};
}
function anniversary(birth,ref){
 const y=civil(ref)[0]-civil(birth)[0];
 const candidate=monthAt(birth,12*y);
 return candidate>=ref?candidate:monthAt(birth,12*(y+1));
}
function wallFormatter(zone){
 return new Intl.DateTimeFormat("en-US",{calendar:"gregory",numberingSystem:"latn",timeZone:zone,
  year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",second:"2-digit",hourCycle:"h23"});
}
function wallFields(format,n){
 const data=Object.fromEntries(format.formatToParts(new Date(n)).map(x=>[x.type,x.value]));
 return [Number(data.year),Number(data.month)-1,Number(data.day),Number(data.hour),Number(data.minute),Number(data.second)];
}
function instant(wall,format){
 const candidates=new Set();
 for(const hours of [-36,-24,-12,0,12,24,36]){
   const p=wall+hours*HOUR;
   const offset=Date.UTC(...wallFields(format,p))-p;
   const test=wall-offset;
   if(Date.UTC(...wallFields(format,test))===wall)candidates.add(test);
 }
 const sorted=[...candidates].sort((a,b)=>a-b);
 return {ms:sorted[0]??null,ambiguous:sorted.length>1};
}
const prime=n=>{if(n<2)return false;for(let d=2;d*d<=n;d++)if(n%d===0)return false;return true;};
function nextPrime(n){let x=n+1;while(!prime(x))x++;return x;}
function nextFib(n){let a=0,b=1;while(b<=n)[a,b]=[b,a+b];return b;}
function rows(id,values){
 const dl=$(id);dl.replaceChildren();
 for(const [name,value] of values){const dt=document.createElement("dt"),dd=document.createElement("dd");dt.textContent=name;dd.textContent=value;dl.append(dt,dd);}
}
const form=$("calc"),error=$("error"),reference=$("asof");
let summary="", generation=0;
const fields=["dob","asof","tob","tz"];
function resetOutput(){generation++;summary="";$("results").hidden=true;$("result-status").textContent="";error.hidden=true;for(const k of fields)$(k).removeAttribute("aria-invalid");}
function fail(id,message){
 const el=$(id);
 if(id==="tob"||id==="tz")$("precision-options").open=true;
 el.setAttribute("aria-invalid","true");error.textContent=message;error.hidden=false;el.focus();
}
function calculate(){
 resetOutput();
 const birth=fromISO($("dob").value), targetRaw=reference.value;
 if(birth===null)return fail("dob","Veldu gildan fæðingardag frá 1800 til 2200.");
 const zone=$("tz").value.trim()||"Atlantic/Reykjavik";
 let format;
 try{format=wallFormatter(zone);}catch{return fail("tz","Tímabeltið þekkist ekki. Prófaðu t.d. Atlantic/Reykjavik.");}
 const now=Date.now(), today=wallFields(format,now);
 const ref=targetRaw?fromISO(targetRaw):Date.UTC(today[0],today[1],today[2]);
 if(ref===null||reference.validity.badInput)return fail("asof","Veldu gilda dagsetningu til viðmiðunar.");
 if(birth>ref)return fail("dob","Fæðingardagurinn er eftir viðmiðunardaginn.");

 const birthTime=$("tob").value;
 let exact=null, notes=[];
 if($("tob").validity.badInput)return fail("tob","Sláðu inn gildan fæðingartíma.");
 if(birthTime){
   const [h,m,s=0]=birthTime.split(":").map(Number);
   if(!/^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/.test(birthTime))return fail("tob","Sláðu inn gildan fæðingartíma.");
   const actual=instant(birth+h*HOUR+m*60000+s*1000,format);
   if(actual.ms===null)return fail("tob","Þessi klukkutími var ekki til á völdu tímabelti þann dag. Athugaðu sumartímaskipti.");
   if(actual.ambiguous)notes.push("Fæðingartíminn kom tvisvar fyrir vegna klukkubreytingar. Fyrra skiptið er notað.");
   const until=targetRaw?instant(ref,format):{ms:now};
   if(until.ms===null)return fail("asof","Miðnætti var ekki til þennan dag á völdu tímabelti. Veldu annan viðmiðunardag eða slepptu fæðingartíma.");
   if(until.ambiguous)notes.push("Fyrra miðnættið er notað.");
   exact=until.ms-actual.ms;
   if(exact<0)return fail(targetRaw?"asof":"tob",targetRaw?"Fæðingartíminn er eftir miðnætti viðmiðunardags. Veldu seinni viðmiðunardag til að fá liðinn tíma.":"Fæðingartíminn er síðar í dag.");
 }

 const total=Math.round((ref-birth)/DAY), age=calendar(birth,ref), next=anniversary(birth,ref), remaining=Math.round((next-ref)/DAY);
 const calendarLine=[count(age.years,"ár","ár"),count(age.months,"mánuður","mánuðir"),count(age.days,"dagur","dagar")].join(", ");
 const birthdayLine=remaining?count(remaining,"dagur","dagar")+" í afmæli":"Afmæli!";
 $("calendar").textContent=calendarLine;
 $("reference").textContent="Miðað við "+printDate(ref);
 $("birthday-label").textContent=remaining?"Næsta afmæli":targetRaw?"Afmæli á viðmiðunardegi":"Afmæli í dag";
 $("birthday-left").textContent=remaining?count(remaining,"dagur","dagar"):"0 dagar";
 $("birthday-date").textContent=printDate(next);
 $("total-days").textContent=fmt(total);
 $("total-weeks").textContent=count(Math.floor(total/7),"vika","vikur")+" og "+count(total%7,"dagur","dagar");
 const targetList=TARGETS.filter(d=>d>total);
 if(targetList.length<3){let d=Math.floor(Math.max(total,TARGETS.at(-1))/25000)*25000+25000;while(targetList.length<3){targetList.push(d);d+=25000;}}
 const list=$("milestones");list.replaceChildren();
 for(const d of targetList.slice(0,3)){
   const li=document.createElement("li"),title=document.createElement("b"),when=document.createElement("span");
   title.textContent=count(d,"dagur","dagar");when.textContent=printDate(birth+d*DAY);
   li.append(title,when);list.append(li);
 }
 const elapsedDays=exact===null?total:exact/DAY;
 rows("planets",ORBITS.map(([label,d])=>[label,fmt(elapsedDays/d,2)+" umferðir"]));
 $("moon").textContent="Um "+fmt(elapsedDays/29.530588,1)+" tunglhringir.";
 rows("numbers",[["Næsta prímtöluafmæli",fmt(nextPrime(age.years))+" ára"],["Næsta Fibonacci-afmæli",fmt(nextFib(age.years))+" ára"],["Tvöföldun frá einum degi",total>=1?fmt(Math.log2(total),2)+" sinnum":"Á ekki við fyrir minna en einn dag"]]);
 $("elapsed").hidden=exact===null;
 if(exact!==null){
   rows("elapsed-values",[
     ["Sólarhringar (24 klst.)",fmt(exact/DAY,3)],["Heilar klukkustundir",fmt(Math.floor(exact/HOUR))],
     ["Heilar mínútur",fmt(Math.floor(exact/60000))],["Heilar sekúndur",fmt(Math.floor(exact/1000))]
   ]);
   $("exact-note").textContent=(targetRaw?"Miðað við miðnætti viðmiðunardags. ":"Miðað við þegar þú ýttir á Reikna aldur. ")+notes.join(" ");
   if(notes.length)$("elapsed").open=true;
 }
 summary=calendarLine+"\n"+fmt(total)+" dagar milli dagsetninga\n"+birthdayLine+" ("+printDate(next)+")\nMiðað við "+printDate(ref);
 $("results").hidden=false;$("result-title").focus();
}
form.addEventListener("submit",e=>{e.preventDefault();calculate();});
form.addEventListener("input",resetOutput);
$("example").addEventListener("click",()=>{$("dob").value="2000-01-01";reference.value="";$("tob").value="";$("tz").value="Atlantic/Reykjavik";calculate();});
$("copy").addEventListener("click",async()=>{
 const gen=generation;if(!summary)return;
 try{await navigator.clipboard.writeText(summary);if(gen===generation)$("result-status").textContent="Yfirlitið var afritað.";}
 catch{if(gen===generation)$("result-status").textContent="Ekki tókst að afrita sjálfkrafa. Þú getur valið textann og afritað hann.";}
});
function theme(){
 const light=document.documentElement.dataset.theme==="light";
 $("theme").textContent=light?"Dökkt þema":"Ljóst þema";
 $("themeColor").content=light?"#f6f2ef":"#141923";
}
$("theme").addEventListener("click",()=>{
 const t=document.documentElement.dataset.theme==="light"?"dark":"light";document.documentElement.dataset.theme=t;
 try{window.prefs?.set("theme",t);}catch{}theme();
});
addEventListener("storage",e=>{if(e.key==="is.pref.theme")theme();});
theme();
})();
