import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";
const $=id=>document.getElementById(id);
const stage=$("lc-stage"), status=$("modelStatus");
let renderer,scene,camera,bag,bodyMat,frontMesh,backMesh,rotation=0,dragging=false,startX=0,startRotation=0,showBack=false;
const colours={};
function makePrintTexture(text){
 const canvas=document.createElement("canvas");canvas.width=512;canvas.height=256;const ctx=canvas.getContext("2d");
 ctx.clearRect(0,0,512,256);ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillStyle="#fff";
 const mode=$("printStyle").value;ctx.font="bold "+(mode==="Multi Colour"?"48":"54")+"px Georgia,serif";
 if(mode==="Multi Colour"){ctx.fillStyle="#d8b86e";ctx.fillText((text||"YOUR LOGO").toUpperCase().slice(0,20),256,115,470);ctx.fillStyle="#fff";ctx.font="bold 23px Arial";ctx.fillText("CUSTOM PRINT",256,166,460);}
 else if(mode==="2 Colour"){ctx.fillStyle="#e5c77d";ctx.fillText((text||"YOUR LOGO").toUpperCase().slice(0,20),256,120,470);ctx.fillStyle="#fff";ctx.font="bold 20px Arial";ctx.fillText("YOUR BRAND",256,170,450);}
 else ctx.fillText((text||"YOUR LOGO").toUpperCase().slice(0,20),256,132,470);
 const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;return texture;
}
function disposeGroup(group){while(group.children.length){const o=group.children.pop();o.geometry?.dispose();if(o.material){if(Array.isArray(o.material))o.material.forEach(m=>m.dispose());else o.material.dispose();}}}
function buildBag(){
 disposeGroup(bag);
 const style=$("bagStyle").value, colour=$("bagColour").value;
 bodyMat=new THREE.MeshStandardMaterial({color:colour,roughness:.88,metalness:0,side:THREE.DoubleSide});
 const sideMat=new THREE.MeshStandardMaterial({color:new THREE.Color(colour).multiplyScalar(.78),roughness:.95,side:THREE.DoubleSide});
 const shape=new THREE.Shape();shape.moveTo(-1.25,1.25);shape.lineTo(1.25,1.25);shape.lineTo(1.35,-1.48);shape.quadraticCurveTo(0,-1.58,-1.35,-1.48);shape.closePath();
 if(style==="d-cut"||style==="u-cut"){const hole=new THREE.Path();hole.absellipse(0,1.08,.38,.22,0,Math.PI*2,true,0);shape.holes.push(hole);}
 const depth=style==="box"?.42:.16;
 const geometry=new THREE.ExtrudeGeometry(shape,{depth,bevelEnabled:true,bevelSegments:3,steps:1,bevelSize:.035,bevelThickness:.025,curveSegments:32});
 geometry.translate(0,0,-depth/2);
 const body=new THREE.Mesh(geometry,bodyMat);body.castShadow=true;bag.add(body);
 const gusset=new THREE.Mesh(new THREE.BoxGeometry(.14,2.58,depth+.04),sideMat);gusset.position.set(1.31,-.08,0);bag.add(gusset);
 const bottom=new THREE.Mesh(new THREE.BoxGeometry(2.55,.08,depth+.05),sideMat);bottom.position.set(0,-1.48,0);bag.add(bottom);
 const seamMat=new THREE.MeshStandardMaterial({color:0xffffff,transparent:true,opacity:.25});
 for(const x of [-1.18,1.18]){const seam=new THREE.Mesh(new THREE.BoxGeometry(.018,2.45,.012),seamMat);seam.position.set(x,-.06,depth/2+.012);bag.add(seam);}
 const handleMat=new THREE.MeshStandardMaterial({color:new THREE.Color(colour).multiplyScalar(.88),roughness:.9});
 if(style==="loop"){
  const curve=new THREE.CatmullRomCurve3([new THREE.Vector3(-.56,1.22,0),new THREE.Vector3(-.6,2.05,0),new THREE.Vector3(.6,2.05,0),new THREE.Vector3(.56,1.22,0)]);
  bag.add(new THREE.Mesh(new THREE.TubeGeometry(curve,48,.09,12,false),handleMat));
 }else if(style==="u-cut"){
  const curve=new THREE.CatmullRomCurve3([new THREE.Vector3(-.38,1.25,depth/2),new THREE.Vector3(-.38,1.0,depth/2),new THREE.Vector3(0,.82,depth/2),new THREE.Vector3(.38,1.0,depth/2),new THREE.Vector3(.38,1.25,depth/2)]);
  bag.add(new THREE.Mesh(new THREE.TubeGeometry(curve,32,.045,8,false),new THREE.MeshStandardMaterial({color:0x8e9a8e})));
 }
 const printTex=makePrintTexture($("brandText").value);
 const panel=new THREE.PlaneGeometry(1.85,.78);
 frontMesh=new THREE.Mesh(panel,new THREE.MeshBasicMaterial({map:printTex,transparent:true,side:THREE.DoubleSide,depthWrite:false}));
 frontMesh.position.set(0,-.05,depth/2+.025);bag.add(frontMesh);
 const backTex=makePrintTexture("THANK YOU");
 backMesh=new THREE.Mesh(new THREE.PlaneGeometry(1.85,.78),new THREE.MeshBasicMaterial({map:backTex,transparent:true,side:THREE.DoubleSide,depthWrite:false}));
 backMesh.position.set(0,-.05,-depth/2-.025);backMesh.rotation.y=Math.PI;bag.add(backMesh);
 bag.rotation.y=rotation+(showBack?Math.PI:0);
}
function refresh(){
 if(!renderer)return;
 const oldFront=frontMesh?.material.map,oldBack=backMesh?.material.map;
 const a=makePrintTexture($("brandText").value),b=makePrintTexture("THANK YOU");
 frontMesh.material.map=a;frontMesh.material.needsUpdate=true;backMesh.material.map=b;backMesh.material.needsUpdate=true;
 oldFront?.dispose();oldBack?.dispose();bodyMat.color.set($("bagColour").value);
 const sizeScale={"8 × 10 inch":[.74,.72],"9 × 12 inch":[.80,.82],"10 × 14 inch":[.88,.91],"12 × 16 inch":[1,1],"14 × 19 inch":[1.08,1.10],"16 × 21 inch":[1.14,1.18]};
 const scale=sizeScale[$("bagSize").value]||[1,1];bag.scale.set(scale[0],scale[1],1);
 $("configSummary").textContent=$("bagStyle").selectedOptions[0].text+" · "+$("bagSize").value+" · "+$("bagGsm").value;
}
function resize(){if(!renderer)return;const w=stage.clientWidth,h=stage.clientHeight;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();}
function updateRotation(deg){rotation=THREE.MathUtils.degToRad(Number(deg)||0);bag.rotation.y=rotation+(showBack?Math.PI:0);$("rotateValue").textContent=Math.round(Number(deg)||0)+"°";}
try{
 scene=new THREE.Scene();camera=new THREE.PerspectiveCamera(34,1,.1,100);camera.position.set(0,0,7.8);
 renderer=new THREE.WebGLRenderer({antialias:true,alpha:true});renderer.setPixelRatio(Math.min(devicePixelRatio||1,2));renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.shadowMap.enabled=true;renderer.setClearColor(0x000000,0);
 stage.prepend(renderer.domElement);renderer.domElement.setAttribute("aria-label","Interactive 3D bag preview. Drag to rotate.");renderer.domElement.style.cssText="position:absolute;inset:0;width:100%;height:100%;touch-action:pan-y;cursor:grab";
 scene.add(new THREE.HemisphereLight(0xffffff,0x77806c,2.0));
 const key=new THREE.DirectionalLight(0xfff2d6,2.4);key.position.set(-3,5,6);scene.add(key);
 const rim=new THREE.DirectionalLight(0xffffff,1.5);rim.position.set(4,2,-4);scene.add(rim);
 const ground=new THREE.Mesh(new THREE.CircleGeometry(2.2,64),new THREE.MeshBasicMaterial({color:0x9c9a87,transparent:true,opacity:.16}));ground.rotation.x=-Math.PI/2;ground.position.set(0,-1.7,0);scene.add(ground);
 bag=new THREE.Group();scene.add(bag);buildBag();resize();new ResizeObserver(resize).observe(stage);
 function animate(){requestAnimationFrame(animate);renderer.render(scene,camera)}animate();
 status.textContent="3D preview ready · Drag the bag to rotate.";
 const canvas=renderer.domElement;
 canvas.addEventListener("pointerdown",e=>{dragging=true;startX=e.clientX;startRotation=rotation;canvas.setPointerCapture(e.pointerId);canvas.style.cursor="grabbing"});
 canvas.addEventListener("pointermove",e=>{if(!dragging)return;const deg=((THREE.MathUtils.radToDeg(startRotation)+(e.clientX-startX)*.65)%360+360)%360;$("rotateSlider").value=deg;updateRotation(deg)});
 const stop=()=>{dragging=false;canvas.style.cursor="grab"};canvas.addEventListener("pointerup",stop);canvas.addEventListener("pointercancel",stop);
}catch(err){status.textContent="3D preview is unavailable on this device. Showing a product preview instead.";console.warn(err)}
["bagStyle","bagColour"].forEach(id=>$(id).addEventListener("change",()=>{if(renderer){buildBag();refresh()}}));
["bagSize","bagGsm","printStyle"].forEach(id=>$(id).addEventListener("change",refresh));
$("brandText").addEventListener("input",refresh);
$("rotateSlider").addEventListener("input",e=>updateRotation(e.target.value));
$("turnBack").addEventListener("click",()=>{showBack=!showBack;bag.rotation.y=rotation+(showBack?Math.PI:0);$("viewLabel").textContent=showBack?"BACK VIEW":"FRONT VIEW";$("turnBack").textContent=showBack?"Front view":"Back view"});
$("resetView").addEventListener("click",()=>{$("rotateSlider").value=0;showBack=false;$("viewLabel").textContent="FRONT VIEW";$("turnBack").textContent="Back view";updateRotation(0)});
function quote(){
 const msg=["Hello Jay Shankar Bag Printing, I would like a quotation for a custom bag.","Bag style: "+$("bagStyle").selectedOptions[0].text,"Size: "+$("bagSize").value,"GSM: "+$("bagGsm").value,"Base colour: "+$("bagColour").selectedOptions[0].text,"Printing: "+$("printStyle").value,"Brand text: "+$("brandText").value,"Quantity: "+($("bagQty").value||"Please advise")].join("\n");
 window.open("https://wa.me/918010096795?text="+encodeURIComponent(msg),"_blank","noopener");
}
$("quoteNow").addEventListener("click",quote);$("finalQuote").addEventListener("click",quote);
$("printCatalogue").addEventListener("click",()=>window.print());
