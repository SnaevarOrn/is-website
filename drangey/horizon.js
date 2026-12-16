import * as T from './three.module.min.js';
import {fjordData} from './fjord-data.js';
const cardinal=['N','NA','A','SA','S','SV','V','NV'];
const look=new T.Vector3(), anchor=new T.Vector3(6880,145,-7650);
export const defaultView={at:[0,60,0],offset:[-255,284,-1030]};
export const malmeyView={at:[0,56,0],offset:[-626,295,894]};
export function horizonUI(move,north){
 const compass=document.querySelector('#compass'), rose=document.querySelector('#rose'), dir=document.querySelector('#bearing'), horizon=document.querySelector('#fjord'), az=document.querySelector('#malmey');
 const pin=document.querySelector('#malmey-pin'), scene=document.querySelector('#scene'), story=document.querySelector('#story');
 let active=true, prior=-100, lastPin='';
 const set=on=>{active=on;horizon.setAttribute('aria-pressed',String(on));horizon.title=on?'Fela fjöll og Málmey':'Sýna fjöll og Málmey';az.disabled=!on;if(!on){pin.hidden=true;lastPin='';}};
 compass.addEventListener('click',north);
 horizon.addEventListener('click',()=>{set(!active);scene.dispatchEvent(new Event('redraw'));});
 az.addEventListener('click',()=>{if(story.getAttribute('aria-pressed')==='true')story.click();document.querySelector('[data-view=air]').click();move(malmeyView.at,malmeyView.offset);});
 function draw(cam,W,H){
   cam.getWorldDirection(look);const azim=(Math.atan2(look.x,-look.z)*180/Math.PI+360)%360;
   const rounded=Math.round(azim)%360;
   if(rounded!==prior){prior=rounded;rose.style.transform='rotate('+(-azim)+'deg)';dir.textContent=cardinal[Math.round(azim/45)%8]+' '+rounded+'°';compass.dataset.heading=String(rounded);}
   if(!active)return;
   const p=anchor.clone().project(cam),x=(p.x+1)*W*.5,y=(1-p.y)*H*.5;
   const show=p.z>=-1&&p.z<=1&&x>37&&x<W-39&&y>109&&y<H*.66;
   const key=show?Math.round(x)+','+Math.round(y):'hidden';
   if(key!==lastPin){lastPin=key;pin.hidden=!show;if(show){pin.style.left=x+'px';pin.style.top=(y-9)+'px';}}
 }
 return {active:()=>active,draw};
}
export function webglBackdrop(){
const group=new T.Group();
for(const [pts,idx] of fjordData){
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(pts.flat(),3));g.setIndex(idx);g.computeVertexNormals();
 // Explicit blue-grey atmospheric perspective keeps the distant relief behind Drangey.
 const fog=new T.ShaderMaterial({side:T.DoubleSide,vertexShader:`
 varying vec3 p;varying vec3 n;void main(){p=position;n=normalize(normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
 `,fragmentShader:`
 varying vec3 p;varying vec3 n;
 void main(){float d=length((p-cameraPosition).xz);float light=.9+.13*dot(normalize(n),normalize(vec3(-.44,.7,.6)));
 vec3 base=mix(vec3(.23,.36,.43),vec3(.32,.425,.49),smoothstep(25.,1150.,p.y))*light;
 vec3 fog=vec3(.51,.66,.72);
 float haze=clamp(1.-exp(-d/28500.),.15,.86);
 float coast=smoothstep(0.,20.,p.y);base=mix(base,vec3(.22,.38,.44),1.-coast);
 gl_FragColor=vec4(mix(base,fog,haze),1.);
 }`});
 group.add(new T.Mesh(g,fog));
}
return group;
}
export function canvasBackdrop(){
 const packs=fjordData.map(([pts,idx])=>{
   const v=pts.map(p=>new T.Vector3(...p)),t=v.map(()=>new T.Vector3()),n=new T.Vector3(),p=new T.Vector3(),q=new T.Vector3();
   const faces=[];
   for(let j=0;j<idx.length;j+=3){const [a,b,c]=[idx[j],idx[j+1],idx[j+2]],bottom=(v[a].y+v[b].y+v[c].y)/3;
     n.crossVectors(p.subVectors(v[b],v[a]),q.subVectors(v[c],v[a])).normalize();if(n.y<0)n.negate();
     const d=Math.hypot((v[a].x+v[b].x+v[c].x)/3,(v[a].z+v[b].z+v[c].z)/3);
     const light=.96+ .15*(n.y*.76-n.x*.45+n.z*.48), high=T.MathUtils.smoothstep(bottom,12,1130);
     const haze=T.MathUtils.clamp(1-Math.exp(-d/29000),.13,.85);
     const rgb=[[70,93,130],[106,128,168],[122,145,182]].map(([low,up,mist])=>Math.round(T.MathUtils.lerp(T.MathUtils.lerp(low,up,high)*light,mist,haze)));
     faces.push({a,b,c,col:'rgb('+rgb.join(',')+')',d:0});
   }
   return {v,t,faces};
 });
 const visible=[];
 return function paint(ctx,cam,W,H){
   visible.length=0;
   for(const {v,t,faces} of packs){
     for(let j=0;j<v.length;j++)t[j].copy(v[j]).project(cam);
     for(const f of faces){const a=t[f.a],b=t[f.b],c=t[f.c];
       if([a,b,c].some(p=>p.z< -1||p.z>1)||Math.min(a.x,b.x,c.x)>1.06||Math.max(a.x,b.x,c.x)<-1.06||Math.min(a.y,b.y,c.y)>1.06||Math.max(a.y,b.y,c.y)<-1.06)continue;
       f.d=(a.z+b.z+c.z)/3;visible.push([f,a,b,c]);
     }
   }
   visible.sort((a,b)=>b[0].d-a[0].d);
   ctx.lineWidth=.58;
   for(const [f,a,b,c] of visible){
     ctx.beginPath();ctx.moveTo((1+a.x)*W*.5,(1-a.y)*H*.5);ctx.lineTo((1+b.x)*W*.5,(1-b.y)*H*.5);ctx.lineTo((1+c.x)*W*.5,(1-c.y)*H*.5);ctx.closePath();ctx.fillStyle=ctx.strokeStyle=f.col;ctx.fill();ctx.stroke();
   }
 };
}
