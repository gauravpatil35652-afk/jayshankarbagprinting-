// Rotatable 3D card for every bag style. One WebGL renderer is shared, so phones do not run out of contexts.
import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";
import {BAG_TYPES,LOOKS,makeBag,addLights,fontsReady} from "./bag-models.js?v=12";
await fontsReady;

const grid=document.getElementById("gallery3d");
const dcutRange=()=>{const s=SITE.shopSizes(SITE.product("d-cut"));return s.length?{size:s[0].size.replace("x"," × ")+" to "+SITE.niceSize(s.at(-1).size),price:"From "+SITE.money(Math.min(...s.map(r=>r.bulk)))+" / bag"}:{};};
const calm=matchMedia("(prefers-reduced-motion: reduce)").matches;
const art=new Image();
const sample=new Promise(done=>{art.onload=()=>done(art);art.onerror=()=>done(null);art.src="design-suvidha-front.jpg";});

sample.then(image=>{
 const items=BAG_TYPES.map(t=>({...t,...(t.id==="d-cut"?dcutRange():{}),print:{shop:true,res:768}}));
 for(const [look,l] of Object.entries(LOOKS))items.push({id:l.bag,name:l.name,colour:l.colour,print:{look,res:768}});
 if(image)items.unshift({id:"d-cut-w",name:"Our work: Suvidha Restaurant",colour:"#f7f6f2",print:{art:image,both:true,res:768}});
 const renderer=new THREE.WebGLRenderer({antialias:true,alpha:true});
 renderer.setSize(480,520,false);renderer.outputColorSpace=THREE.SRGBColorSpace;
 const camera=new THREE.PerspectiveCamera(34,480/520,.1,100);camera.position.set(0,.3,7.6);camera.lookAt(0,0,0);
 const cards=items.map(item=>{
  const card=document.createElement("article");card.className="lc-3d-card";
  const canvas=document.createElement("canvas");canvas.width=480;canvas.height=520;canvas.tabIndex=0;
  canvas.setAttribute("role","img");canvas.setAttribute("aria-label",item.name+" bag in 3D. Drag or use arrow keys to rotate.");
  const title=document.createElement("h3");title.textContent=item.name;
  const button=document.createElement("button");button.type="button";button.className="lc-card-link";button.textContent="Customise";
  const line=(cls,text)=>{const p=document.createElement("p");p.className=cls;p.textContent=text;return p;};
  const customise=()=>{
   const style=document.getElementById("bagStyle");style.value=item.id;style.dispatchEvent(new Event("change"));
   document.getElementById("studio").scrollIntoView({behavior:calm?"auto":"smooth"});
  };
  button.addEventListener("click",customise);title.addEventListener("click",customise);
  card.append(canvas,title,line("dim",item.size||"Any size"),line("price",item.price||"Ask for rate"),button);grid.append(card);
  const scene=new THREE.Scene();addLights(THREE,scene);
  const state={canvas,ctx:canvas.getContext("2d"),scene,item,bag:null,angle:-.45,auto:!calm,x:null,visible:false,dirty:true};
  canvas.addEventListener("pointerdown",e=>{state.x=e.clientX;state.auto=false;canvas.setPointerCapture(e.pointerId);});
  canvas.addEventListener("pointermove",e=>{if(state.x===null)return;state.angle+=(e.clientX-state.x)*.015;state.x=e.clientX;state.dirty=true;});
  for(const type of ["pointerup","pointercancel","lostpointercapture"])canvas.addEventListener(type,()=>{state.x=null;});
  canvas.addEventListener("keydown",e=>{if(e.key!=="ArrowLeft"&&e.key!=="ArrowRight")return;e.preventDefault();state.auto=false;state.angle+=e.key==="ArrowRight"?.35:-.35;state.dirty=true;});
  return state;
 });
 const seen=new IntersectionObserver(entries=>entries.forEach(e=>{const s=cards.find(c=>c.canvas===e.target);s.visible=e.isIntersecting;}),{rootMargin:"250px 0px"});
 cards.forEach(c=>seen.observe(c.canvas));
 let last=0,scrolling=0;
 addEventListener("scroll",()=>{scrolling=performance.now()+180;},{passive:true});
 const offset=s=>{const r=s.canvas.getBoundingClientRect();return Math.abs((r.top+r.bottom)/2-innerHeight/2)+Math.abs((r.left+r.right)/2-innerWidth/2)*.1;};
 (function loop(now=0){
  requestAnimationFrame(loop);
  if(now-last<30)return;
  const dt=Math.min(now-last,60);last=now;
  const shown=cards.filter(s=>s.visible);if(!shown.length)return;
  // only the bag nearest the middle turns by itself, and none during a scroll
  const front=now<scrolling?null:shown.filter(s=>s.auto).sort((a,b)=>offset(a)-offset(b))[0];let built=false;
  for(const s of shown){
   if(s!==front&&!s.dirty)continue;
   if(!s.bag){if(built)continue;built=true;s.bag=makeBag(THREE,s.item.id,s.item.colour,s.item.print);s.scene.add(s.bag);}
   if(s===front)s.angle+=dt*.0006;
   s.bag.rotation.y=s.angle;renderer.render(s.scene,camera);
   s.ctx.clearRect(0,0,480,520);s.ctx.drawImage(renderer.domElement,0,0);s.dirty=false;
  }
 })();
}).catch(err=>{console.warn(err);grid.textContent="3D preview is not available on this device.";});
