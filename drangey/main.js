import * as T from './three.module.min.js';
import { OrbitControls } from './OrbitControls.js';
import { terrain } from './terrain.js';
import {geometry,walk,createUI} from './places.js';
import {webglBackdrop,horizonUI} from './horizon.js';
const status=document.querySelector('#status');
try{
const root=document.querySelector('#scene'), scene=new T.Scene();
const renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(devicePixelRatio,1.7));renderer.setSize(innerWidth,innerHeight);renderer.outputColorSpace=T.SRGBColorSpace;root.appendChild(renderer.domElement);
const camera=new T.PerspectiveCamera(48,innerWidth/innerHeight,4,140000);
camera.zoom=Math.min(1,Math.max(.42,camera.aspect*1.24));camera.updateProjectionMatrix();
const light=new T.DirectionalLight(0xffe8bc,2.0);light.position.set(-500,680,920);scene.add(light,new T.HemisphereLight(0xd3e8ff,0x666052,1.6));
const sky=new T.Mesh(new T.SphereGeometry(70000,24,12),new T.ShaderMaterial({side:T.BackSide,depthWrite:false, uniforms:{},vertexShader:`varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,fragmentShader:`varying vec3 d;void main(){vec3 n=normalize(d);float y=max(n.y,0.);vec3 c=mix(vec3(.57,.71,.74),vec3(.14,.31,.49),pow(y,.53));float sun=pow(max(dot(n,normalize(vec3(-.6,.24,.74))),0.),14.);c+=vec3(.22,.17,.11)*sun;float wisps=smoothstep(.30,.96,sin(n.x*9.+n.z*13.+sin(n.z*7.)*.9+31.*n.y))*exp(-abs(y-.12)*15.);c=mix(c,vec3(.77,.80,.79),wisps*.17);gl_FragColor=vec4(c,1.);}`}));
sky.renderOrder=-5;scene.add(sky);
const backdrop=webglBackdrop();scene.add(backdrop);
const tri=new T.BufferGeometry();const pos=[];
for(const k of terrain[1])pos.push(...terrain[0][k]);
tri.setAttribute('position',new T.Float32BufferAttribute(pos,3));tri.computeVertexNormals();
const norms=tri.getAttribute('normal'), cols=[],green=new T.Color('#6a7843'),rock=new T.Color('#6e5448'),shore=new T.Color('#493f38');
for(let i=0;i<norms.count;i++){const y=pos[3*i+1], nx=Math.abs(norms.getY(i)),grass=T.MathUtils.smoothstep(nx,.48,.88)*T.MathUtils.smoothstep(y,10,42);const c=rock.clone().lerp(green,grass).lerp(shore,1-T.MathUtils.smoothstep(y,0,23));const variation=.94+.075*Math.sin(pos[3*i]*.057)*Math.sin(pos[3*i+2]*.043);c.multiplyScalar(variation);cols.push(c.r,c.g,c.b)}
tri.setAttribute('color',new T.Float32BufferAttribute(cols,3));scene.add(new T.Mesh(tri,new T.MeshStandardMaterial({vertexColors:true,roughness:1,side:T.DoubleSide})));
const watermat=new T.ShaderMaterial({uniforms:{time:{value:0}},vertexShader:`varying vec3 wp;void main(){wp=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);}`,fragmentShader:`uniform float time;varying vec3 wp;void main(){vec3 v=cameraPosition-wp;float dist=length(v);v=normalize(v);vec2 p=wp.xz;float a=p.x*.053+p.y*.084+time*.95;float b=p.x*.119-p.y*.049-time*1.34;float c=p.x*.24+p.y*.15+time*2.;float q=(sin(a)+.49*sin(b)+.18*sin(c))*(1.-smoothstep(1000.,6500.,dist));vec3 near=vec3(.075,.288,.36)+vec3(.013,.04,.048)*q;float fog=1.-exp(-dist/14000.);float gleam=pow(max(dot(reflect(-normalize(vec3(-.6,.24,.74)),normalize(vec3(.034*cos(a)+.022*cos(b),1.,.05*cos(a)-.025*cos(b)))),v),0.),32.);near+=vec3(.32,.23,.13)*gleam;gl_FragColor=vec4(mix(near,vec3(.57,.71,.74),fog),1.);}`});
const water=new T.Mesh(new T.PlaneGeometry(185000,185000),watermat);water.rotation.x=-Math.PI/2;water.position.y=.55;scene.add(water);
const orbit=new OrbitControls(camera,renderer.domElement);orbit.target.set(0,62,0);orbit.enableDamping=true;orbit.enablePan=false;orbit.minDistance=170;orbit.maxDistance=3300;orbit.maxPolarAngle=Math.PI*.496;
const flat=new T.Group();const spirit=new T.Group();scene.add(flat,spirit);
for(const group of ['solid','ghost']){
 const sub=geometry().filter(f=>f.kind===group), g=new T.BufferGeometry(),verts=[],colors=[];
 for(const f of sub){const c=new T.Color(f.color);for(const p of [f.a,f.b,f.c]){verts.push(...p);colors.push(c.r,c.g,c.b)}}
 g.setAttribute('position',new T.Float32BufferAttribute(verts,3));g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.computeVertexNormals();
 const ghost=group==='ghost',mat=new T.MeshStandardMaterial({side:T.DoubleSide,roughness:.89,vertexColors:true,transparent:ghost,opacity:ghost?.56:1,depthWrite:!ghost,emissive:ghost?0x474084:0,emissiveIntensity:.36});
 (ghost?spirit:flat).add(new T.Mesh(g,mat));
}
const trail=new T.Group();scene.add(trail);
for(let i=1;i<walk.length;i++){
 if(i%3===0)continue;
 const from=new T.Vector3(...walk[i-1]),to=new T.Vector3(...walk[i]),d=to.clone().sub(from);
 const p=new T.Mesh(new T.CylinderGeometry(.60,.60,d.length(),6),new T.MeshBasicMaterial({color:0xffcf73,depthTest:false,transparent:true,opacity:.88}));
 p.position.copy(from.add(to).multiplyScalar(.5));p.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.normalize());p.renderOrder=4;trail.add(p);
}
orbit.minDistance=15;orbit.maxDistance=4300;
let activated=false;
function framing(){const a=innerWidth/innerHeight;camera.aspect=a;camera.zoom=Math.min(1,Math.max(.47,a*(activated?1.52:1.12)));camera.updateProjectionMatrix();}
function move(at,offset){
 activated=Math.hypot(...offset)<500;orbit.target.set(...at);
 camera.position.set(at[0]+offset[0],at[1]+offset[1],at[2]+offset[2]);framing();orbit.update();
}
const ui=createUI(move);
const horizon=horizonUI(move,()=>{const d=camera.position.clone().sub(orbit.target);move(orbit.target.toArray(),[0,d.y,Math.max(.2,Math.hypot(d.x,d.z))]);});
window.addEventListener('resize',()=>{framing();renderer.setSize(innerWidth,innerHeight)});
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
function draw(ms){orbit.update();if(!reduced)watermat.uniforms.time.value=ms*.001;sky.position.copy(camera.position);trail.visible=ui.settings.route;spirit.visible=ui.settings.story;backdrop.visible=horizon.active();renderer.render(scene,camera);ui.render(camera,innerWidth,innerHeight);horizon.draw(camera,innerWidth,innerHeight);}
renderer.setAnimationLoop(draw);draw(0);status.classList.add('hidden');document.documentElement.dataset.ready='webgl';
}catch(e){try { const {fallback}=await import('./fallback.js');fallback();status.classList.add('hidden');document.documentElement.dataset.ready='canvas'; } catch(err) {status.textContent='Þrívíddin náðist ekki. Prófaðu að endurhlaða síðuna.';console.error(err);}}
