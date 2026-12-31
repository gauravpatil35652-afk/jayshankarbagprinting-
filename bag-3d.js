// Bag Studio 3D preview on the product page. Uses the same realistic models as the catalogue.
import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";
import {makeBag,disposeBag,addLights} from "./bag-models.js?v=7";

const stage=document.getElementById("stage");
const $=id=>document.getElementById(id);
const COLOURS={Red:"#a61b1b",Maroon:"#6d1a24",Orange:"#c2410c",Yellow:"#f2c417",Green:"#14603a",Blue:"#1c3f94",Purple:"#5b2a78",Pink:"#b0205f",Black:"#1b1d22",White:"#ffffff","Milky White":"#f4f0e5",Brown:"#8b5a2b"};
if(stage){try{
 const renderer=new THREE.WebGLRenderer({antialias:true,alpha:true});
 renderer.setPixelRatio(Math.min(devicePixelRatio||1,2));renderer.outputColorSpace=THREE.SRGBColorSpace;
 const el=renderer.domElement;el.setAttribute("aria-label","Interactive 3D bag. Drag to rotate.");
 el.style.cssText="width:100%;height:390px;display:block;touch-action:pan-y;cursor:grab";
 const scene=new THREE.Scene();addLights(THREE,scene);
 const camera=new THREE.PerspectiveCamera(34,1,.1,100);camera.position.set(0,.3,8);camera.lookAt(0,0,0);
 const holder=new THREE.Group();scene.add(holder);
 let angle=-.4,x=null,logo=null,logoSrc="";
 const draw=()=>{holder.rotation.y=angle+($("preview-back")?.getAttribute("aria-pressed")==="true"?Math.PI:0);renderer.render(scene,camera);};
 const update=()=>{
  const src=$("brand-logo")?.dataset.preview||"";
  if(src!==logoSrc){logoSrc=src;logo=null;if(src){const img=new Image();img.onload=()=>{logo=img;update();};img.src=src;}}
  const colour=COLOURS[$("colour-name")?.dataset.colour]||"#a61b1b";
  let art=null;
  if(logo){art=document.createElement("canvas");art.width=512;art.height=640;const k=Math.min(220/logo.width,180/logo.height);art.getContext("2d").drawImage(logo,256-logo.width*k/2,230-logo.height*k/2,logo.width*k,logo.height*k);}
  disposeBag(holder);
  holder.add(makeBag(THREE,new URLSearchParams(location.search).get("id")||"d-cut",colour,{res:1024,shop:!logo&&!$("brand-text")?.value.trim(),art,ink:$("print-ink")?.value,lines:[$("brand-text")?.value||"YOUR BRAND"],back:[$("back-brand-text")?.value||"THANK YOU"]}));
  draw();
 };
 const resize=()=>{const w=stage.clientWidth||360;renderer.setSize(w,390,false);camera.aspect=w/390;camera.updateProjectionMatrix();draw();};
 stage.innerHTML="";stage.appendChild(el);
 window.updateBag3D=update;
 window.setBag3DRotation=v=>{angle=(Number(v)||0)*Math.PI/180;draw();};
 el.addEventListener("pointerdown",e=>{x=e.clientX;el.setPointerCapture(e.pointerId);});
 el.addEventListener("pointermove",e=>{if(x===null)return;angle+=(e.clientX-x)*.012;x=e.clientX;draw();});
 for(const t of ["pointerup","pointercancel","lostpointercapture"])el.addEventListener(t,()=>{x=null;});
 for(const id of ["print-ink","print-font","logo-size"])$(id)?.addEventListener("input",update);
 new ResizeObserver(resize).observe(stage);resize();update();
}catch(err){console.warn("3D preview unavailable.",err);}}
