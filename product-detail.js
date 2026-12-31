const BAG_DETAILS = {
 "d-cut":{name:"D-Cut Bags",desc:"Flat non-woven bags with a punched D-shaped handle. A popular option for garment, medical, gift and retail shops.",uses:"Retail shops, garments, pharmacies and gifts."},
 "u-cut":{name:"U-Cut Bags",desc:"Practical non-woven bags with a U-shaped handle opening. Share your intended use so we can discuss a suitable specification.",uses:"Grocery, vegetable, sweet and everyday shopping."},
 "loop-handle":{name:"Loop Handle Bags",desc:"Non-woven bags with loop-style handles for a neat carry-bag finish. Custom logo and business text printing can be discussed.",uses:"Showrooms, boutiques, events and promotions."},
 "box":{name:"Box Bags",desc:"Gusseted non-woven bags with a box-like shape that can provide extra room for products.",uses:"Boutiques, sweets, gifts and retail packaging."},
 "side-gusset":{name:"Side Gusset Bags",desc:"Non-woven bags with folded side panels to create extra space for wider or bulkier items.",uses:"Bulkier products and retail packaging."},
 "drawstring":{name:"Drawstring Bags",desc:"Non-woven bags with a pull-cord closure, useful when contents need to be gathered or secured.",uses:"Kits, shoes, gifts and event packs."}
};
const params=new URLSearchParams(location.search);
const id=BAG_DETAILS[params.get("id")]?params.get("id"):"d-cut";
const item=BAG_DETAILS[id];
const $=s=>document.getElementById(s);
document.title="Printed "+item.name+" in Ahilyanagar | Jay Shankar Bag Printing";
document.querySelector('meta[name="description"]').content=item.name+": "+item.desc;
{const link=document.createElement("link");link.rel="canonical";link.href="https://gauravpatil35652-afk.github.io/jayshankarbagprinting-/product.html?id="+id;document.head.append(link);}
$("product-title").textContent=item.name;
$("product-heading").textContent=item.name;
$("product-description").textContent=item.desc;
$("product-description-full").textContent=item.desc+" Reusable non-woven material makes it suitable for retail use, promotions and everyday carry.";
$("spec-uses").textContent=item.uses;

