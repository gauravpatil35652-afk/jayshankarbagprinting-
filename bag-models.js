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

// OUR SAMPLE PRINT. Change the shop details printed on every example bag here.
const SHOP={name:"जय शंकर",line:"BAG PRINTING",types:"D-CUT  •  U-CUT  •  LOOP  •  BOX",address:"G-16, MIDC, Ahilyanagar",phone:"80100 96795"};
// Sample names only. A customer's own names are printed on the real order.
const WEDDING={top:"॥ श्री गणेशाय नमः ॥",title:"शुभ विवाह",names:["राहुल","प्रिया"],foot:"आपले सहर्ष स्वागत आहे"};
// Free Google Fonts in the style of painted shop boards
const SIGN='"Yatra One","Tiro Devanagari Marathi",serif',BOLD='Anton,Impact,sans-serif',BODY='Mukta,"Noto Sans Devanagari",sans-serif';
// Canvas text needs the web fonts first; a slow network must not block the 3D view.
await Promise.race([new Promise(r=>setTimeout(r,2500)),
 Promise.all([["40px "+SIGN,SHOP.name+WEDDING.title+WEDDING.names],["40px "+BOLD,"ABC 0123"],["700 40px "+BODY,WEDDING.top+WEDDING.foot],["700 40px "+BODY,SHOP.address]].map(f=>document.fonts.load(...f))).catch(()=>{})]);

const spaced=(x,px)=>{if("letterSpacing" in x)x.letterSpacing=px+"px";};

function trishul(x,ink,accent){ // about 100 high, centred on 0, top at 0
 x.fillStyle=ink;x.strokeStyle=ink;x.lineCap="round";x.lineJoin="round";
 x.beginPath();x.moveTo(0,-4);x.bezierCurveTo(13,14,9,30,4,42);x.lineTo(4,100);x.lineTo(-4,100);x.lineTo(-4,42);x.bezierCurveTo(-9,30,-13,14,0,-4);x.fill();
 for(const s of [1,-1]){ // curved side blades
  x.beginPath();x.moveTo(0,50);x.bezierCurveTo(s*22,50,s*27,34,s*22,17);x.lineTo(s*16,20);x.lineTo(s*32,2);x.bezierCurveTo(s*40,30,s*36,60,0,60);x.fill();
 }
 // damru tied below the blades
 x.fillStyle=accent;x.beginPath();x.moveTo(-24,64);x.lineTo(24,86);x.lineTo(24,64);x.lineTo(-24,86);x.closePath();x.fill();
}

function drawShop(x,H,style,cloth,shade){
 // dark print on light cloth, cream print on dark cloth; one colour on mid tones so it stays readable
 const light=shade>.3,mid=light&&shade<.6,ink=light?(mid?"#4d0c10":"#8a1216"):"#fffaf0",accent=light?(mid?ink:"#d9620b"):"#ffd257";
 const top=H*(style==="u-cut"?.365:style==="drawstring"?.185:style.startsWith("d-cut")?.2:.18),k=Math.min(1,(H*.955-top)/470);
 const text=(value,y,font,colour,max=452)=>{x.fillStyle=colour;x.font=font;x.fillText(value,0,y,max);};
 x.save();x.translate(256,top);x.scale(k,k);
 // rays and trishul
 x.strokeStyle=accent;x.lineCap="round";x.lineWidth=3.5;
 for(let i=-5;i<=5;i++){if(!i)continue;const a=i*.27;x.beginPath();x.moveTo(Math.sin(a)*54,62-Math.cos(a)*54);x.lineTo(Math.sin(a)*(i%2?68:76),62-Math.cos(a)*(i%2?68:76));x.stroke();}
 trishul(x,ink,accent);
 // name with a painted outline
 x.font="126px "+SIGN;x.lineJoin="round";x.strokeStyle=accent;x.lineWidth=13;x.strokeText(SHOP.name,0,166,446);
 x.strokeStyle=cloth;x.lineWidth=7;x.strokeText(SHOP.name,0,166,446);
 text(SHOP.name,166,"126px "+SIGN,ink,446);
 // brush swoosh
 x.fillStyle=accent;x.beginPath();x.moveTo(-222,214);x.bezierCurveTo(-120,250,110,250,226,200);x.bezierCurveTo(120,238,-110,236,-222,214);x.fill();
 // ribbon
 x.fillStyle=ink;x.beginPath();x.moveTo(-205,250);x.lineTo(205,250);x.lineTo(188,277);x.lineTo(205,304);x.lineTo(-205,304);x.lineTo(-188,277);x.closePath();x.fill();
 spaced(x,5);text(SHOP.line,279,"38px "+BOLD,cloth,350);
 spaced(x,1);text(SHOP.types,330,"25px "+BOLD,accent);
 spaced(x,0);text(SHOP.address,367,"700 37px "+BODY,ink);
 // phone number in a badge
 x.strokeStyle=ink;x.lineWidth=4;x.beginPath();x.roundRect(-196,394,392,70,35);x.stroke();
 x.save();x.translate(-152,429);x.rotate(-.7);x.strokeStyle=accent;x.lineWidth=10;x.beginPath();x.arc(0,-12,21,.5,Math.PI-.5);x.stroke();
 x.fillStyle=accent;for(const s of [1,-1]){x.beginPath();x.roundRect(s*18-8,-14,16,15,4);x.fill();}x.restore();
 x.translate(26,0);spaced(x,3);text(SHOP.phone,431,"52px "+BOLD,ink,310);spaced(x,0);
 x.restore();
}

