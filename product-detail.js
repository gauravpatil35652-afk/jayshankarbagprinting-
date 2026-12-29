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
document.getElementById("quote-link").href="contact.html?bag="+encodeURIComponent(item.name);
const form=document.getElementById("detail-form");
form.addEventListener("submit",e=>{
 e.preventDefault();
 const d=new FormData(form),key="jsbp-cart";
 let cart=[];try{const old=JSON.parse(localStorage.getItem(key));if(Array.isArray(old))cart=old;}catch(err){}
 cart.push({id,colour:d.get("colour"),size:d.get("size").trim(),qty:Math.max(1,Number(d.get("qty"))||1),notes:d.get("notes").trim()});
 try{localStorage.setItem(key,JSON.stringify(cart));}catch(err){}
 document.querySelectorAll(".count").forEach(el=>el.textContent=cart.length);
 document.getElementById("detail-status").textContent="Added to cart. You can review your bag requirements in the cart.";
});
document.querySelectorAll(".count").forEach(el=>{try{const c=JSON.parse(localStorage.getItem("jsbp-cart")||"[]");el.textContent=Array.isArray(c)?c.length:0;}catch(err){el.textContent="0";}});