const COLOURS={"Milky White":"#f3eee4",White:"#ffffff",Brown:"#9a6846",Red:"#a61b1b",Maroon:"#6d1a24",Orange:"#c2410c",Yellow:"#f2c417",Green:"#14603a",Blue:"#1c3f94",Purple:"#5b2a78",Pink:"#b0205f",Black:"#1b1d22"};
let colour=COLOURS[params.get("colour")]?params.get("colour"):"Milky White";
let logoData="";
window.addEventListener("bagstudio:remove-logo",()=>{logoData="";drawStage();});
let previewSide="front";
let bagRotation=0;
const loop='<path d="M68 72C68 8 132 8 132 72" fill="none" stroke="C" stroke-width="8"/>';
const SHAPES={
 "d-cut":'<path d="M35 40H165L172 215H28Z" fill="C"/><rect x="72" y="58" width="56" height="20" rx="10" fill="#efebe3"/>',
 "u-cut":'<path d="M45 25H72V65Q100 100 128 65V25H155L170 215H30Z" fill="C"/>',
 "loop-handle":loop+'<path d="M35 65H165L175 215H25Z" fill="C"/>',
 "box":loop+'<path d="M35 65H150V215H35Z" fill="C"/><path d="M150 65L178 80V200L150 215Z" fill="C"/><path d="M150 65L178 80V200L150 215Z" fill="#000" opacity=".22"/>',
 "side-gusset":loop+'<path d="M40 65H160V215H40Z" fill="C"/><path d="M40 65L22 78V208L40 215ZM160 65L178 78V208L160 215Z" fill="C"/><path d="M40 65L22 78V208L40 215ZM160 65L178 78V208L160 215Z" fill="#000" opacity=".22"/>',
 "drawstring":'<path d="M45 55Q15 110 35 205M155 55Q185 110 165 205" fill="none" stroke="#6b5b4b" stroke-width="4"/><path d="M45 45Q100 62 155 45L168 215H32Z" fill="C"/>'
};
function bagSvg(type,name,text,logo,side){
 const ink=(name==="White"||name==="Milky White"||name==="Yellow"||name==="Brown")?"#1b1d22":"#ffffff";
 const x=type==="box"?92:100;
 const fit=text.length>10?' textLength="96" lengthAdjust="spacingAndGlyphs"':"";
 const safe=text.replace(/&/g,"&amp;").replace(/</g,"&lt;");
 return '<svg viewBox="0 0 200 236" role="img" aria-label="'+name+' '+BAG_DETAILS[type].name+' illustration"><ellipse cx="100" cy="218" rx="82" ry="7" fill="#000" opacity=".12"/>'+SHAPES[type].replace(/"C"/g,'"'+COLOURS[name]+'"')+(logo?'<image href="'+logo+'" x="72" y="105" width="56" height="34" preserveAspectRatio="xMidYMid meet"/>':'')+'<text x="'+x+'" y="158" text-anchor="middle" font-family="'+(document.getElementById("print-font")?.value||"Arial")+',sans-serif" font-size="15" font-weight="700" fill="'+ink+'"'+fit+'>'+safe+'</text></svg>';
}
function drawStage(){
 $("colour-name").textContent=colour;$("colour-name").dataset.colour=colour;
 $("preview-front").setAttribute("aria-pressed",previewSide==="front");
 $("preview-back").setAttribute("aria-pressed",previewSide==="back");
 if(window.updateBag3D){window.updateBag3D();return;}
 const frontText=$("brand-text").value.trim();
 const text=previewSide==="front"?frontText||"YOUR BRAND":$("back-brand-text").value.trim()||"THANK YOU";
 $("stage").innerHTML=bagSvg(id,colour,text,logoData,previewSide);
 applyBagRotation();
}
$("swatches").innerHTML=Object.keys(COLOURS).map(n=>'<button type="button" data-colour="'+n+'" aria-label="'+n+'" aria-pressed="'+(n===colour)+'" style="--c:'+COLOURS[n]+'"></button>').join("");
$("swatches").addEventListener("click",e=>{
 const b=e.target.closest("button");if(!b)return;
 colour=b.dataset.colour;
 $("swatches").querySelectorAll("button").forEach(x=>x.setAttribute("aria-pressed",x===b));
 drawStage();
});
$("brand-text").addEventListener("input",drawStage);
$("back-brand-text").addEventListener("input",drawStage);
$("preview-front").addEventListener("click",()=>{previewSide="front";drawStage();});
$("preview-back").addEventListener("click",()=>{previewSide="back";drawStage();});
drawStage();

