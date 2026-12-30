(function(){
 const cfg=window.JSBP_CONFIG||{}, login=document.getElementById("login"), dashboard=document.getElementById("dashboard");
 const status=document.getElementById("login-status"), list=document.getElementById("orders-list"), warning=document.getElementById("setup-warning");
 const states=["Pending","Confirmed","Processing","Dispatched","Delivered","Cancelled"];
 const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 const $=id=>document.getElementById(id),KEY="jsbp-admin-token";
 const money=n=>"₹"+(Math.round(n*100)/100).toLocaleString("en-IN",{maximumFractionDigits:2});
 // WhatsApp needs the country code; most customers type only 10 digits
 const waNumber=m=>{const d=String(m).replace(/\D/g,"").replace(/^0+/,"");return d.length===10?"91"+d:d;};
 let orders=[],token="";
 const base=()=>String(cfg.apiBase||"").replace(/\/$/,"");
 function showMessage(msg){status.textContent=msg;}
 async function api(path,options={}){
  const response=await fetch(base()+path,{...options,headers:{"Content-Type":"application/json","Authorization":"Bearer "+token,...(options.headers||{})}});
  const result=await response.json().catch(()=>({error:"Invalid server response"}));
  if(!response.ok)throw new Error(result.error||"Request failed");
  return result;
 }
 async function load(){
  list.innerHTML="<p>Loading orders…</p>";
  try{
   ({orders}=await api("/api/admin/orders"));drawCost();
   document.getElementById("summary").textContent=orders.length+" recent orders";
   if(!orders.length){list.innerHTML="<p>No orders yet.</p>";return;}
   list.innerHTML=orders.map(o=>'<article class="order-card" data-id="'+esc(o.id)+'"><div class="order-meta"><div><h3>'+esc(o.order_number)+'</h3><strong>'+esc(o.customer_name)+'</strong><p>'+esc(o.customer_mobile)+'</p></div><div><strong>'+esc(o.status)+'</strong><p>'+esc(new Date(o.created_at).toLocaleString())+'</p></div></div><p><b>Delivery:</b> '+esc(o.delivery_address)+'</p><p><b>Print text:</b> '+esc(o.print_text||"—")+'</p><ul class="order-items">'+(Array.isArray(o.items)?o.items.map(i=>'<li>'+esc(i.product_name)+' · '+esc(i.colour)+' · '+esc(i.size)+' · Qty '+esc(i.quantity)+'</li>').join(""):"")+'</ul><div class="status-row"><label>Update status<select data-status>'+states.map(s=>'<option '+(s===o.status?'selected':'')+'>'+s+'</option>').join("")+'</select></label><button class="btn" data-save type="button">Save status</button><a class="btn ghost" href="https://wa.me/'+esc(waNumber(o.customer_mobile))+'" target="_blank" rel="noopener">WhatsApp customer</a></div><p class="admin-feedback" role="status"></p></article>').join("");
  }catch(error){list.innerHTML='<p class="danger">'+esc(error.message)+'</p>';}
 }
 // cost = saved figures; before the first save, rates come from the website price the customer saw
 const costOf=o=>({other:0,discount:0,advance:0,expense:0,rates:(o.items||[]).map(i=>Number(i.rate)||0),...(o.cost||{})});
 function sums(o,c){const total=o.items.reduce((t,i,n)=>t+(c.rates[n]||0)*Number(i.quantity),0)+c.other-c.discount;return {total,balance:total-c.advance,profit:total-c.expense};}
 function drawTotals(){
  const t={total:0,advance:0,balance:0,profit:0};
  orders.filter(o=>o.status!=="Cancelled").forEach(o=>{const c=costOf(o),s=sums(o,c);t.total+=s.total;t.advance+=c.advance;t.balance+=s.balance;t.profit+=s.profit;});
  $("cost-totals").innerHTML=[["Total order value",t.total],["Received",t.advance],["Balance to collect",t.balance],["Profit (after your cost)",t.profit]].map(([k,v])=>"<div><span>"+k+"</span><b>"+money(v)+"</b></div>").join("");
 }
 function drawCost(){
  drawTotals();
  const field=(name,label,value)=>'<label>'+label+'<input name="'+name+'" type="number" inputmode="decimal" min="0" max="100000000" step="any" value="'+(value||"")+'" placeholder="0"></label>';
  $("cost-list").innerHTML=orders.length?orders.map(o=>{const c=costOf(o);return '<form class="order-card" data-id="'+esc(o.id)+'"><div class="order-meta"><div><h3>'+esc(o.order_number)+'</h3><strong>'+esc(o.customer_name)+'</strong></div><div><strong>'+esc(o.status)+'</strong><p>'+(o.cost?"Cost saved":"Website estimate, not saved yet")+'</p></div></div>'
   +o.items.map((i,n)=>'<div class="cost-item"><span>'+esc(i.product_name)+' · '+esc(i.colour)+' · '+esc(i.size)+' · '+esc(i.quantity)+' bags</span>'+field("rate","Rate / bag ₹",c.rates[n])+'<output></output></div>').join("")
   +'<div class="cost-extra">'+field("other","Printing / delivery ₹",c.other)+field("discount","Discount ₹",c.discount)+field("advance","Received ₹",c.advance)+field("expense","Your cost ₹",c.expense)+'</div><p class="cost-sum"></p><div class="status-row"><button class="btn">Save cost</button><a class="btn ghost" data-bill target="_blank" rel="noopener">Send bill on WhatsApp</a></div><p class="admin-feedback" role="status"></p></form>';}).join(""):"<p>No orders yet.</p>";
  $("cost-list").querySelectorAll("form").forEach(calc);
 }
 function read(f){const v=n=>Number(f.elements[n].value)||0;return {rates:[...f.querySelectorAll('[name="rate"]')].map(i=>Number(i.value)||0),other:v("other"),discount:v("discount"),advance:v("advance"),expense:v("expense")};}
 function calc(f){
  const o=orders.find(x=>x.id===f.dataset.id),c=read(f),s=sums(o,c);
  f.querySelectorAll("output").forEach((e,n)=>{e.textContent=money(c.rates[n]*Number(o.items[n].quantity));});
  f.querySelector(".cost-sum").innerHTML="Total <b>"+money(s.total)+"</b> Balance <b>"+money(s.balance)+"</b> Profit <b>"+money(s.profit)+"</b>";
  const lines=o.items.map((i,n)=>(n+1)+". "+i.product_name+" - "+i.colour+", "+i.size+": "+i.quantity+" x "+money(c.rates[n])+" = "+money(c.rates[n]*Number(i.quantity)));
  const text=["Jay Shankar Bag Printing","Order: "+o.order_number,...lines,c.other?"Printing / delivery: "+money(c.other):"",c.discount?"Discount: -"+money(c.discount):"","Total: "+money(s.total),"Received: "+money(c.advance),"Balance: "+money(s.balance)].filter(Boolean).join("\n");
  f.querySelector("[data-bill]").href="https://wa.me/"+waNumber(o.customer_mobile)+"?text="+encodeURIComponent(text);
 }
 $("cost-list").addEventListener("input",e=>{const f=e.target.closest("form");calc(f);f.querySelector(".admin-feedback").textContent="Not saved yet.";});
 $("cost-list").addEventListener("submit",async e=>{
  e.preventDefault();const f=e.target,b=f.querySelector("button"),feedback=f.querySelector(".admin-feedback");b.disabled=true;feedback.textContent="Saving…";
  try{const {order}=await api("/api/admin/orders/"+encodeURIComponent(f.dataset.id)+"/cost",{method:"PATCH",body:JSON.stringify(read(f))});orders.find(o=>o.id===order.id).cost=order.cost;drawTotals();f.querySelector(".order-meta p").textContent="Cost saved";feedback.textContent="Cost saved.";}
  catch(error){feedback.textContent="Save failed: "+error.message;}
  finally{b.disabled=false;}
 });
 const TABS={"tab-orders":"orders-list","tab-cost":"cost-panel"};
 for(const id in TABS)$(id).addEventListener("click",()=>{for(const t in TABS){$(t).setAttribute("aria-selected",String(t===id));$(TABS[t]).hidden=t!==id;}});
 login.addEventListener("submit",async e=>{
  e.preventDefault();token=String(new FormData(login).get("token")||"").trim();
  if(!base()){showMessage("Render API URL setup pending. Add the deployed onrender.com URL in backend-config.js.");return;}
  showMessage("Checking admin access…");
  try{await api("/api/admin/orders");login.hidden=true;dashboard.hidden=false;(login.elements.keep.checked?localStorage:sessionStorage).setItem(KEY,token);await load();}
  catch(error){token="";showMessage(error.message);}
 });
 list.addEventListener("click",async e=>{
  const b=e.target.closest("[data-save]");if(!b)return;
  const card=b.closest(".order-card"),feedback=card.querySelector(".admin-feedback");b.disabled=true;
  try{await api("/api/admin/orders/"+encodeURIComponent(card.dataset.id),{method:"PATCH",body:JSON.stringify({status:card.querySelector("[data-status]").value})});feedback.textContent="Order status updated.";await load();}
  catch(error){feedback.textContent="Update failed: "+error.message;}
  finally{b.disabled=false;}
 });
 document.getElementById("refresh").addEventListener("click",load);
 document.getElementById("logout").addEventListener("click",()=>{token="";sessionStorage.removeItem(KEY);localStorage.removeItem(KEY);dashboard.hidden=true;login.hidden=false;login.reset();});
 if(!base()){warning.hidden=false;login.hidden=true;}
 const saved=sessionStorage.getItem(KEY)||localStorage.getItem(KEY);
 if(saved&&base()){token=saved;login.hidden=true;dashboard.hidden=false;load();}
})();
