(function(){
 const cfg=window.JSBP_CONFIG||{}, login=document.getElementById("login"), dashboard=document.getElementById("dashboard");
 const status=document.getElementById("login-status"), list=document.getElementById("orders-list"), warning=document.getElementById("setup-warning");
 const states=["Pending","Confirmed","Processing","Dispatched","Delivered","Cancelled"];
 const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 let token="";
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
   const {orders}=await api("/api/admin/orders");
   document.getElementById("summary").textContent=orders.length+" recent orders";
   if(!orders.length){list.innerHTML="<p>No orders yet.</p>";return;}
   list.innerHTML=orders.map(o=>'<article class="order-card" data-id="'+esc(o.id)+'"><div class="order-meta"><div><h3>'+esc(o.order_number)+'</h3><strong>'+esc(o.customer_name)+'</strong><p>'+esc(o.customer_mobile)+'</p></div><div><strong>'+esc(o.status)+'</strong><p>'+esc(new Date(o.created_at).toLocaleString())+'</p></div></div><p><b>Delivery:</b> '+esc(o.delivery_address)+'</p><p><b>Print text:</b> '+esc(o.print_text||"—")+'</p><ul class="order-items">'+(Array.isArray(o.items)?o.items.map(i=>'<li>'+esc(i.product_name)+' · '+esc(i.colour)+' · '+esc(i.size)+' · Qty '+esc(i.quantity)+'</li>').join(""):"")+'</ul><div class="status-row"><label>Update status<select data-status>'+states.map(s=>'<option '+(s===o.status?'selected':'')+'>'+s+'</option>').join("")+'</select></label><button class="btn" data-save type="button">Save status</button><a class="btn ghost" href="https://wa.me/'+esc(String(o.customer_mobile).replace(/\D/g,""))+'" target="_blank" rel="noopener">WhatsApp customer</a></div><p class="admin-feedback" role="status"></p></article>').join("");
  }catch(error){list.innerHTML='<p class="danger">'+esc(error.message)+'</p>';}
 }
 login.addEventListener("submit",async e=>{
  e.preventDefault();token=String(new FormData(login).get("token")||"").trim();
  if(!base()){showMessage("Render API URL setup pending. Add the deployed onrender.com URL in backend-config.js.");return;}
  showMessage("Checking admin access…");
  try{await api("/api/admin/orders");login.hidden=true;dashboard.hidden=false;sessionStorage.setItem("jsbp-admin-token",token);await load();}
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
 document.getElementById("logout").addEventListener("click",()=>{token="";sessionStorage.removeItem("jsbp-admin-token");dashboard.hidden=true;login.hidden=false;login.reset();});
 if(!base()){warning.hidden=false;login.hidden=true;}
 const saved=sessionStorage.getItem("jsbp-admin-token");
 if(saved&&base()){token=saved;login.hidden=true;dashboard.hidden=false;load();}
})();