function drawWedding(x,H,art){
 const ink="#8a1216",gold="#c47a10",text=(v,px,y,font,colour,max=440)=>{x.fillStyle=colour;x.font=font;x.fillText(v,px,y,max);};
 text(WEDDING.top,256,H*.2,"700 27px "+BODY,gold);
 if(art){ // Ganesh drawing from the first design, recoloured to the print colour
  const g=document.createElement("canvas");g.width=192;g.height=236;const q=g.getContext("2d");
  q.drawImage(art,art.width*.375,art.height*.14,art.width*.25,art.height*.235,0,0,192,236);
  q.globalCompositeOperation="lighten";q.fillStyle=ink;q.fillRect(0,0,192,236);
  x.save();x.globalCompositeOperation="multiply";x.drawImage(g,256-61,H*.235,122,150);x.restore();
 }
 x.lineJoin="round";x.font="104px "+SIGN;x.strokeStyle=gold;x.lineWidth=5;x.strokeText(WEDDING.title,256,H*.585,440);
 text(WEDDING.title,256,H*.585,"104px "+SIGN,ink);
 x.strokeStyle=gold;x.lineWidth=3;for(const s of [1,-1]){x.beginPath();x.moveTo(256+s*26,H*.69);x.lineTo(256+s*190,H*.69);x.stroke();x.beginPath();x.arc(256+s*198,H*.69,6,0,7);x.stroke();}
 x.save();x.translate(256,H*.69);x.rotate(Math.PI/4);x.fillStyle=gold;x.fillRect(-8,-8,16,16);x.restore();
 text(WEDDING.names[0],138,H*.785,"62px "+SIGN,ink,180);text(WEDDING.names[1],374,H*.785,"62px "+SIGN,ink,180);
 x.fillStyle="#c8102e";x.save();x.translate(256,H*.775);x.beginPath();x.moveTo(0,24);x.bezierCurveTo(-46,-8,-22,-34,0,-13);x.bezierCurveTo(22,-34,46,-8,0,24);x.fill();x.restore();
 text(WEDDING.foot,256,H*.895,"700 32px "+BODY,gold);
}

function faceTexture(THREE,style,colour,{lines=[],ink,art,shop,wedding,res=512}){
 const {w,h}=SHAPES[style],c=document.createElement("canvas"),H=Math.round(512*h/w);c.width=res;c.height=Math.round(res*h/w);
 const x=c.getContext("2d");x.scale(res/512,c.height/H);
 x.fillStyle=colour;x.fillRect(0,0,512,H);
 if(art&&!wedding)x.drawImage(art,0,0,512,H);
 // fabric grain
 x.fillStyle="rgba(128,128,128,.10)";for(let i=0;i<H;i+=7)for(let j=(i%14)/2;j<512;j+=7)x.fillRect(j,i,2,2);
 const rgb=new THREE.Color(colour),light=rgb.r*.3+rgb.g*.6+rgb.b*.1>.45;
 x.textAlign="center";x.textBaseline="middle";
 if(wedding)drawWedding(x,H,art);
 else if(shop)drawShop(x,H,style,colour,rgb.r*.3+rgb.g*.6+rgb.b*.1);
 else lines.forEach((text,i)=>{x.fillStyle=i===0&&ink&&!(light&&/^#f{3}(f{3})?$/i.test(ink))?ink:(light?"#22251f":"#fff");x.font="bold "+(i?28:52)+"px Georgia,serif";x.fillText(text,256,H*.54+i*58,450);});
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
 const same=print.shop||print.both,front=faceTexture(THREE,style,colour,print);
 for(const s of [1,-1]){
  const map=s>0||same?front:faceTexture(THREE,style,colour,{lines:print.back||["THANK YOU"],ink:print.ink,res:print.res});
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
