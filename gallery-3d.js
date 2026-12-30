// Rotatable 3D card for every bag style. One WebGL renderer is shared, so phones do not run out of contexts.
import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";
import {BAG_TYPES,makeBag,addLights} from "./bag-models.js?v=4";

const grid=document.getElementById("gallery3d");
const calm=matchMedia("(prefers-reduced-motion: reduce)").matches;
const art=new Image();
const sample=new Promise(done=>{art.onload=()=>done(art);art.onerror=()=>done(null);art.src="design-suvidha-front.jpg";});

sample.then(image=>{
 const items=BAG_TYPES.map(t=>({...t,print:{lines:["YOUR LOGO","JAY SHANKAR"]}}));
 if(image)items.unshift({id:"d-cut-w",name:"Our work: Suvidha Restaurant",colour:"#f7f6f2",print:{art:image,both:true}});
 const renderer=new THREE.WebGLRenderer({antialias:true,alpha:true});
 renderer.setSize(480,520,false);renderer.outputColorSpace=THREE.SRGBColorSpace;
 const camera=new THREE.PerspectiveCamera(34,480/520,.1,100);camera.position.set(0,.3,7.6);camera.lookAt(0,0,0);
 const cards=items.map(item=>{
  const card=document.createElement("article");card.className="lc-3d-card";
  const canvas=document.createElement("canvas");canvas.width=480;canvas.height=520;canvas.tabIndex=0;
  canvas.setAttribute("role","img");canvas.setAttribute("aria-label",item.name+" bag in 3D. Drag or use arrow keys to rotate.");
  const title=document.createElement("h3");title.textContent=item.name;
  const button=document.createElement("button");button.type="button";button.className="lc-outline";button.textContent="Customise";
  button.addEventListener("click",()=>{
   const style=document.getElementById("bagStyle");style.value=item.id.replace("-w","");style.dispatchEvent(new Event("change"));
   document.getElementById("studio").scrollIntoView({behavior:calm?"auto":"smooth"});
  });
  card.append(canvas,title,button);grid.append(card);
  const scene=new THREE.Scene();addLights(THREE,scene);
  const bag=makeBag(THREE,item.id,item.colour,item.print);scene.add(bag);
  const state={canvas,ctx:canvas.getContext("2d"),scene,bag,angle:-.45,auto:!calm,x:null,visible:false,dirty:true};
  canvas.addEventListener("pointerdown",e=>{state.x=e.clientX;state.auto=false;canvas.setPointerCapture(e.pointerId);});
  canvas.addEventListener("pointermove",e=>{if(state.x===null)return;state.angle+=(e.clientX-state.x)*.015;state.x=e.clientX;state.dirty=true;});
  for(const type of ["pointerup","pointercancel","lostpointercapture"])canvas.addEventListener(type,()=>{state.x=null;});
  canvas.addEventListener("keydown",e=>{if(e.key!=="ArrowLeft"&&e.key!=="ArrowRight")return;e.preventDefault();state.auto=false;state.angle+=e.key==="ArrowRight"?.35:-.35;state.dirty=true;});
  return state;
 });
 const seen=new IntersectionObserver(entries=>entries.forEach(e=>{const s=cards.find(c=>c.canvas===e.target);s.visible=e.isIntersecting;s.dirty=true;}));
 cards.forEach(c=>seen.observe(c.canvas));
 let last=0;
 (function loop(now=0){
  requestAnimationFrame(loop);
  const dt=Math.min(now-last,50);last=now;
  for(const s of cards){
   if(!s.visible||!(s.auto||s.dirty))continue;
   if(s.auto)s.angle+=dt*.0006;
   s.bag.rotation.y=s.angle;renderer.render(s.scene,camera);
   s.ctx.clearRect(0,0,480,520);s.ctx.drawImage(renderer.domElement,0,0);s.dirty=false;
  }
 })();
}).catch(err=>{console.warn(err);grid.textContent="3D preview is not available on this device.";});
