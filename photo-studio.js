// Turns our own 3D models into product photos for every <img data-bag="type" data-colour="Name">.
// Images inside .bag-pic or [data-spin] become live bags that turn by themselves and can be dragged.
// data-look="silver" shows one of the ready styles listed in LOOKS (bag-models.js).
// data-art="file.jpg" prints a customer design on the bag instead of our own sample print.
import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";
import {LOOKS,makeBag,disposeBag,addLights,fontsReady} from "./bag-models.js?v=12";
await fontsReady;

const COLOURS={"Milky White":"#f1ebdc",White:"#fbfbf8",Brown:"#8b5a2b",Maroon:"#6d1a24",Black:"#20252b",Red:"#a91d25",Blue:"#1f479e",Green:"#17663e",Yellow:"#e9b81c",Pink:"#bd2a6b",Orange:"#d0560f",Purple:"#63318a","Custom Colour":"#0f6b66"};
const DEFAULTS={"d-cut":"Red","u-cut":"Green","loop-handle":"Blue",loop:"Blue",box:"Brown","side-gusset":"Milky White",drawstring:"Purple"};
const cache=new Map();let studio;
function openStudio(){
 if(!studio){
  const renderer=new THREE.WebGLRenderer({antialias:true,alpha:true});
  renderer.setSize(480,528,false);renderer.outputColorSpace=THREE.SRGBColorSpace;
  const scene=new THREE.Scene();addLights(THREE,scene);
  const camera=new THREE.PerspectiveCamera(30,480/528,.1,100);camera.position.set(0,1.1,8.4);camera.lookAt(0,-.05,0);
  const c=document.createElement("canvas");c.width=c.height=128;const x=c.getContext("2d");
  const g=x.createRadialGradient(64,64,4,64,64,64);g.addColorStop(0,"rgba(40,30,15,.45)");g.addColorStop(1,"rgba(40,30,15,0)");x.fillStyle=g;x.fillRect(0,0,128,128);
  const shadow=new THREE.Mesh(new THREE.PlaneGeometry(3.8,1.7),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(c),transparent:true,depthWrite:false}));
  shadow.rotation.x=-Math.PI/2;scene.add(shadow);
  const holder=new THREE.Group();holder.rotation.y=-.5;scene.add(holder);
  studio={renderer,scene,camera,shadow,holder};
 }
 return studio;
}
function photo(type,colour){
 const key=type+colour;if(cache.has(key))return cache.get(key);
 const {renderer,scene,camera,shadow,holder}=openStudio();
 disposeBag(holder);holder.rotation.y=-.5;
 const bag=makeBag(THREE,type,SITE.hex(colour)||COLOURS[colour]||COLOURS[DEFAULTS[type]],{shop:true});
 holder.add(bag);
 shadow.position.y=new THREE.Box3().setFromObject(holder).min.y+.02;
 renderer.render(scene,camera);
 const url=renderer.domElement.toDataURL("image/webp",.9);cache.set(key,url);return url;
}

