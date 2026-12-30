(function(){
 const cfg=window.JSBP_SUPABASE||{}, warning=document.getElementById("setup-warning");
 const login=document.getElementById("login"), dashboard=document.getElementById("dashboard");
 const status=document.getElementById("login-status"), list=document.getElementById("orders-list");
 if(!cfg.url||!cfg.anonKey||!window.supabase){warning.hidden=false;login.hidden=true;return;}
 const db=window.supabase.createClient(cfg.url,cfg.anonKey);
 const states=["Pending","Confirmed","Processing","Dispatched","Delivered","Cancelled"];
 const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 function showMessage(msg){status.textContent=msg;}
 async function load(){
  list.innerHTML="<p>Loading orders…</p>";
  const {data,error}=await db.from("orders").select("*").order("created_at",{ascending:false}).limit(200);
  if(error){list.innerHTML='<p class="danger">Could not load orders: '+esc(error.message)+'</p>';return;}
  document.getElementById("summary").textContent=data.length+" recent orders";
  if(!data.length){list.innerHTML="<p>No orders yet.</p>";return;}
  list.innerHTML=data.map(o=>'<article class="order-card" data-id="'+esc(o.id)+'"><div class="order-meta"><div><h3>'+esc(o.order_number)+'</h3><strong>'+esc(o.customer_name)+'</strong><p>'+esc(o.customer_mobile)+'</p></div><div><strong>'+esc(o.status)+'</strong><p>'+esc(new Date(o.created_at).toLocaleString())+'</p></div></div><p><b>Delivery:</b> '+esc(o.delivery_address)+'</p><p><b>Print text:</b> '+esc(o.print_text||"—")+'</p><ul class="order-items">'+(Array.isArray(o.items)?o.items.map(i=>'<li>'+esc(i.product_name)+' · '+esc(i.colour)+' · '+esc(i.size)+' · Qty '+esc(i.quantity)+'</li>').join(""):"")+'</ul><div class="status-row"><label>Update status<select data-status>'+states.map(s=>'<option '+(s===o.status?'selected':'')+'>'+s+'</option>').join("")+'</select></label><button class="btn" data-save type="button">Save status</button><a class="btn ghost" href="https://wa.me/'+esc(String(o.customer_mobile).replace(/\D/g,""))+'" target="_blank" rel="noopener">WhatsApp customer</a></div><p class="admin-feedback" role="status"></p></article>').join("");
 }
 login.addEventListener("submit",async e=>{e.preventDefault();const d=new FormData(login);showMessage("Signing in…");
  const {error}=await db.auth.signInWithPassword({email:d.get("email"),password:d.get("password")});
  if(error){showMessage(error.message);return;} login.hidden=true;dashboard.hidden=false;await load();
 });
 list.addEventListener("click",async e=>{const b=e.target.closest("[data-save]");if(!b)return;const card=b.closest(".order-card"),feedback=card.querySelector(".admin-feedback");b.disabled=true;
  const {error}=await db.from("orders").update({status:card.querySelector("[data-status]").value,updated_at:new Date().toISOString()}).eq("id",card.dataset.id);
  feedback.textContent=error?"Update failed: "+error.message:"Order status updated.";b.disabled=false;if(!error)await load();
 });
 document.getElementById("refresh").addEventListener("click",load);
 document.getElementById("logout").addEventListener("click",async()=>{await db.auth.signOut();dashboard.hidden=true;login.hidden=false;});
 db.auth.getSession().then(({data})=>{if(data.session){login.hidden=true;dashboard.hidden=false;load();}});
})();