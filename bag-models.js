// Shared 3D models for all six bag styles (used by the gallery and the studio).
export const BAG_TYPES=[
 {id:"d-cut",name:"D-Cut",colour:"#b91c1c"},
 {id:"u-cut",name:"U-Cut",colour:"#15803d"},
 {id:"loop",name:"Loop Handle",colour:"#1d4ed8"},
 {id:"box",name:"Box",colour:"#c6a45b"},
 {id:"side-gusset",name:"Side Gusset",colour:"#8b5a2b"},
 {id:"drawstring",name:"Drawstring",colour:"#7c3aed"}
];
// w/h = size, b/t = depth at bottom and top
const SHAPES={"d-cut-w":{w:2.3,h:2.9,b:.8,t:.1},"d-cut":{w:2.3,h:2.9,b:.12,t:.05},"u-cut":{w:2.3,h:2.9,b:.45,t:.06},"loop":{w:2.4,h:2.5,b:.5,t:.3},
 "box":{w:2.2,h:2.4,b:.95,t:.95},"side-gusset":{w:2,h:2.9,b:.8,t:.45},"drawstring":{w:2.2,h:2.7,b:.3,t:.12}};

function faceTexture(THREE,style,colour,{lines=[],ink,art}){
 const {w,h}=SHAPES[style],c=document.createElement("canvas");c.width=512;c.height=Math.round(512*h/w);
 const x=c.getContext("2d"),H=c.height;
 x.fillStyle=colour;x.fillRect(0,0,512,H);
 if(art)x.drawImage(art,0,0,512,H);
 // fabric grain
 x.fillStyle="rgba(128,128,128,.10)";for(let i=0;i<H;i+=7)for(let j=(i%14)/2;j<512;j+=7)x.fillRect(j,i,2,2);
 const rgb=new THREE.Color(colour),light=rgb.r*.3+rgb.g*.6+rgb.b*.1>.45;
 x.textAlign="center";x.textBaseline="middle";
 lines.forEach((text,i)=>{x.fillStyle=i===0&&ink&&!(light&&/^#f{3}(f{3})?$/i.test(ink))?ink:(light?"#22251f":"#fff");x.font="bold "+(i?28:52)+"px Georgia,serif";x.fillText(text,256,H*.54+i*58,450);});
 x.strokeStyle="rgba(128,128,128,.55)";x.lineWidth=3;x.setLineDash([8,6]);x.strokeRect(14,14,484,H-28);
 x.globalCompositeOperation="destination-out";x.fillStyle="#000";x.beginPath();
 if(style.startsWith("d-cut")){x.roundRect(171,48,170,58,29);x.fill();}
 if(style==="u-cut"){x.moveTo(120,0);x.lineTo(120,100);x.bezierCurveTo(120,260,392,260,392,100);x.lineTo(392,0);x.fill();}
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t;
}

let weave;
function weaveMap(THREE){
 if(weave)return weave;
 const c=document.createElement("canvas");c.width=c.height=256;const x=c.getContext("2d");
 x.fillStyle="#808080";x.fillRect(0,0,256,256);
 let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
 for(let i=0;i<256;i+=6)for(let j=0;j<256;j+=6){const v=Math.round(90+rnd()*110);x.fillStyle="rgb("+v+","+v+","+v+")";x.beginPath();x.arc(j+(i%12?3:0),i,2.2,0,7);x.fill();}
 weave=new THREE.CanvasTexture(c);weave.wrapS=weave.wrapT=THREE.RepeatWrapping;weave.repeat.set(2,3);return weave;
}

export function makeBag(THREE,style,colour,print={}){
 if(style==="loop-handle")style="loop";
 const {w,h,b,t}=SHAPES[style],group=new THREE.Group();
 const mat=o=>new THREE.MeshStandardMaterial({roughness:.82,side:THREE.DoubleSide,bumpMap:weaveMap(THREE),bumpScale:1.2,...o});
 const shade=k=>new THREE.Color(colour).multiplyScalar(k);
 const depth=v=>b+(t-b)*v; // v: 0 bottom, 1 top
 const surface=(fn,material,nu=1,nv=12)=>{
  const g=new THREE.PlaneGeometry(1,1,nu,nv),p=g.attributes.position;
  for(let i=0;i<p.count;i++)p.setXYZ(i,...fn(p.getX(i)+.5,p.getY(i)+.5));
  g.computeVertexNormals();group.add(new THREE.Mesh(g,material));
 };
 // front and back panels (cut-outs are transparent in the texture)
 for(const s of [1,-1]){
  const map=faceTexture(THREE,style,colour,s>0||print.both?print:{lines:print.back||["THANK YOU"],ink:print.ink});
  const crease=(u,v)=>(Math.sin(u*11+v*4+s)*Math.sin(v*7)*.018+Math.sin(u*Math.PI)*(1-v)*.05)*Math.sin(u*Math.PI);
  surface((u,v)=>[(u-.5)*w*s,(v-.5)*h,s*(depth(v)/2+crease(u,v))],mat({map,alphaTest:.5}),24,32);
 }
 // side gussets with a centre fold
 const fold=style==="d-cut-w"?.18:style==="side-gusset"?.22:style==="box"?.04:.1;
 for(const s of [1,-1])surface((u,v)=>[s*(w/2-fold*(1-Math.abs(u*2-1))),(v-.5)*h,(u-.5)*depth(v)],mat({color:shade(.8),flatShading:true}),2,64);
 surface((u,v)=>[(u-.5)*w,-h/2+(style==="d-cut-w"?.2*(1-Math.abs(v*2-1)):0),(v-.5)*b],mat({color:shade(.7),flatShading:true}),1,2);
 const tube=(points,r,color)=>group.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p))),48,r,10,false),mat({color})));
 const top=h/2;
 for(const s of [1,-1]){
  const z=s*(t/2+.01);
  if(style==="loop"||style==="box")tube([[-.5,top-.25,z],[-.52,top+.45,z],[0,top+.72,z],[.52,top+.45,z],[.5,top-.25,z]],.065,shade(.85));
  if(style==="drawstring"){
   tube([[-w/2-.12,top-.28,z],[0,top-.33,z],[w/2+.12,top-.28,z]],.035,0xf1ead8);
   tube([[s*(w/2+.12),top-.28,z],[s*(w/2+.3),top-.8,z],[s*(w/2+.08),top-1.35,z]],.035,0xf1ead8);
  }
 }
 group.position.y=style==="loop"||style==="box"?-.25:0;
 return group;
}

export function disposeBag(group){
 while(group.children.length){const o=group.children.pop();if(o.isGroup){disposeBag(o);continue;}o.geometry?.dispose();o.material?.map?.dispose();o.material?.dispose();}
}

export function addLights(THREE,scene){
 scene.add(new THREE.HemisphereLight(0xffffff,0x8a8d7c,2.2));
 const key=new THREE.DirectionalLight(0xfff2d6,1.6);key.position.set(-3,5,6);scene.add(key);
 const rim=new THREE.DirectionalLight(0xffffff,1.1);rim.position.set(4,2,-5);scene.add(rim);
}