const calm=matchMedia("(prefers-reduced-motion: reduce)").matches,spins=new Set();let turning=false,scrolling=0;
// Only the bag nearest the middle of the screen turns, and none turn during a scroll: that keeps phones smooth.
addEventListener("scroll",()=>{scrolling=performance.now()+180;wake();},{passive:true});
function wake(){if(!turning){turning=true;requestAnimationFrame(turn);}}
// cards with the same bag, colour and print share one model
const models=new Map();
function model(s){
 let m=models.get(s.key);
 if(m)models.delete(s.key);
 else{const bag=s.build();m={bag,floor:new THREE.Box3().setFromObject(bag).min.y+.02};}
 models.set(s.key,m);
 if(models.size>14){const [key,old]=models.entries().next().value;models.delete(key);disposeBag(old.bag);old.bag.removeFromParent();}
 return m;
}
function centred(){
 let best=null,gap=Infinity;
 for(const s of spins){if(!s.visible)continue;const r=s.canvas.getBoundingClientRect(),d=Math.abs((r.top+r.bottom)/2-innerHeight/2)+Math.abs((r.left+r.right)/2-innerWidth/2)*.1;if(r.bottom>0&&r.top<innerHeight&&d<gap){gap=d;best=s;}}
 return best;
}
const watcher=new IntersectionObserver(list=>list.forEach(e=>{for(const s of spins)if(s.canvas===e.target){s.visible=e.isIntersecting;if(!s.drawn)s.dirty=true;}wake();}),{rootMargin:"250px 0px"});
const loadArt=src=>new Promise((ok,no)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=no;i.src=src;});
async function spin(img){
 const host=img.closest(".bag-pic,[data-spin]"),file=img.dataset.art,style=LOOKS[img.dataset.look];
 const print=style?{look:img.dataset.look,res:1024}:file?{art:await loadArt(file),both:true,wedding:file==="design-lagna.jpg",res:768}:{shop:true,res:img.closest("[data-spin]")?1024:512};
 if(!img.isConnected||host.querySelector("canvas"))return;
 openStudio();
 const canvas=document.createElement("canvas");canvas.width=480;canvas.height=528;canvas.className="spin-canvas";
 canvas.setAttribute("role","img");canvas.setAttribute("aria-label",img.alt+". 3D bag, drag to rotate.");
 host.classList.add("spin-host");host.append(canvas);img.style.opacity=0;
 const s={canvas,ctx:canvas.getContext("2d"),angle:-.5,visible:false,dirty:true,drawn:false,hold:0,x:null,key:[img.dataset.bag,img.dataset.colour,file||img.dataset.look||"",print.res].join("|"),
  build:()=>makeBag(THREE,img.dataset.bag,style?.colour||SITE.hex(img.dataset.colour)||COLOURS[img.dataset.colour]||COLOURS[DEFAULTS[img.dataset.bag]]||COLOURS.White,print)};
 let moved=0;
 canvas.addEventListener("pointerdown",e=>{s.x=e.clientX;moved=0;});
 canvas.addEventListener("pointermove",e=>{
  if(s.x===null)return;
  const dx=e.clientX-s.x;moved+=Math.abs(dx);s.x=e.clientX;s.angle+=dx*.015;s.dirty=true;s.hold=performance.now()+2500;wake();
  if(moved>6&&!canvas.hasPointerCapture(e.pointerId))canvas.setPointerCapture(e.pointerId);
 });
 for(const type of ["pointerup","pointercancel","pointerleave"])canvas.addEventListener(type,()=>{s.x=null;});
 host.addEventListener("dragstart",e=>e.preventDefault());
 // turning the bag must not open the product link
 canvas.addEventListener("click",e=>{if(moved>6)e.preventDefault();});
 spins.add(s);watcher.observe(canvas);
}
let last=0,front=null,checked=0;
function draw(s){
 const {renderer,scene,camera,shadow,holder}=studio,m=model(s);
 holder.clear();holder.add(m.bag);holder.rotation.y=s.angle;shadow.position.y=m.floor;
 renderer.render(scene,camera);holder.clear();
 s.ctx.clearRect(0,0,480,528);s.ctx.drawImage(renderer.domElement,0,0);s.dirty=false;s.drawn=true;
}
function turn(now){
 const dt=now-last;
 if(dt<30){requestAnimationFrame(turn);return;} // about 30 frames a second is enough and saves battery
 last=now;let waiting=false,first=true;const busy=now<scrolling;
 if(!busy&&(now-checked>300||!front||!front.visible||!front.canvas.isConnected)){checked=now;front=centred();}
 for(const s of spins){
  if(!s.canvas.isConnected){watcher.unobserve(s.canvas);spins.delete(s);continue;}
  if(!s.visible||!s.dirty)continue;
  if(s.drawn||first)draw(s);else waiting=true; // at most one new bag per frame
  if(first)first=false;
 }
 const auto=!calm&&!busy&&front&&front.visible&&front.canvas.isConnected;
 if(auto&&front.x===null&&now>front.hold){front.angle+=Math.min(dt,60)*.0008;draw(front);}
 if(waiting||busy||auto)requestAnimationFrame(turn);else turning=false;
}
function develop(img){
 const key=img.dataset.bag+"|"+img.dataset.colour;if(img.dataset.done===key)return;
 if(img.closest(".bag-pic,[data-spin]")){img.dataset.done=key;spin(img).catch(err=>{img.style.opacity="";console.warn("3D bag unavailable",err);});return;}
 try{img.src=photo(img.dataset.bag,img.dataset.colour||DEFAULTS[img.dataset.bag]);img.dataset.done=key;}catch(err){console.warn("Bag photo unavailable",err);}
}
// one photo per frame keeps the phone responsive
const queue=new Set();let busy=false;
function pump(){const img=queue.values().next().value;if(!img){busy=false;return;}queue.delete(img);develop(img);requestAnimationFrame(pump);}
function scan(){document.querySelectorAll("img[data-bag]").forEach(i=>{if(i.dataset.done!==i.dataset.bag+"|"+i.dataset.colour)queue.add(i);});if(!busy&&queue.size){busy=true;requestAnimationFrame(pump);}}
new MutationObserver(scan).observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:["data-bag","data-colour"]});
scan();
