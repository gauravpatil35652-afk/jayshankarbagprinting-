/* Finger and mouse drag rotation for every D-Cut catalogue preview. */
(()=>{
 const figures=document.querySelectorAll("#catalogue .pair figure");
 figures.forEach((figure,index)=>{
  const original=figure.querySelector("svg");
  if(!original)return;
  const viewer=document.createElement("div");
  viewer.className="dcut-rotator";
  viewer.setAttribute("role","img");
  viewer.setAttribute("aria-label",original.getAttribute("aria-label")+"; drag to rotate and view the back");
  const model=document.createElement("div");
  model.className="dcut-rotator-model";
  const front=document.createElement("div");
  front.className="dcut-bag-face dcut-bag-front";
  front.appendChild(original);
  const back=document.createElement("div");
  back.className="dcut-bag-face dcut-bag-back";
  const backSvg=original.cloneNode(true);
  backSvg.setAttribute("aria-hidden","true");
  backSvg.querySelectorAll("text").forEach(node=>{if(node.textContent.trim()==="YOUR LOGO")node.textContent="THANK YOU";});
  back.appendChild(backSvg);
  model.append(front,back);
  viewer.appendChild(model);
  const hint=document.createElement("small");
  hint.className="dcut-drag-hint";
  hint.textContent="Botane firva / Drag to rotate";
  figure.insertBefore(viewer,figure.firstChild);
  figure.insertBefore(hint,viewer.nextSibling);
  let angle=0,lastX=0,dragging=false,moved=false;
  const render=()=>{model.style.transform="rotateY("+angle+"deg)";};
  viewer.addEventListener("pointerdown",event=>{
   if(event.pointerType==="mouse"&&event.button!==0)return;
   dragging=true;moved=false;lastX=event.clientX;
   viewer.classList.add("is-dragging");
   viewer.setPointerCapture(event.pointerId);
   model.style.transition="none";
  });
  viewer.addEventListener("pointermove",event=>{
   if(!dragging)return;
   const dx=event.clientX-lastX;lastX=event.clientX;
   if(Math.abs(dx)>0)moved=true;
   angle=(angle+dx*.85)%360;
   render();
  });
  const finish=event=>{
   if(!dragging)return;
   dragging=false;viewer.classList.remove("is-dragging");
   model.style.transition="transform .18s ease-out";
   try{if(viewer.hasPointerCapture(event.pointerId))viewer.releasePointerCapture(event.pointerId);}catch(_){}
  };
  viewer.addEventListener("pointerup",finish);
  viewer.addEventListener("pointercancel",finish);
  viewer.addEventListener("lostpointercapture",()=>{dragging=false;viewer.classList.remove("is-dragging");});
  viewer.addEventListener("keydown",event=>{
   if(event.key==="ArrowLeft"||event.key==="ArrowRight"){
    event.preventDefault();angle=(angle+(event.key==="ArrowRight"?20:-20))%360;render();
   }
  });
  viewer.tabIndex=0;
  render();
 });
})();