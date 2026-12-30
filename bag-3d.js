// Real 3D bag preview using Three.js. Falls back to the accessible SVG preview if WebGL is unavailable.
import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";

const stage=document.getElementById("stage");
if(stage){
 try{
  const scene=new THREE.Scene();
  scene.background=null; // Keep the premium CSS gradient visible behind the transparent 3D canvas.
  const camera=new THREE.PerspectiveCamera(34,1,.1,100);
  camera.position.set(0,0,8.8);
  const renderer=new THREE.WebGLRenderer({antialias:true,alpha:true});
  renderer.setPixelRatio(Math.min(devicePixelRatio||1,2));
  renderer.outputColorSpace=THREE.SRGBColorSpace;
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  renderer.domElement.setAttribute("aria-label","Interactive 3D bag model. Drag to rotate.");
  renderer.domElement.style.cssText="width:100%;height:390px;display:block;touch-action:pan-y;cursor:grab;outline:none";
  stage.innerHTML="";
  stage.appendChild(renderer.domElement);
  scene.add(new THREE.HemisphereLight(0xffffff,0x71806f,2.1));
  const key=new THREE.DirectionalLight(0xffffff,2.2);key.position.set(-3,5,7);scene.add(key);
  const rim=new THREE.DirectionalLight(0xffffff,1.1);rim.position.set(4,2,-5);scene.add(rim);
  const floor=new THREE.Mesh(new THREE.CircleGeometry(2.05,64),new THREE.MeshBasicMaterial({color:0x9cac9e,transparent:true,opacity:.12}));
  floor.rotation.x=-Math.PI/2;floor.position.y=-1.85;floor.position.z=-.2;scene.add(floor);
  const bag=new THREE.Group();scene.add(bag);
  const bodyMat=new THREE.MeshStandardMaterial({color:"#a61b1b",roughness:.88,metalness:0,side:THREE.DoubleSide});
  const darkMat=new THREE.MeshStandardMaterial({color:0x761414,roughness:.9,side:THREE.DoubleSide});
  const inkMat=new THREE.MeshStandardMaterial({color:0xffffff,roughness:.9,side:THREE.DoubleSide});
  let frontTexture=null,backTexture=null,frontMesh=null,backMesh=null;
  function printTexture(text,logo){
   const c=document.createElement("canvas");c.width=512;c.height=256;
   const ctx=c.getContext("2d");ctx.clearRect(0,0,512,256);
   const ink=document.getElementById("print-ink")?.value||"#ffffff";
   const font=document.getElementById("print-font")?.value||"Arial";
   const scale=(Number(document.getElementById("logo-size")?.value)||100)/100;
   ctx.fillStyle=ink;ctx.textAlign="center";ctx.textBaseline="middle";
   ctx.font="bold 42px "+font;
   if(logo&&logo.startsWith("data:image/")){
    const img=new Image();img.onload=()=>{const w=130*scale,h=78*scale;ctx.drawImage(img,(512-w)/2,25,w,h);ctx.fillText((text||"YOUR BRAND").slice(0,18),256,178,470);texture.needsUpdate=true;};
    img.src=logo;
   }else{ctx.fillText((text||"YOUR BRAND").slice(0,18),256,130,470);}
   const texture=new THREE.CanvasTexture(c);texture.colorSpace=THREE.SRGBColorSpace;return texture;
  }
  function roundedBagShape(){
   const s=new THREE.Shape();s.moveTo(-1.42,1.32);s.lineTo(1.42,1.32);s.lineTo(1.52,-1.55);s.quadraticCurveTo(0,-1.68,-1.52,-1.55);s.closePath();return s;
  }
  function buildBag(){
   while(bag.children.length){const o=bag.children.pop();o.geometry?.dispose();if(o.material!==bodyMat&&o.material!==darkMat&&o.material!==inkMat)o.material?.dispose();}
   const type=new URLSearchParams(location.search).get("id")||"d-cut";
   const shape=roundedBagShape();
   const geo=new THREE.ExtrudeGeometry(shape,{depth:.16,bevelEnabled:true,bevelSegments:3,steps:1,bevelSize:.035,bevelThickness:.035,curveSegments:12});
   geo.translate(0,0,-.08);
   const body=new THREE.Mesh(geo,bodyMat);body.castShadow=true;body.receiveShadow=true;bag.add(body);
   // Side folds give the bag a visible fabric gusset.
   const side=new THREE.Mesh(new THREE.BoxGeometry(.17,2.75,.2),darkMat);side.position.set(1.48,-.1,0);bag.add(side);
   const seamMat=new THREE.MeshStandardMaterial({color:0xffffff,transparent:true,opacity:.28});
   for(const x of [-1.28,1.28]){
    const seam=new THREE.Mesh(new THREE.BoxGeometry(.018,2.62,.012),seamMat);seam.position.set(x,-.08,.105);bag.add(seam);
   }
   const handleMat=new THREE.MeshStandardMaterial({color:0xddd9cf,roughness:.9});
   if(type==="d-cut"||type==="u-cut"){
    const hole=new THREE.Mesh(new THREE.TorusGeometry(.42,.15,16,48,Math.PI),new THREE.MeshBasicMaterial({color:0x8b978d}));
    hole.position.set(0,1.13,.105);hole.rotation.z=Math.PI;bag.add(hole);
    const cut=new THREE.Mesh(new THREE.BoxGeometry(.78,.24,.12),new THREE.MeshBasicMaterial({color:0xe7eee7}));cut.position.set(0,1.05,.12);bag.add(cut);
   }else{
    const curve=new THREE.CatmullRomCurve3([new THREE.Vector3(-.58,1.28,.02),new THREE.Vector3(-.55,2.15,.02),new THREE.Vector3(.55,2.15,.02),new THREE.Vector3(.58,1.28,.02)]);
    const handle=new THREE.Mesh(new THREE.TubeGeometry(curve,48,.075,12,false),handleMat);bag.add(handle);
   }
   frontTexture?.dispose();backTexture?.dispose();
   frontTexture=printTexture(document.getElementById("brand-text")?.value,document.getElementById("brand-logo")?.dataset.preview||"");
   backTexture=printTexture(document.getElementById("back-brand-text")?.value,"");
   const panelGeo=new THREE.PlaneGeometry(2.05,.8);
   frontMesh=new THREE.Mesh(panelGeo,new THREE.MeshBasicMaterial({map:frontTexture,transparent:true,side:THREE.DoubleSide,depthWrite:false}));
   frontMesh.position.set(0,-.05,.115);bag.add(frontMesh);
   backMesh=new THREE.Mesh(panelGeo,new THREE.MeshBasicMaterial({map:backTexture,transparent:true,side:THREE.DoubleSide,depthWrite:false}));
   backMesh.position.set(0,-.05,-.115);backMesh.rotation.y=Math.PI;bag.add(backMesh);
   const typeLabel=document.getElementById("product-heading")?.textContent||"NON-WOVEN";
   const labelCanvas=document.createElement("canvas");labelCanvas.width=512;labelCanvas.height=80;
   const lctx=labelCanvas.getContext("2d");lctx.fillStyle="#ffffff";lctx.font="bold 26px Arial";lctx.textAlign="center";lctx.fillText(typeLabel.toUpperCase(),256,48,500);
   const labelTex=new THREE.CanvasTexture(labelCanvas);labelTex.colorSpace=THREE.SRGBColorSpace;
   const label=new THREE.Mesh(new THREE.PlaneGeometry(1.9,.28),new THREE.MeshBasicMaterial({map:labelTex,transparent:true}));label.position.set(0,-.72,.12);bag.add(label);
  }
  buildBag();
  let rotation=0,drag=false,startX=0,startRot=0;
  function resize(){const w=stage.clientWidth||500,h=Math.max(300,Math.min(430,stage.clientHeight||390));renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();}
  const ro=new ResizeObserver(resize);ro.observe(stage);resize();
  function render(){renderer.render(scene,camera);requestAnimationFrame(render);}render();
  function update(){
   const c=document.getElementById("colour-name")?.textContent||"Red";
   const colors={Red:"#a61b1b",Maroon:"#6d1a24",Orange:"#c2410c",Yellow:"#f2c417",Green:"#14603a",Blue:"#1c3f94",Purple:"#5b2a78",Pink:"#b0205f",Black:"#1b1d22",White:"#ffffff"};
   bodyMat.color.set(colors[c]||colors.Red);
   const front=document.getElementById("brand-text")?.value||"YOUR BRAND";
   const back=document.getElementById("back-brand-text")?.value||"THANK YOU";
   frontTexture?.dispose();backTexture?.dispose();
   frontTexture=printTexture(front,document.getElementById("brand-logo")?.dataset.preview||"");
   backTexture=printTexture(back,"");
   frontMesh.material.map=frontTexture;frontMesh.material.needsUpdate=true;
   backMesh.material.map=backTexture;backMesh.material.needsUpdate=true;
   const side=document.getElementById("preview-back")?.getAttribute("aria-pressed")==="true";
   bag.rotation.y=rotation+(side?Math.PI:0);
  }
  window.updateBag3D=update;
  window.setBag3DRotation=v=>{rotation=THREE.MathUtils.degToRad(Number(v)||0);update();};
  function down(e){drag=true;startX=e.clientX;startRot=rotation;renderer.domElement.setPointerCapture(e.pointerId);renderer.domElement.style.cursor="grabbing";}
  function move(e){if(!drag)return;rotation=startRot+(e.clientX-startX)*.012;rotation=(rotation%(Math.PI*2)+Math.PI*2)%(Math.PI*2);update();const slider=document.getElementById("bag-rotation");if(slider)slider.value=String(Math.round(rotation*180/Math.PI)%360);const angle=document.getElementById("rotate-angle");if(angle)angle.textContent=(Math.round(rotation*180/Math.PI)%360)+"°";}
  function up(){drag=false;renderer.domElement.style.cursor="grab";}
  renderer.domElement.addEventListener("pointerdown",down);renderer.domElement.addEventListener("pointermove",move);renderer.domElement.addEventListener("pointerup",up);renderer.domElement.addEventListener("pointercancel",up);
  update();
 }catch(err){console.warn("3D preview unavailable; using SVG preview.",err);}
}
