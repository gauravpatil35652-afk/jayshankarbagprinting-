// Bag Studio controls: live preview, reset, logo removal and transparent PNG artwork export.
(()=>{
 const $=id=>document.getElementById(id);
 const front=$("brand-text"),back=$("back-brand-text"),logo=$("brand-logo");
 const size=$("logo-size"),sizeOut=$("logo-size-value");
 const status=$("artwork-status"),logoStatus=$("logo-status");
 const controls=["print-ink","print-font","logo-size"];
 function refresh(){
  if(size&&sizeOut)sizeOut.textContent=size.value+"%";
  if(front&&$("front-count"))$("front-count").textContent=front.value.length;
  if(back&&$("back-count"))$("back-count").textContent=back.value.length;
  if(window.updateBag3D)window.updateBag3D();
 }
 controls.forEach(id=>$(id)?.addEventListener("input",refresh));
 [front,back].forEach(el=>el?.addEventListener("input",refresh));
 $("remove-logo")?.addEventListener("click",()=>{
  if(logo)logo.value="";
  if(logo)delete logo.dataset.preview;
  window.dispatchEvent(new CustomEvent("bagstudio:remove-logo"));
  if($("remove-logo"))$("remove-logo").disabled=true;
  if(logoStatus)logoStatus.textContent="Logo removed. Your text preview is still saved.";
  refresh();
 });
 logo?.addEventListener("change",()=>{
  const has=!!(logo.files&&logo.files[0]);
  if($("remove-logo"))$("remove-logo").disabled=!has;
 });
 $("reset-design")?.addEventListener("click",()=>{
  if(front)front.value="";
  if(back)back.value="THANK YOU";
  if(logo){logo.value="";delete logo.dataset.preview;}
  window.dispatchEvent(new CustomEvent("bagstudio:remove-logo"));
  if($("print-ink"))$("print-ink").value="#ffffff";
  if($("print-font"))$("print-font").value="Arial";
  if(size)size.value="100";
  $("preview-front")?.click();
  if($("remove-logo"))$("remove-logo").disabled=true;
  if(logoStatus)logoStatus.textContent="Studio reset. Add your brand name or logo to begin.";
  if(status)status.textContent="Design reset. Your bag preview is ready.";
  refresh();
 });
 $("download-artwork")?.addEventListener("click",()=>{
  const canvas=document.createElement("canvas");canvas.width=1600;canvas.height=1200;
  const ctx=canvas.getContext("2d");
  const isBack=$("preview-back")?.getAttribute("aria-pressed")==="true";
  const text=(isBack?back?.value:front?.value)?.trim()||(isBack?"THANK YOU":"YOUR BRAND");
  const logoData=logo?.dataset.preview||"";
  const ink=$("print-ink")?.value||"#ffffff";
  const font=$("print-font")?.value||"Arial";
  const scale=(Number(size?.value)||100)/100;
  function finish(img){
   ctx.clearRect(0,0,1600,1200);
   if(img){
    const maxW=460*scale,maxH=330*scale,ratio=Math.min(maxW/img.width,maxH/img.height);
    const w=img.width*ratio,h=img.height*ratio;
    ctx.drawImage(img,(1600-w)/2,250,w,h);
   }
   ctx.fillStyle=ink;ctx.textAlign="center";ctx.textBaseline="middle";
   ctx.font="bold 112px "+font;
   ctx.fillText(text.slice(0,18),800,img?790:600,1450);
   canvas.toBlob(blob=>{
    if(!blob){if(status)status.textContent="PNG export failed. Please try again.";return;}
    const url=URL.createObjectURL(blob),a=document.createElement("a");
    a.download="jay-shankar-"+(isBack?"back":"front")+"-print-artwork.png";
    a.href=url;a.click();setTimeout(()=>URL.revokeObjectURL(url),1500);
    if(status)status.textContent="PNG artwork downloaded. Share this file with the printing team for final approval.";
   },"image/png");
  }
  if(logoData){
   const img=new Image();img.onload=()=>finish(img);
   img.onerror=()=>{if(status)status.textContent="Logo could not be exported. Please upload it again.";};
   img.src=logoData;
  }else finish(null);
 });
 refresh();
})();
