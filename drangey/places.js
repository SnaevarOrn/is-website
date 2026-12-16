import * as T from './three.module.min.js';
import {route} from './route.js';
import {defaultView} from './horizon.js';
export const ground=(mesh,x,z)=>{
  let best=Infinity,h=0;
  for(const p of mesh[0]){const d=(p[0]-x)**2+(p[2]-z)**2;if(d<best){best=d;h=p[1]}}
  return h;
};
export const locations={
 land:[-103.1,2,102.8], ladder:[-86,74,5], cabin:[59.4,117.52,126.8], bol:[68.5,116.18,282.45], kerling:[299,0,727], karl:[-67.5,0,-485]
};
export const walk=route;
const spots=[
 {key:'air',name:'Yfirlit',title:'Úti á firði',label:'DRANGEY · V6',desc:'Dragðu til að snúa og klíptu til að þysja. Áttavitinn sýnir hvert þú horfir. Veldu Málmey til að líta út fjörðinn.',...defaultView},
 {key:'land',name:'Landganga',title:'Landgangan',label:'01 · UPPGÖNGUVÍK',desc:'Byrjaðu við litlu flotbryggjuna. Gyllta línan fylgir kortlagðri gönguleið frá bryggjunni. Hæðarferillinn er áætlaður; þetta er ekki leiðsögn.',at:[-103,18,105],offset:[-104,58,116]},
 {key:'ladder',name:'Lambhöfði',title:'Keðjustiginn',label:'02 · LAMBHÖFÐI',desc:'Keðjustiginn upp á Lambhöfða er sýndur sem um 20 m hliðargrein af aðalleiðinni. Nákvæm staða og festingar eru áætlaðar.',at:[-92,85,5],offset:[49,34,61]},
 {key:'cabin',name:'Skálinn',title:'Drangeyjarskálinn',label:'03 · UPPI Á EYJU',desc:'Litla svarta timburhúsið með torfþakinu hefur veitt lundaveiðimönnum og gestum skjól. Útlitið er byggt á ljósmyndum; staðsetningin er áætluð.',at:[59.4,120,126.8],offset:[23,29,39]},
 {key:'bol',name:'Grettisból',title:'Grettisból',label:'04 · GRETTISSAGA',desc:'Grettisból, einnig nefnt Grettiskofi, tengist veru Grettis og Illuga í eyjunni. Hér stendur ekkert hús; líkanið gefur til kynna minjarnar við klettinn.',at:[68.5,118,282.45],offset:[-65,44,75]},
 {key:'kerling',name:'Kerling',title:'Kerling',label:'05 · BERGSTAPI',desc:'Kerling stendur enn sunnan við Drangey. Náttúrulegt form hennar og landamæri við sjó eru einfölduð í líkaninu.',at:[299,23,727],offset:[-93,72,140]},
 {key:'karl',name:'Karl',title:'Draugur Karls',label:'06 · ÞJÓÐSAGA OG SAGA',desc:'Karl stóð norðvestan við eyjuna og féll í jarðskjálftum 1755. Í þjóðsögunni urðu tröllin tvö að Karli og Kerlingu í sólarupprás, en kýrin varð að Drangey. Draugurinn er ímynduð endurgerð.',at:[-67.5,25,-485],offset:[-145,60,-90]},
];
export const geometry=()=>{
  const out=[];
  const face=(a,b,c,color,kind='solid')=>out.push({a,b,c,color,kind});
  function quad(a,b,c,d,color,kind){face(a,b,c,color,kind);face(a,c,d,color,kind)}
  function box(x,y,z,w,h,d,color,kind='solid'){
    const l=x-w/2,r=x+w/2,n=z-d/2,s=z+d/2,t=y+h;
    const a=[l,y,n],b=[r,y,n],c=[r,y,s],e=[l,y,s],A=[l,t,n],B=[r,t,n],C=[r,t,s],E=[l,t,s];
    quad(A,E,C,B,color,kind);quad(a,A,B,b,color,kind);quad(b,B,C,c,color,kind);quad(c,C,E,e,color,kind);quad(e,E,A,a,color,kind);
  }
  function stack(x,z,levels,kind){
    const rings=[];const count=10;
    for(let i=0;i<levels.length;i++){const [y,rx,rz,dx,dz]=levels[i];rings.push(Array.from({length:count},(_,j)=>{const a=j*2*Math.PI/count, n=1+.14*Math.sin(j*3.01)+.1*Math.cos((i+1)*j);return [x+dx+rx*n*Math.cos(a),y+Math.sin(j*1.61)*Math.min(2,rx*.2),z+dz+rz*n*Math.sin(a)]}))}
    for(let i=0;i<rings.length-1;i++)for(let j=0;j<count;j++){const k=(j+1)%count;const colors=kind==='ghost'?['#b7ccda','#8da9db','#cad6de']:['#65554e','#7a6659','#584a45','#8a7159','#7f796b','#574b47'];quad(rings[i][j],rings[i+1][j],rings[i+1][k],rings[i][k],colors[(j+i*3)%colors.length],kind)}
    const top=rings.at(-1);for(let j=0;j<count;j++)face(top[j],top[(j+1)%count],[x+levels.at(-1)[3],levels.at(-1)[0]+.8,z+levels.at(-1)[4]],kind==='ghost'?'#dbe9f0':'#655f4a',kind);
  }
  const [lx,,lz]=locations.land;
  box(lx,.64,lz,3.4,.85,18.4,'#8d6f52');
  box(lx+4.55,1.43,lz-0.8,9.3,.25,2,'#b0a086');
  for(const k of [-8,-4,0,4,8])box(lx-1.65,1.48,lz+k,.23,.42,.3,'#463e34');
  const [ax,ly,az]=locations.ladder;
  for(let j=0;j<33;j++){
    const f=j/32, xx=ax-12*f+Math.sin(f*Math.PI)*1.45, yy=ly+20*f;
    const f2=(j+1)/32,xx2=ax-12*f2+Math.sin(f2*Math.PI)*1.45;
    box(xx,yy,az,.18,.10,1.15,'#f8e6ac');
    if(j<32)for(const n of [-.54,.54]){
      quad([xx-.1,yy,az+n],[xx+.1,yy,az+n],[xx2+.1,yy+.626,az+n],[xx2-.1,yy+.626,az+n],'#d7c59a');
      quad([xx,yy,az+n-.10],[xx,yy,az+n+.10],[xx2,yy+.626,az+n+.10],[xx2,yy+.626,az+n-.10],'#e2d3a7');
    }
  }
  box(ax-13,ly+19.86,az,2.55,.35,1.6,'#77644c');
  const [hx,hy,hz]=locations.cabin;
  box(hx,hy-.22,hz,8,3.32,5.2,'#22292a');
  box(hx,hy-.14,hz+3.15,5.8,.2,1.5,'#806c54');
  const A=[hx-4.4,hy+3.05,hz-3],B=[hx+4.4,hy+3.05,hz-3],C=[hx+4.4,hy+3.05,hz+3],D=[hx-4.4,hy+3.05,hz+3],E=[hx-4.4,hy+4.75,hz],F=[hx+4.4,hy+4.75,hz];
  quad(A,E,F,B,'#556644');quad(E,D,C,F,'#65774e');face(A,D,E,'#e7e1ce');face(B,F,C,'#e7e1ce');
  face([hx-4.42,hy+3.19,hz-2.60],[hx-4.42,hy+3.19,hz+2.6],[hx-4.42,hy+4.60,hz],'#282d2b');
  face([hx+4.42,hy+3.19,hz-2.60],[hx+4.42,hy+4.60,hz],[hx+4.42,hy+3.19,hz+2.6],'#282d2b');
  for(const off of [-2.15,2.15]){
    box(hx+off,hy+1.22,hz+2.623,1.33,1.09,.07,'#e7e1ce');
    box(hx+off,hy+1.34,hz+2.68,1.10,.84,.07,'#aec3ba');
  }
  box(hx,hy+.08,hz+2.64,.96,2.12,.09,'#e4dfcb');
  const [bx,by,bz]=locations.bol;
  const edge=[];
  for(let i=0;i<=18;i++){const a=i*Math.PI*1.75/18;const rise=.24+.15*Math.sin(i*3);edge.push([[bx+4.6*Math.cos(a),by+rise,bz+2.35*Math.sin(a)],[bx+2.9*Math.cos(a),by+.01,bz+1.33*Math.sin(a)]]);}
  for(let j=1;j<edge.length;j++)quad(edge[j-1][0],edge[j][0],edge[j][1],edge[j-1][1],j%4===0?'#665e43':'#535944');
  box(bx-2.65,by+.04,bz-2.8,4.8,.53,1.7,'#55524a');
  stack(locations.kerling[0],locations.kerling[2],[[0,11,8,0,0],[6,10,7,.3,.2],[15,8,5.8,0,-.4],[24,7.6,5.1,1.4,-1],[34,6.6,4.4,3.1,-1.3],[43,4.4,3.1,3.4,-1],[51,2.1,1.8,4.2,-.2]],'solid');
  stack(locations.karl[0],locations.karl[2],[[0,13,10,0,0],[12,10,8,-1,0],[33,6,6,-2,1],[52,4.5,4,-2,2],[61,3,3,-3,2]],'ghost');
  return out;
};
export function createUI(move){
 let cur=0,story=false,pins=[];
 const nav=document.querySelector('#stops'), next=document.querySelector('#next'), storybtn=document.querySelector('#story'), panel=document.querySelector('.panel'), pinLayer=document.querySelector('#pins');
 const settings={story:false,route:false};
 function go(i,{scroll=true,fly=true}={}){
   cur=i;let s=spots[i]; if(s.key==='karl'){story=true;settings.story=true;document.body.classList.add('twilight');setStoryButton();}
   settings.route=i===1||i===2||i===3;
   document.querySelector('#step-label').textContent=s.label;
   document.querySelector('#stop-name').textContent=s.title;
   document.querySelector('#stop-desc').textContent=s.desc;
   next.firstChild.textContent=i===0?'Hefja för ':i===spots.length-1?'Yfirlit ':'Áfram ';
   for(const [j,b] of [...nav.children].entries())if(i===j)b.setAttribute('aria-current','step');else b.removeAttribute('aria-current');
   if(scroll){const b=nav.children[i];nav.scrollLeft=Math.max(0,b.offsetLeft-nav.clientWidth*.46+b.clientWidth/2);}
   if(fly)move(s.at,s.offset);
 }
 function setStoryButton(){storybtn.setAttribute('aria-pressed',String(story));storybtn.innerHTML=story?' <span aria-hidden="true">☀</span> Fela Karl':'<span aria-hidden="true">☾</span> Sýna Karl';}
 spots.forEach((s,i)=>{const b=document.createElement('button'); b.type='button';b.textContent=s.name;b.addEventListener('click',()=>go(i));nav.append(b);
   if(i>0){const p=document.createElement('button');p.type='button';p.className='pin';p.textContent=s.name;p.hidden=true;p.addEventListener('click',()=>go(i));pinLayer.append(p);pins.push([i,p]);}});
 storybtn.addEventListener('click',()=>{if(story){story=false;settings.story=false;document.body.classList.remove('twilight');setStoryButton();go(0)}else go(spots.length-1)});
 next.addEventListener('click',()=>go((cur+1)%spots.length));
 document.querySelector('[data-view=air]').addEventListener('click',()=>go(0));
 document.querySelector('[data-view=top]').addEventListener('click',()=>{go(0,{fly:false});move([0,60,0],[0,1290,.2]);});
 go(0,{scroll:false});
 const pv=new T.Vector3(), q=new T.Vector3();
 function render(camera,w,h){
   for(const [i,p] of pins){
     p.hidden=cur!==i && !(cur===0 && [1,3,5].includes(i));
     if(i===6&&!story)p.hidden=true;
     if(p.hidden)continue;
     const {at}=spots[i];pv.set(...at);pv.y+=i===1?4:i===2?17:i===5||i===6?37:10;
     pv.project(camera);let x=(pv.x+1)*w/2,y=(1-pv.y)*h/2;
     if(pv.z< -1||pv.z>1||x<36||x>w-36||y<95||y>panel.getBoundingClientRect().top-2){p.hidden=true;continue}
     p.style.left=x+'px';p.style.top=y+'px';p.classList.toggle('active',cur===i);
   }
 }
 return {settings,render};
}
