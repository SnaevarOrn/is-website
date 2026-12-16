import * as T from './three.module.min.js';
import {OrbitControls} from './OrbitControls.js';
import {terrain} from './terrain-lite.js';
import {geometry,walk,createUI} from './places.js';
import {canvasBackdrop,horizonUI} from './horizon.js';
export function fallback(){
const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d',{alpha:false}); if(!ctx)throw Error('Canvas unavailable');
document.querySelector('#scene').append(canvas);
const cam=new T.PerspectiveCamera(49,1,3,130000);
const controls=new OrbitControls(cam,canvas);
controls.enablePan=false;controls.enableDamping=false;controls.minDistance=15;controls.maxDistance=4300;controls.maxPolarAngle=Math.PI*.497;
const vectors=terrain[0].map(v=>new T.Vector3(...v));
const shapes=[];const normal=new T.Vector3(),u=new T.Vector3(),v=new T.Vector3(),sun=new T.Vector3(-.45,.73,.64).normalize();
const mix=(a,b,t)=>a+(b-a)*t;
for(let i=0;i<terrain[1].length;i+=3){
 const a=terrain[1][i],b=terrain[1][i+1],c=terrain[1][i+2],va=vectors[a],vb=vectors[b],vc=vectors[c];
 normal.crossVectors(u.subVectors(vb,va),v.subVectors(vc,va)).normalize(); if(normal.y<0)normal.negate();
 const h=(va.y+vb.y+vc.y)/3;if(h<.25)continue;
 const grass=T.MathUtils.smoothstep(normal.y,.44,.9)*T.MathUtils.smoothstep(h,8,42);
 const warm=.68+.45*Math.max(0,normal.dot(sun))+.035*Math.sin(va.x*.045)*Math.sin(va.z*.079),soil=T.MathUtils.smoothstep(h,0,24);
 const color=[[77,129,113],[68,101,130],[60,85,76]].map(([dark,stone,green])=>Math.round(mix(mix(dark,stone,soil),green,grass)*warm));
 shapes.push({a,b,c,col:'rgb('+color.join(',')+')',d:0,ghost:false});
}
for(const f of geometry()){
 const a=vectors.length;vectors.push(...[f.a,f.b,f.c].map(p=>new T.Vector3(...p)));
 const [va,vb,vc]=vectors.slice(a);normal.crossVectors(u.subVectors(vb,va),v.subVectors(vc,va)).normalize();
 const rgb=f.color.replace('#','').match(/../g).map(q=>parseInt(q,16));const l=.72+.28*Math.abs(normal.dot(sun));
 shapes.push({a,b:a+1,c:a+2,col:'rgb('+rgb.map(n=>Math.round(n*l)).join(',')+')',d:0,ghost:f.kind==='ghost'});
}
const projected=vectors.map(()=>new T.Vector3()), routeVectors=walk.map(p=>new T.Vector3(...p)), routeProject=routeVectors.map(()=>new T.Vector3());
let requested=false,W=0,H=0,activated=false,ui,horizon;
const backdrop=canvasBackdrop();
const ray=new T.Vector3(),drawn=[];
function xy(p){return [(p.x+1)*W/2,(1-p.y)*H/2]}
function draw(){
 requested=false;if(!ui||!horizon||!W||!H)return;cam.updateMatrixWorld();
 const pitch=Math.asin(-cam.getWorldDirection(ray).y);
 const skyline=H*.5-(H*.5/Math.tan(T.MathUtils.degToRad(cam.getEffectiveFOV()/2)))*Math.tan(pitch);
 const line=Math.min(H,Math.max(0,skyline)),sky=ctx.createLinearGradient(0,0,0,Math.max(1,line));
 sky.addColorStop(0,'#436e91');sky.addColorStop(.61,'#8eacb9');sky.addColorStop(1,'#b8cbcd');ctx.fillStyle=sky;ctx.fillRect(0,0,W,line+1);
 if(line>24){
   const az=Math.atan2(ray.x,-ray.z);
   for(let k=0;k<5;k++){const y=line*(.42+k*.107),h=(3+k*.8),x=((k*W*.57+W*.17*Math.sin(az+k*1.75))%(W*1.3))-W*.17;
     const gl=ctx.createRadialGradient(x,y,0,x,y,W*.44);
     gl.addColorStop(0,'rgba(242,235,213,.25)');gl.addColorStop(1,'rgba(242,235,213,0)');
     ctx.save();ctx.translate(x,y);ctx.scale(1,h/Math.max(1,W*.44));ctx.translate(-x,-y);ctx.fillStyle=gl;ctx.fillRect(x-W*.46,y-W*.44,W*.92,W*.88);ctx.restore();
   }
 }
 const sea=ctx.createLinearGradient(0,line,0,H+1);sea.addColorStop(0,skyline<0?'#3a7885':'#a7c4c9');sea.addColorStop(.38,'#337482');sea.addColorStop(1,'#123f51');ctx.fillStyle=sea;ctx.fillRect(0,line,W,H-line);
 for(let i=1;i<=39;i++){const yy=line+(H-line)*Math.pow(i/41,2),alpha=i/41;ctx.strokeStyle='rgba(190,226,225,'+(.025+.055*alpha)+')';ctx.lineWidth=1;ctx.beginPath();for(let x=0;x<=W+20;x+=12){const y=yy+(.25+alpha*2)*Math.sin(x*.018+i*.77)+alpha*.7*Math.sin(x*.051-i*.43);if(x===0)ctx.moveTo(x,y);else ctx.lineTo(x,y)}ctx.stroke()}
 if(horizon.active())backdrop(ctx,cam,W,H);
 for(let i=0;i<vectors.length;i++)projected[i].copy(vectors[i]).project(cam);
 drawn.length=0;ctx.lineWidth=.55;
 for(const s of shapes){if(s.ghost&&!ui.settings.story)continue;const a=projected[s.a],b=projected[s.b],c=projected[s.c];if(a.z>1||b.z>1||c.z>1||a.z< -1||b.z< -1||c.z< -1)continue;if(Math.min(a.x,b.x,c.x)>1.03||Math.max(a.x,b.x,c.x)<-1.03||Math.min(a.y,b.y,c.y)>1.03||Math.max(a.y,b.y,c.y)<-1.03)continue;s.d=(a.z+b.z+c.z)/3;drawn.push(s);}
 drawn.sort((a,b)=>b.d-a.d);
 for(const s of drawn){const a=projected[s.a],b=projected[s.b],c=projected[s.c];ctx.globalAlpha=s.ghost?.44:1;ctx.beginPath();ctx.moveTo(...xy(a));ctx.lineTo(...xy(b));ctx.lineTo(...xy(c));ctx.closePath();ctx.fillStyle=s.col;ctx.strokeStyle=s.col;ctx.fill();ctx.stroke()}
 ctx.globalAlpha=1;
 if(ui.settings.route){
   for(let i=0;i<routeVectors.length;i++)routeProject[i].copy(routeVectors[i]).project(cam);
   ctx.lineCap='round';ctx.setLineDash([4,5]);ctx.lineWidth=2.5;ctx.strokeStyle='#ffdb85';ctx.beginPath();let reset=true;
   for(const p of routeProject){if(p.z< -1||p.z>1||Math.abs(p.x)>3||Math.abs(p.y)>3){reset=true;continue;}const q=xy(p);if(reset){ctx.moveTo(...q);reset=false;}else ctx.lineTo(...q);}
   ctx.stroke();ctx.setLineDash([]);
 }
 ui.render(cam,W,H);horizon.draw(cam,W,H);
}
function queue(){if(!requested){requested=true;requestAnimationFrame(draw)}}
function frame(){cam.aspect=W/H;cam.zoom=Math.min(1,Math.max(.47,cam.aspect*(activated?1.52:1.12)));cam.updateProjectionMatrix();}
function size(){W=innerWidth;H=innerHeight;const px=Math.min(devicePixelRatio,1.6);canvas.width=Math.round(W*px);canvas.height=Math.round(H*px);ctx.setTransform(px,0,0,px,0,0);frame();queue()}
size();controls.addEventListener('change',queue);addEventListener('resize',size);
function move(at,offset){activated=Math.hypot(...offset)<500;controls.target.set(...at);cam.position.set(at[0]+offset[0],at[1]+offset[1],at[2]+offset[2]);frame();controls.update();queue();}
ui=createUI(move);
horizon=horizonUI(move,()=>{const d=cam.position.clone().sub(controls.target);move(controls.target.toArray(),[0,d.y,Math.max(.2,Math.hypot(d.x,d.z))]);});
document.querySelector('#scene').addEventListener('redraw',queue);
}
