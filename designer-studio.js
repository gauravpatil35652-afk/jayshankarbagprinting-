// Customer artwork studio: live 3D refresh and print-ready transparent PNG export.
(()=>{
 const $=id=>document.getElementById(id);
 const controls=["print-ink","print-font","logo-size"];
 function refresh(){
  const size=$("logo-size"),out=$("logo-size-value");
  if(size&&out)out.textContent=size.value+"%";
  if(window.updateBag3D)window.updateBag3D();
 }
 controls.forEach(id=>$(id)?.addEventListener("input",refresh));
 $("download-artwork")?.addEventListener("click",()=>{
  const status=$("artwork-status");
  const canvas=document.createElement("canvas");canvas.width=1600;canvas.height=1200;
  const ctx=canvas.getContext("2d");
  const text=$("preview-back")?.getAttribute("aria-pressed")==="true"?$("back-brand-text").value.trim():$("brand-text").value.trim();
  const logo=$("brand-logo")?.dataset.preview||"";
  const ink=$("print-ink")?.value||"#ffffff";
  const font=$("print-font")?.value||"Arial";
  const scale=(Number($("logo-size")?.value)||100)/100;
  function finish(img){
   ctx.clearRect(0,0,1600,1200);
   if(img){
    const maxW=420*scale,maxH=300*scale,ratio=Math.min(maxW/img.width,maxH/img.height);
    const w=img.width*ratio,h=img.height*ratio;
    ctx.drawImage(img,(1600-w)/2,270,w,h);
   }
   ctx.fillStyle=ink;ctx.textAlign="center";ctx.textBaseline="middle";
   ctx.font="bold 112px "+font;
   ctx.fillText((text||"YOUR BRAND").slice(0,18),800,img?780:600,1450);
   const a=document.createElement("a");
   const side=$("preview-back")?.getAttribute("aria-pressed")==="true"?"back":"front";
   a.download="jay-shankar-"+side+"-print-artwork.png";
   a.href=canvas.toDataURL("image/png");a.click();
   if(status)status.textContent="PNG artwork exported. Share this file with the printing team for final artwork approval.";
  }
  if(logo){
   const img=new Image();img.onload=()=>finish(img);img.onerror=()=>{if(status)status.textContent="Logo could not be added to the PNG. Please upload it again.";};img.src=logo;
  }else finish(null);
 });
})();
