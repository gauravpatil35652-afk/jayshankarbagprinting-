// Turns our own 3D models into product photos for every <img data-bag="type" data-colour="Name">.
import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";
import {makeBag,disposeBag,addLights} from "./bag-models.js?v=4";

const COLOURS={"Milky White":"#f1ebdc",White:"#fbfbf8",Brown:"#8b5a2b",Black:"#20252b",Red:"#a91d25",Blue:"#1f479e",Green:"#17663e",Yellow:"#e9b81c",Pink:"#bd2a6b",Orange:"#d0560f",Purple:"#63318a","Custom Colour":"#0f6b66"};
const DEFAULTS={"d-cut":"Red","u-cut":"Green","loop-handle":"Blue",loop:"Blue",box:"Brown","side-gusset":"Milky White",drawstring:"Purple"};
const cache=new Map();let studio;
function photo(type,colour){
 const key=type+colour;if(cache.has(key))return cache.get(key);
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
 const {renderer,scene,camera,shadow,holder}=studio;
 disposeBag(holder);
 const bag=makeBag(THREE,type,COLOURS[colour]||COLOURS[DEFAULTS[type]],{lines:["YOUR LOGO"],back:["THANK YOU"]});
 holder.add(bag);
 shadow.position.y=new THREE.Box3().setFromObject(holder).min.y+.02;
 renderer.render(scene,camera);
 const url=renderer.domElement.toDataURL("image/png");cache.set(key,url);return url;
}
function develop(img){
 const key=img.dataset.bag+"|"+img.dataset.colour;if(img.dataset.done===key)return;
 try{img.src=photo(img.dataset.bag,img.dataset.colour||DEFAULTS[img.dataset.bag]);img.dataset.done=key;}catch(err){console.warn("Bag photo unavailable",err);}
}
// one photo per frame keeps the phone responsive
const queue=new Set();let busy=false;
function pump(){const img=queue.values().next().value;if(!img){busy=false;return;}queue.delete(img);develop(img);requestAnimationFrame(pump);}
function scan(){document.querySelectorAll("img[data-bag]").forEach(i=>{if(i.dataset.done!==i.dataset.bag+"|"+i.dataset.colour)queue.add(i);});if(!busy&&queue.size){busy=true;requestAnimationFrame(pump);}}
new MutationObserver(scan).observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:["data-bag","data-colour"]});
scan();