// D-Cut rates per bag at about 1000 bags: [size, GSM, 1 piece, 1000 pieces]. Keep the shop sizes the same as DCUT in store.js.
const DCUT_RATES=[
 ["8 x 10","40–60",null,3],
 ["9 x 12","40–60",4.5,3.25],
 ["10 x 14","40–60",5.5,3.5],
 ["10 x 16","40–60",6,3.9],
 ["12 x 16","50–60",7,4.6],
 ["12 x 18","50–60",7.5,4.8],
 ["14 x 18","40–60",8,6],
 ["14 x 19","50–60",9,6.3],
 ["16 x 20","50–60",11,8.3],
 ["16 x 21","50–60",12,8.9]
];
const sizeKey=s=>String(s).toLowerCase().replace(/[×*]/g,"x").replace(/inch(es)?|in\b|["″\s]/g,"");
const rateFor=size=>id==="d-cut"?DCUT_RATES.find(r=>sizeKey(r[0])===sizeKey(size))?.[3]:undefined;
const rupees=n=>n?"₹"+n.toFixed(2):"—";
function drawRate(){
 const size=detailForm.elements.size.value.trim(),rate=rateFor(size);
 const all=DCUT_RATES.map(r=>r[3]);
 $("pd-rate").textContent=rate?"Approx. "+rupees(rate)+" / bag":id==="d-cut"&&!size?"Approx. "+rupees(Math.min(...all))+"–"+Math.max(...all).toFixed(2)+" / bag":"Price on request";
 $("pd-rate-fine").hidden=id!=="d-cut";
 $("pd-rate-note").textContent=id==="d-cut"&&!size?"Choose a size to see its rate.":"";
}
const marketRates=$("dcut-market-rates");
if(id==="d-cut"){
 marketRates.hidden=false;
 marketRates.innerHTML='<h2>Size-wise market rates</h2><p>Indicative rates per piece, standard non-woven, approx. 40–60 GSM.</p><div class="pd-scroll"><table><thead><tr><th>Size (inch)</th><th>GSM</th><th>1 pc*</th><th>1000 pcs**</th></tr></thead><tbody>'+DCUT_RATES.map(r=>'<tr><td>'+[r[0],r[1],rupees(r[2]),rupees(r[3])].join('</td><td>')+'</td></tr>').join('')+'</tbody></table></div><p class="pd-fine">*Estimated sample or retail rate. **Indicative bulk market reference. Prices vary with fabric, colour, printing, size and supplier; GST and freight may be extra.</p>';
}
$("related").innerHTML=Object.keys(BAG_DETAILS).filter(k=>k!==id).map(k=>'<a href="product.html?id='+k+'"><img data-bag="'+k+'" src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7" alt=""><span>'+BAG_DETAILS[k].name+'</span></a>').join("");

const detailForm=$("detail-form");
$("brand-logo").addEventListener("change",e=>{
 const file=e.target.files&&e.target.files[0];if(!file)return;
 if(!["image/png","image/jpeg","image/webp"].includes(file.type)){$("logo-status").textContent="Please upload a PNG, JPG or WEBP image.";e.target.value="";return;}
 if(file.size>3*1024*1024){$("logo-status").textContent="Please choose a logo under 3 MB.";e.target.value="";return;}
 const reader=new FileReader();
 reader.onload=()=>{logoData=String(reader.result);e.target.dataset.preview=logoData;$("logo-status").textContent="Logo added to your live preview.";drawStage();};
 reader.onerror=()=>{$("logo-status").textContent="Could not read this logo. Please try another file.";};
 reader.readAsDataURL(file);
});
$("size-preset").addEventListener("change",e=>{
 if(e.target.value&&e.target.value!=="Custom size")detailForm.elements.size.value=e.target.value;
 else if(e.target.value==="Custom size")detailForm.elements.size.value="";
 drawRate();
});
detailForm.elements.size.addEventListener("input",drawRate);
if(/^\d{1,2}x\d{1,2}$/.test(params.get("size")||"")){ // size chosen on a shop card
 const size=params.get("size").replace("x"," x "),preset=$("size-preset");
 detailForm.elements.size.value=size;
 const match=[...preset.options].find(o=>sizeKey(o.value)===sizeKey(size));if(match)preset.value=match.value;
}
drawRate();


function readCart(){try{const c=JSON.parse(localStorage.getItem("jsbp-cart"));if(Array.isArray(c))return c;}catch(err){}return [];}
function count(n){document.querySelectorAll(".count").forEach(el=>el.textContent=n);}
count(readCart().length);
detailForm.addEventListener("submit",e=>{
 e.preventDefault();
 const d=new FormData(detailForm),cart=readCart();
 cart.push({id,colour,size:d.get("size").trim(),qty:Math.max(1,Math.floor(Number(d.get("qty")))||1),frontText:$("brand-text").value.trim(),backText:$("back-brand-text").value.trim(),logoUploaded:!!logoData,thumb:window.bagThumb?.(),printInk:window.bagDesign?.()?.ink||$("print-ink")?.value||"auto",printFont:$("print-font")?.value||"Arial",logoSize:Number($("logo-size")?.value)||100,notes:[window.bagDesignNote?.(),d.get("notes").trim()].filter(Boolean).join(" | "),...(rateFor(d.get("size"))?{rate:rateFor(d.get("size"))}:{})});
 try{localStorage.setItem("jsbp-cart",JSON.stringify(cart));}catch(err){$("detail-status").textContent="Could not save the cart. Please use Enquire on WhatsApp.";return;}
 count(cart.length);
 $("detail-status").innerHTML='Added to cart. <a href="cart.html">View cart</a>';
});
$("whatsapp-action").addEventListener("click",()=>{
 const f=detailForm.elements,brand=$("brand-text").value.trim();
 const text="Enquiry: "+item.name+"\nColour: "+colour+"\nSize: "+(f.size.value.trim()||"to discuss")+"\nQuantity: "+f.qty.value+(brand?"\nFront side: "+brand:"")+"\nBack side: "+($("back-brand-text").value.trim()||"No back text specified")+(logoData?"\nLogo selected for preview (please attach it in WhatsApp)":"")+ (window.bagDesignNote?.()?"\n"+window.bagDesignNote().split(" | ").join("\n")+"\nFont: "+$("print-font").selectedOptions[0].value+"\nLogo size: "+$("logo-size").value+"%":"")+(f.notes.value.trim()?"\nNotes: "+f.notes.value.trim():"");
 window.open("https://wa.me/"+BUSINESS.whatsapp+"?text="+encodeURIComponent(text),"_blank");
});
$("share-product").addEventListener("click",()=>{
 if(navigator.share)navigator.share({title:item.name,url:location.href}).catch(()=>{});
 else if(navigator.clipboard)navigator.clipboard.writeText(location.href).then(()=>{$("share-product").textContent="Link copied";});
});
const pinButton=$("check-pincode"),pinInput=$("pincode"),pinStatus=$("delivery-status");
pinButton.addEventListener("click",async()=>{
 const code=pinInput.value.trim();
 if(!/^\d{6}$/.test(code)){
  pinStatus.textContent="Please enter a valid 6-digit PIN code.";
  pinStatus.dataset.state="error";
  return;
 }
 pinButton.disabled=true;
 pinButton.textContent="Checking…";
 pinStatus.textContent="Checking PIN code with India Post…";
 pinStatus.dataset.state="loading";
 try{
  const response=await fetch("https://api.postalpincode.in/pincode/"+encodeURIComponent(code),{headers:{Accept:"application/json"}});
  if(!response.ok)throw new Error("PIN lookup unavailable");
  const result=await response.json(),record=Array.isArray(result)?result[0]:null;
  if(!record||record.Status!=="Success"||!Array.isArray(record.PostOffice)||!record.PostOffice.length){
   pinStatus.textContent="PIN code not found. Please check the 6 digits and try again.";
   pinStatus.dataset.state="error";
   return;
  }
  const office=record.PostOffice[0];
  pinStatus.textContent="PIN verified: "+office.District+", "+office.State+". We will confirm courier service and delivery time on WhatsApp.";
  pinStatus.dataset.state="success";
 }catch(error){
  pinStatus.textContent="PIN lookup is temporarily unavailable. Please try again or contact us on WhatsApp.";
  pinStatus.dataset.state="error";
 }finally{
  pinButton.disabled=false;
  pinButton.textContent="Check";
 }
});


// Finger-first 360-degree product rotation. Drag the rendered bag; no slider or reset button.

let dragStartX=0;
let dragStartRotation=0;
let isDragging=false;
function applyBagRotation(){
 if(window.setBag3DRotation){window.setBag3DRotation(bagRotation);return;}
 const svg=$("stage").querySelector("svg");
 if(svg){svg.style.transform="rotateY("+bagRotation+"deg) rotateX(2deg) translateZ(24px)";svg.style.cursor="grab";svg.style.touchAction="pan-y";}
}
$("stage").addEventListener("pointerdown",e=>{
 if(!e.target.closest("svg"))return;
 isDragging=true;dragStartX=e.clientX;dragStartRotation=bagRotation;
 const svg=$("stage").querySelector("svg");if(svg){svg.setPointerCapture(e.pointerId);svg.style.cursor="grabbing";}
});
$("stage").addEventListener("pointermove",e=>{
 if(!isDragging)return;
 bagRotation=((dragStartRotation+(e.clientX-dragStartX)*0.9)%360+360)%360;
 applyBagRotation();
});
function stopBagDrag(){isDragging=false;const svg=$("stage").querySelector("svg");if(svg)svg.style.cursor="grab";}
$("stage").addEventListener("pointerup",stopBagDrag);
$("stage").addEventListener("pointercancel",stopBagDrag);
$("stage").addEventListener("lostpointercapture",stopBagDrag);

// on phones the name and logo tools open from a button, so the rate and size come first
{const open=document.querySelector(".pd-customizer-open");
 const show=on=>{open.setAttribute("aria-expanded",on);$("customizer").classList.toggle("open",on);};
 open.addEventListener("click",()=>show(open.getAttribute("aria-expanded")!=="true"));
 // the Design tab comes straight here
 const fromTab=()=>{if(location.hash==="#customizer"){show(true);$("customizer").scrollIntoView();}};
 window.addEventListener("hashchange",fromTab);fromTab();}
