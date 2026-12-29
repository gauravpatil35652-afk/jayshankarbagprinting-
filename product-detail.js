const BAG_DETAILS = {
 "d-cut":{name:"D-Cut Bags",desc:"Flat non-woven bags with a punched D-shaped handle. A popular option for garment, medical, gift and retail shops.",uses:"Retail shops, garments, pharmacies and gifts."},
 "u-cut":{name:"U-Cut Bags",desc:"Practical non-woven bags with a U-shaped handle opening. Share your intended use so we can discuss a suitable specification.",uses:"Grocery, vegetable, sweet and everyday shopping."},
 "loop-handle":{name:"Loop Handle Bags",desc:"Non-woven bags with loop-style handles for a neat carry-bag finish. Custom logo and business text printing can be discussed.",uses:"Showrooms, boutiques, events and promotions."},
 "box":{name:"Box Bags",desc:"Gusseted non-woven bags with a box-like shape that can provide extra room for products.",uses:"Boutiques, sweets, gifts and retail packaging."},
 "side-gusset":{name:"Side Gusset Bags",desc:"Non-woven bags with folded side panels to create extra space for wider or bulkier items.",uses:"Bulkier products and retail packaging."},
 "drawstring":{name:"Drawstring Bags",desc:"Non-woven bags with a pull-cord closure, useful when contents need to be gathered or secured.",uses:"Kits, shoes, gifts and event packs."}
};
const params=new URLSearchParams(location.search);
const id=params.get("id")||"d-cut";
const item=BAG_DETAILS[id]||BAG_DETAILS["d-cut"];
document.title=item.name+" | Jay Shankar Bag Printing";
document.getElementById("product-title").textContent=item.name;
document.getElementById("product-heading").textContent=item.name;
document.getElementById("product-intro").textContent="Custom printed non-woven bag — share your requirements for a quotation.";
document.getElementById("product-description").textContent=item.desc+" Suitable for: "+item.uses;
document.getElementById("product-image").src="images/"+id+".svg";
document.getElementById("product-image").alt=item.name;
document.getElementById("product-thumb").src="images/"+id+".svg";
document.getElementById("product-thumb").alt=item.name;
document.getElementById("product-description-full").textContent=item.desc+" Reusable and recyclable non-woven material makes it suitable for regular retail use, promotions and everyday carry.";
const marketRates=document.getElementById("dcut-market-rates");
if(marketRates && id==="d-cut"){
 const rows=[
  ["9 x 12","40–60","₹4.50","₹2.50"],
  ["10 x 14","40–60","₹5.50","₹3.00"],
  ["10 x 16","40–60","₹6.00","₹3.50"],
  ["12 x 16","50–60","₹7.00","₹4.30"],
  ["12 x 18","50–60","₹7.50","₹4.50"],
  ["14 x 18","40–60","₹8.00","₹4.50"],
  ["14 x 19","50–60","₹9.00","₹5.00"],
  ["16 x 20","50–60","₹11.00","₹6.50"],
  ["16 x 21","50–60","₹12.00","₹7.00"]
 ];
 marketRates.hidden=false;
 marketRates.innerHTML='<h3>D-Cut Bag – Size-wise Market Rates</h3><p class="market-note">Indicative rates per piece • standard non-woven • approx. 40–60 GSM</p><div class="scroll"><table><thead><tr><th>Size (inch)</th><th>GSM</th><th>1 pc*</th><th>1000 pcs**</th></tr></thead><tbody>'+rows.map(r=>'<tr><td>'+r[0]+'</td><td>'+r[1]+'</td><td>'+r[2]+'</td><td>'+r[3]+'</td></tr>').join('')+'</tbody></table></div><p class="market-note">*1 pc is an estimated sample/retail rate. **1000 pcs is an indicative bulk market reference. Prices vary by fabric quality, colour, printing, exact size and supplier; GST/freight may be extra. Confirm before order.</p>';
}
const quoteLink=document.getElementById("quote-link");
if(quoteLink) quoteLink.href="contact.html?bag="+encodeURIComponent(item.name);
const shareButton=document.getElementById("share-product");
if(shareButton){
 shareButton.addEventListener("click",()=>{
  if(navigator.share) navigator.share({title:item.name,text:"View "+item.name+" from Jay Shankar Bag Printing",url:location.href}).catch(()=>{});
  else if(navigator.clipboard) navigator.clipboard.writeText(location.href).then(()=>{shareButton.textContent="Link copied";});
 });
}
const pincode=document.getElementById("pincode");
const deliveryStatus=document.getElementById("delivery-status");
document.getElementById("check-pincode").addEventListener("click",()=>{
 const code=pincode.value.trim();
 if(!/^\d{6}$/.test(code)){deliveryStatus.textContent="Please enter a valid 6-digit PIN code.";return;}
 deliveryStatus.textContent="Delivery options available for "+code+". Delivery in approximately 10 days.";
});
document.getElementById("whatsapp-action").addEventListener("click",()=>{
 const text="I want to see "+item.name+" with my logo.";
 window.open("https://wa.me/"+BUSINESS.whatsapp+"?text="+encodeURIComponent(text),"_blank");
});
document.getElementById("detail-cart").addEventListener("click",()=>{
 const key="jsbp-cart";
 let cart=[];try{const old=JSON.parse(localStorage.getItem(key));if(Array.isArray(old))cart=old;}catch(err){}
 const gsm=document.querySelector('input[name="gsm"]:checked');
 cart.push({id,colour:"Custom",size:"As discussed",qty:3500,gsm:gsm?gsm.value:"60"});
 try{localStorage.setItem(key,JSON.stringify(cart));}catch(err){}
 document.querySelectorAll(".count").forEach(el=>el.textContent=cart.length);
 document.getElementById("detail-status").textContent="Added to shortlist.";
});
const detailForm=document.getElementById("detail-form");
detailForm.addEventListener("submit",e=>{
 e.preventDefault();
 const d=new FormData(detailForm),key="jsbp-cart";
 let cart=[];try{const old=JSON.parse(localStorage.getItem(key));if(Array.isArray(old))cart=old;}catch(err){}
 cart.push({id,colour:d.get("colour"),size:d.get("size").trim(),qty:Math.max(1,Number(d.get("qty"))||1),notes:d.get("notes").trim()});
 try{localStorage.setItem(key,JSON.stringify(cart));}catch(err){}
 document.querySelectorAll(".count").forEach(el=>el.textContent=cart.length);
 document.getElementById("detail-status").textContent="Added to cart. You can review your bag requirements in the cart.";
});
document.querySelectorAll(".count").forEach(el=>{try{const c=JSON.parse(localStorage.getItem("jsbp-cart")||"[]");el.textContent=Array.isArray(c)?c.length:0;}catch(err){el.textContent="0";}});
