// Turns our own 3D models into product photos for every <img data-bag="type" data-colour="Name">.
// Images inside .bag-pic or [data-spin] become live bags that turn by themselves and can be dragged.
// data-art="file.jpg" prints a customer design on the bag instead of our own sample print.
import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";
import {makeBag,disposeBag,addLights} from "./bag-models.js?v=5";

const COLOURS={"Milky White":"#f1ebdc",White:"#fbfbf8",Brown:"#8b5a2b",Black:"#20252b",Red:"#a91d25",Blue:"#1f479e",Green:"#17663e",Yellow:"#e9b81c",Pink:"#bd2a6b",Orange:"#d0560f",Purple:"#63318a","Custom Colour":"#0f6b66"};
const DEFAULTS={"d-cut":"Red","u-cut":"Green","loop-handle":"Blue",loop:"Blue",box:"Brown","side-gusset":"Milky White",drawstring:"Purple"};
const cache=new Map();let studio;
// customer designs drawn with their own handle hole: skip the hole and move the print below ours
const ART_FIT={"design-lagna.jpg":{artCrop:.11,artTop:.17}};
function openStudio(){
 if(!studio){
  const renderer=new THREE.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true});
  renderer.setSize(600,660,false);renderer.outputColorSpace=THREE.SRGBColorSpace;
  const scene=new THREE.Scene();addLights(THREE,scene);
  const camera=new THREE.PerspectiveCamera(30,600/660,.1,100);camera.position.set(0,1.1,8.4);camera.lookAt(0,-.05,0);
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
 const bag=makeBag(THREE,type,COLOURS[colour]||COLOURS[DEFAULTS[type]],{shop:true});
 holder.add(bag);
 shadow.position.y=new THREE.Box3().setFromObject(holder).min.y+.02;
 renderer.render(scene,camera);
 const url=renderer.domElement.toDataURL("image/png");cache.set(key,url);return url;
}

const calm=matchMedia("(prefers-reduced-motion: reduce)").matches,spins=new Set();let turning=false;
const watcher=new IntersectionObserver(list=>list.forEach(e=>{for(const s of spins)if(s.canvas===e.target){s.visible=e.isIntersecting;s.dirty=true;}if(!turning){turning=true;requestAnimationFrame(turn);}}));
const loadArt=src=>new Promise((ok,no)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=no;i.src=src;});
async function spin(img){
 const host=img.closest(".bag-pic,[data-spin]"),file=img.dataset.art;
 const print=file?{art:await loadArt(file),both:true,...ART_FIT[file]}:{shop:true,res:img.closest("[data-spin]")?1024:512};
 if(!img.isConnected||host.querySelector("canvas"))return;
 openStudio();
 const canvas=document.createElement("canvas");canvas.width=480;canvas.height=528;canvas.className="spin-canvas";
 canvas.setAttribute("role","img");canvas.setAttribute("aria-label",img.alt+". 3D bag, drag to rotate.");
 host.classList.add("spin-host");host.append(canvas);img.style.opacity=0;
 const s={canvas,ctx:canvas.getContext("2d"),angle:-.5,visible:false,dirty:true,hold:0,x:null,bag:null,
  build:()=>makeBag(THREE,img.dataset.bag,COLOURS[img.dataset.colour]||COLOURS[DEFAULTS[img.dataset.bag]]||COLOURS.White,print)};
 let moved=0;
 canvas.addEventListener("pointerdown",e=>{s.x=e.clientX;moved=0;});
 canvas.addEventListener("pointermove",e=>{
  if(s.x===null)return;
  const dx=e.clientX-s.x;moved+=Math.abs(dx);s.x=e.clientX;s.angle+=dx*.015;s.dirty=true;s.hold=performance.now()+2500;
  if(moved>6&&!canvas.hasPointerCapture(e.pointerId))canvas.setPointerCapture(e.pointerId);
 });
 for(const type of ["pointerup","pointercancel","pointerleave"])canvas.addEventListener(type,()=>{s.x=null;});
 host.addEventListener("dragstart",e=>e.preventDefault());
 // turning the bag must not open the product link
 canvas.addEventListener("click",e=>{if(moved>6)e.preventDefault();});
 spins.add(s);watcher.observe(canvas);
}
let last=0;
function turn(now){
 const dt=now-last;
 if(dt<30){requestAnimationFrame(turn);return;} // about 30 frames a second is enough and saves battery
 last=now;let active=false;
 for(const s of spins){
  if(!s.canvas.isConnected){watcher.unobserve(s.canvas);if(s.bag)disposeBag(s.bag);spins.delete(s);continue;}
  if(!s.visible)continue;
  active=true;
  const auto=!calm&&s.x===null&&now>s.hold;
  if(!auto&&!s.dirty)continue;
  if(auto)s.angle+=Math.min(dt,60)*.0008;
  const {renderer,scene,camera,shadow,holder}=studio;
  disposeBag(holder);
  if(!s.bag){s.bag=s.build();s.floor=new THREE.Box3().setFromObject(s.bag).min.y+.02;}
  holder.add(s.bag);holder.rotation.y=s.angle;shadow.position.y=s.floor;
  renderer.render(scene,camera);holder.remove(s.bag);
  s.ctx.clearRect(0,0,480,528);s.ctx.drawImage(renderer.domElement,0,0,480,528);s.dirty=false;
 }
 if(active)requestAnimationFrame(turn);else turning=false;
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
