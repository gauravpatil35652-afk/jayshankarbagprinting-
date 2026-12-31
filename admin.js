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
 const TITLE=document.title;
 // Looks for new orders while the page is open. It only shows a notice, so typing is never interrupted.
 async function lookForNew(){
  if(document.hidden||dashboard.hidden||!token)return;
  try{
   const known=new Set(orders.map(o=>o.id)),fresh=(await api("/api/admin/orders")).orders.filter(o=>!known.has(o.id)).length;
   if(!fresh)return;
   $("new-alert").querySelector("span").textContent=fresh+(fresh===1?" new order":" new orders")+" received";$("new-alert").hidden=false;document.title="("+fresh+") "+TITLE;
  }catch(error){/* the next check tries again */}
 }
 setInterval(lookForNew,180000);
 document.addEventListener("visibilitychange",lookForNew);
 async function load(){
  $("summary").textContent="Loading orders…";
  try{
   ({orders}=await api("/api/admin/orders"));
   $("summary").textContent=orders.length+(orders.length===1?" order":" orders")+" · updated "+new Date().toLocaleTimeString("en-IN",{hour:"numeric",minute:"2-digit"});
   $("pending-count").textContent=orders.filter(o=>o.status==="Pending").length;
   drawHome();drawOrders();drawCost();drawPeople();$("new-alert").hidden=true;document.title=TITLE;
  }catch(error){$("summary").textContent="Orders could not be loaded: "+error.message;}
 }
 const day=o=>new Date(o.created_at).toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric"});
 const itemLine=i=>[i.product_name,i.colour,i.size,Number(i.quantity).toLocaleString("en-IN")+" bags"].map(esc).join(" · ")+printLine(i);
 // what to print, one detail per line, with the print colours shown as dots
 const printLine=i=>{const rows=[i.front_text&&"Front: "+i.front_text,i.back_text&&"Back: "+i.back_text,...String(i.notes||"").split(" | ")].filter(Boolean);
  return rows.length?'<div class="print-info">'+rows.map(t=>{const m=t.match(/^([A-Z][a-z ]{2,14}): (.+)$/s);if(!m)return "<div>"+esc(t)+"</div>";
   return "<div><b>"+esc(m[1])+":</b> "+(m[1]==="Print colours"?m[2].split(", ").map(c=>/^#[0-9a-f]{6}$/i.test(c)?'<i style="background:'+c+'"></i>'+esc(c):esc(c)).join(" "):esc(m[2]))+"</div>";}).join("")+"</div>":"";};
 function drawOrders(){
  const q=$("find").value.trim().toLowerCase(),only=$("only").value,digits=q.replace(/\D/g,"");
  const shown=orders.filter(o=>(!only||o.status===only)&&(!q||(o.order_number+" "+o.customer_name).toLowerCase().includes(q)||(digits.length>3&&String(o.customer_mobile).replace(/\D/g,"").includes(digits))));
  list.innerHTML=shown.length?shown.map(o=>{return '<article class="order-card" data-id="'+esc(o.id)+'"><div class="order-meta"><div><h3>'+esc(o.order_number)+'</h3><strong>'+esc(o.customer_name)+'</strong><p><a class="call" href="tel:'+esc(String(o.customer_mobile).replace(/[^0-9+]/g,""))+'">'+esc(o.customer_mobile)+'</a></p></div><div><span class="badge" data-s="'+esc(o.status)+'">'+esc(o.status)+'</span><p>'+esc(day(o))+'</p><p><b>'+totalText(o,costOf(o))+'</b></p></div></div><p><b>Delivery:</b> '+esc(o.delivery_address)+'</p>'+(o.print_text?'<p><b>Print text:</b> '+esc(o.print_text)+'</p>':"")+'<ul class="order-items">'+o.items.map(i=>'<li>'+itemLine(i)+'</li>').join("")+'</ul><div class="status-row"><label>Update status<select data-status>'+states.map(s=>'<option '+(s===o.status?'selected':'')+'>'+s+'</option>').join("")+'</select></label><button class="btn'+(o.status==="Pending"?' ghost':'')+'" data-save type="button">Save status</button>'+(o.status==="Pending"?'<button class="btn" data-save="Confirmed" type="button">Confirm order</button>':'')+'<button class="btn ghost" data-print type="button">Print bill</button><a class="btn ghost" href="https://wa.me/'+esc(waNumber(o.customer_mobile))+'" target="_blank" rel="noopener">WhatsApp customer</a></div><p class="admin-feedback" role="status"></p></article>';}).join(""):"<p>"+(orders.length?(only==="Pending"&&!q?"No pending orders. All orders are confirmed.":"No orders match your search."):"No orders yet.")+"</p>";
 }
 // cost = saved figures; before the first save, rates come from the website price the customer saw
 const costOf=o=>({other:0,discount:0,advance:0,expense:0,rates:(o.items||[]).map(i=>Number(i.rate)||0),...(o.cost||{})});
 function sums(o,c){const total=o.items.reduce((t,i,n)=>t+(c.rates[n]||0)*Number(i.quantity),0)+c.other-c.discount;return {total,balance:total-c.advance,profit:total-c.expense};}
 // bags whose rate is not decided yet must not look like ₹0
 const unrated=(o,c)=>o.items.filter((i,n)=>!(c.rates[n]>0)).length;
 const totalText=(o,c)=>{const t=sums(o,c).total,n=unrated(o,c);return !n?money(t):t>0?money(t)+" + rate to decide":"Rate to decide";};
 const live=list=>list.filter(o=>o.status!=="Cancelled");
 const inPeriod=()=>{const p=$("period").value,now=new Date();const from=p==="all"?0:p==="month"?+new Date(now.getFullYear(),now.getMonth(),1):now-90*864e5;return orders.filter(o=>+new Date(o.created_at)>=from);};
 const short=n=>n>=1e7?"₹"+(n/1e7).toFixed(1).replace(/\.0$/,"")+"Cr":n>=1e5?"₹"+(n/1e5).toFixed(1).replace(/\.0$/,"")+"L":n>=1e4?"₹"+(n/1e3).toFixed(1).replace(/\.0$/,"")+"K":money(Math.round(n));
 function bars(id,rows){const max=Math.max(...rows.map(r=>r[1]),1);$(id).innerHTML=rows.length?rows.map(([k,v])=>'<li><span>'+esc(k)+'</span><span class="track"><i style="width:'+(v/max*75).toFixed(1)+'%"></i><b>'+v.toLocaleString("en-IN")+'</b></span></li>').join(""):"<li>No orders in this period.</li>";}
 function drawHome(){
  const all=inPeriod(),use=live(all),t={total:0,advance:0,balance:0,profit:0,costed:0};
  use.forEach(o=>{const c=costOf(o),s=sums(o,c);t.total+=s.total;t.advance+=c.advance;t.balance+=s.balance;if(o.cost&&c.expense>0&&!unrated(o,c)){t.profit+=s.profit;t.costed++;}});
  const pending=all.filter(o=>o.status==="Pending").length,open=use.filter(o=>unrated(o,costOf(o))).length;
  $("kpis").innerHTML=[["Orders",use.length,pending+" pending"],["Order value",money(t.total),open?open+(open===1?" order needs":" orders need")+" a rate, not counted fully":"Website estimate until you save the cost"],["Received",money(t.advance),"From Order cost"],["Balance to collect",money(t.balance),"Order value minus received"],["Profit",t.costed?money(t.profit):"—",t.costed?"From "+t.costed+" of "+use.length+" orders with your cost":"Enter your cost in Order cost"]].map(([k,v,n])=>"<div><span>"+k+"</span><b>"+v+"</b><small>"+n+"</small></div>").join("");
  drawMonths();
  const bags={};use.forEach(o=>o.items.forEach(i=>{const k=i.product_name+" "+i.size;bags[k]=(bags[k]||0)+Number(i.quantity);}));
  bars("top-bags",Object.entries(bags).sort((a,b)=>b[1]-a[1]).slice(0,6));
  bars("by-status",all.length?states.map(s=>[s,all.filter(o=>o.status===s).length]):[]);
  // oldest first: new orders to confirm, then delivered orders with money due
  const todo=[...orders].reverse().flatMap(o=>{const b=sums(o,costOf(o)).balance;return o.status==="Pending"?[[o,"New order, confirm it",0]]:o.status==="Delivered"&&b>0?[[o,"Delivered, "+money(b)+" due",b]]:[];});
  $("todo").innerHTML=todo.length?todo.slice(0,6).map(([o,why,due])=>{const text=due?"Namaskar "+o.customer_name+", Jay Shankar Bag Printing. Order "+o.order_number+": balance "+money(due)+" is due. Thank you.":"Namaskar "+o.customer_name+", Jay Shankar Bag Printing. We have received your order "+o.order_number+".";return '<li><div><b>'+esc(o.customer_name)+'</b><small>'+esc(why)+' · '+esc(day(o))+'</small></div><a class="btn ghost" target="_blank" rel="noopener" href="https://wa.me/'+esc(waNumber(o.customer_mobile))+'?text='+encodeURIComponent(text)+'">WhatsApp</a></li>';}).join("")+(todo.length>6?"<li><small>And "+(todo.length-6)+" more in Orders</small></li>":""):"<li>Nothing is waiting. All clear.</li>";
 }
 function drawMonths(){
  const now=new Date(),rows=[5,4,3,2,1,0].map(n=>{const d=new Date(now.getFullYear(),now.getMonth()-n,1),mine=live(orders).filter(o=>{const x=new Date(o.created_at);return x.getFullYear()===d.getFullYear()&&x.getMonth()===d.getMonth();});return {name:d.toLocaleDateString("en-IN",{month:"short"}),year:d.getFullYear(),count:mine.length,value:mine.reduce((t,o)=>t+sums(o,costOf(o)).total,0)};});
  const W=$("month-chart").clientWidth||600,H=230,base=196,top=26,max=Math.max(...rows.map(r=>r.value),1),slot=W/6;
  $("month-chart").innerHTML='<svg viewBox="0 0 '+W+' '+H+'" role="group" aria-label="Order value by month"><line x1="0" x2="'+W+'" y1="'+base+'" y2="'+base+'" stroke="#d9d2bd"/>'+rows.map((r,i)=>{const x=slot*i+slot/2,h=r.value/max*(base-top),y=base-h,q=Math.min(4,h);return '<g tabindex="0" data-i="'+i+'" role="img" aria-label="'+r.name+" "+r.year+": "+money(r.value)+", "+r.count+' orders"><rect class="hit" x="'+slot*i+'" y="0" width="'+slot+'" height="'+H+'"/>'+(h>0?'<path class="bar" fill="#2f7d4f" d="M'+(x-12)+" "+base+"V"+(y+q)+"q0 "+-q+" "+q+" "+-q+"H"+(x+12-q)+"q"+q+" 0 "+q+" "+q+"V"+base+'Z"/>':"")+'<text class="cap" x="'+x+'" y="'+(y-8)+'" text-anchor="middle">'+(r.value?short(r.value):"0")+'</text><text x="'+x+'" y="'+(base+20)+'" text-anchor="middle">'+r.name+'</text></g>';}).join("")+'</svg><div class="tip" hidden></div>';
  $("month-table").innerHTML='<table><tr><th>Month</th><th class="num">Orders</th><th class="num">Order value</th></tr>'+rows.map(r=>'<tr><td>'+r.name+" "+r.year+'</td><td class="num">'+r.count+'</td><td class="num">'+money(r.value)+'</td></tr>').join("")+'</table>';
  const tip=$("month-chart").querySelector(".tip");
  $("month-chart").querySelectorAll("g").forEach(g=>{const r=rows[g.dataset.i],on=()=>{tip.textContent=r.name+" "+r.year+": "+money(r.value)+" · "+r.count+(r.count===1?" order":" orders");tip.hidden=false;const box=$("month-chart").getBoundingClientRect(),c=g.querySelector(".cap").getBoundingClientRect(),half=tip.offsetWidth/2;tip.style.left=Math.min(box.width-half,Math.max(half,c.left+c.width/2-box.left))+"px";tip.style.top=(c.top-box.top-6)+"px";},off=()=>{tip.hidden=true;};g.addEventListener("pointerenter",on);g.addEventListener("focus",on);g.addEventListener("pointerleave",off);g.addEventListener("blur",off);});
 }
 // drawn at the real width, so the labels stay readable on phones
 let chartWidth=0;
 new ResizeObserver(()=>{const w=$("month-chart").clientWidth;if(w&&w!==chartWidth){chartWidth=w;if(orders.length)drawMonths();}}).observe($("month-chart"));
 function drawPeople(){
  const people=new Map();
  live(orders).forEach(o=>{const k=waNumber(o.customer_mobile),s=sums(o,costOf(o)),p=people.get(k)||{name:o.customer_name,count:0,total:0,balance:0,open:0,last:o};p.count++;p.open+=unrated(o,costOf(o))?1:0;p.total+=s.total;p.balance+=s.balance;people.set(k,p);});
  $("people").innerHTML=people.size?'<table class="people"><tr><th>Customer</th><th class="num">Orders</th><th class="num">Order value</th><th class="num">Balance</th><th>Last order</th><th></th></tr>'+[...people].sort((a,b)=>b[1].total-a[1].total).map(([k,p])=>'<tr><td><b>'+esc(p.name)+'</b><br>'+esc(p.last.customer_mobile)+'</td><td data-l="Orders" class="num">'+p.count+'</td><td data-l="Order value" class="num">'+(p.open?(p.total>0?money(p.total)+" + rate to decide":"Rate to decide"):money(p.total))+'</td><td data-l="Balance" class="num">'+(p.open&&!p.balance?"—":money(p.balance))+'</td><td data-l="Last order">'+esc(day(p.last))+'</td><td><a href="https://wa.me/'+esc(k)+'" target="_blank" rel="noopener">WhatsApp</a></td></tr>').join("")+'</table>':"<p>No customers yet.</p>";
 }
 function downloadCsv(){
  // a leading quote stops spreadsheet apps from running customer text as a formula
  const cell=v=>{let s=String(v??"");if(typeof v!=="number"&&/^[=+\-@\t\r]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"';};
  const rows=[["Order","Date","Status","Customer","Mobile","Address","Bags","Print text","Order value","Received","Balance","Your cost"],...orders.map(o=>{const c=costOf(o),s=sums(o,c);return [o.order_number,day(o),o.status,o.customer_name,o.customer_mobile,o.delivery_address,o.items.map(i=>[i.product_name,i.colour,i.size,i.quantity].join(" ")).join("; "),o.print_text,s.total,c.advance,s.balance,c.expense];})];
  const a=document.createElement("a");a.href=URL.createObjectURL(new Blob(["\ufeff"+rows.map(r=>r.map(cell).join(",")).join("\r\n")],{type:"text/csv"}));a.download="jay-shankar-orders.csv";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
 }
 function printBill(o){
  const c=costOf(o),s=sums(o,c),w=window.open("","_blank");if(!w)return false;
  const line=(k,v)=>'<tr><td colspan="3">'+k+'</td><td>'+money(v)+'</td></tr>';
  w.document.write('<!doctype html><meta charset="utf-8"><title>Bill '+esc(o.order_number)+'</title><style>body{font:16px system-ui,sans-serif;max-width:720px;margin:32px auto;padding:0 20px;color:#17231b}h1{margin:0;color:#8c1d1d}table{width:100%;border-collapse:collapse;margin:20px 0}td,th{padding:10px;border-bottom:1px solid #ccc;text-align:left}td:last-child,th:last-child{text-align:right}.t td{font-weight:700}</style><h1>Jay Shankar Bag Printing</h1><p>G-16, MIDC, Ahilyanagar · 80100 96795</p><p><b>Order:</b> '+esc(o.order_number)+'<br><b>Date:</b> '+esc(day(o))+'<br><b>Customer:</b> '+esc(o.customer_name)+', '+esc(o.customer_mobile)+'<br>'+esc(o.delivery_address)+'</p><table><tr><th>Bag</th><th>Quantity</th><th>Rate</th><th>Amount</th></tr>'+o.items.map((i,n)=>'<tr><td>'+esc(i.product_name)+', '+esc(i.colour)+', '+esc(i.size)+'</td><td>'+esc(i.quantity)+'</td><td>'+(c.rates[n]>0?money(c.rates[n])+'</td><td>'+money(c.rates[n]*Number(i.quantity)):'To be confirmed</td><td>—')+'</td></tr>').join("")+(c.other?line("Printing / delivery",c.other):"")+(c.discount?line("Discount",-c.discount):"")+'<tbody class="t">'+(unrated(o,c)?'<tr><td colspan="3">Total</td><td>To be confirmed</td></tr>'+(c.advance?line("Received",c.advance):""):line("Total",s.total)+line("Received",c.advance)+line("Balance",s.balance))+'</tbody></table><p>Thank you!</p>');
  w.document.close();w.focus();w.print();return true;
 }
 function drawCost(){
  const field=(name,label,value)=>'<label>'+label+'<input name="'+name+'" type="number" inputmode="decimal" min="0" max="100000000" step="any" value="'+(value||"")+'" placeholder="0"></label>';
  $("cost-list").innerHTML=orders.length?orders.map(o=>{const c=costOf(o);return '<form class="order-card" data-id="'+esc(o.id)+'"><div class="order-meta"><div><h3>'+esc(o.order_number)+'</h3><strong>'+esc(o.customer_name)+'</strong></div><div><strong>'+esc(o.status)+'</strong><p>'+(o.cost?"Cost saved":"Website estimate, not saved yet")+'</p></div></div>'
   +o.items.map((i,n)=>'<div class="cost-item"><span>'+esc(i.product_name)+' · '+esc(i.colour)+' · '+esc(i.size)+' · '+esc(i.quantity)+' bags</span>'+field("rate","Rate / bag ₹",c.rates[n])+'<output></output></div>').join("")
   +'<div class="cost-extra">'+field("other","Printing / delivery ₹",c.other)+field("discount","Discount ₹",c.discount)+field("advance","Received ₹",c.advance)+field("expense","Your cost ₹",c.expense)+'</div><p class="cost-sum"></p><div class="status-row"><button class="btn">Save cost</button><a class="btn ghost" data-bill target="_blank" rel="noopener">Send bill on WhatsApp</a></div><p class="admin-feedback" role="status"></p></form>';}).join(""):"<p>No orders yet.</p>";
  $("cost-list").querySelectorAll("form").forEach(calc);
 }
 function read(f){const v=n=>Number(f.elements[n].value)||0;return {rates:[...f.querySelectorAll('[name="rate"]')].map(i=>Number(i.value)||0),other:v("other"),discount:v("discount"),advance:v("advance"),expense:v("expense")};}
 function calc(f){
  const o=orders.find(x=>x.id===f.dataset.id),c=read(f),s=sums(o,c);
  f.querySelectorAll("output").forEach((e,n)=>{e.textContent=c.rates[n]>0?money(c.rates[n]*Number(o.items[n].quantity)):"";});
  f.querySelector(".cost-sum").innerHTML="<span>Total <b>"+totalText(o,c)+"</b></span><span>Balance <b>"+(unrated(o,c)?"—":money(s.balance))+"</b></span><span>Profit <b>"+(c.expense>0&&!unrated(o,c)?money(s.profit):"—")+"</b></span>"+(unrated(o,c)?"<small>Fill in every rate to see the full total.</small>":c.expense>0?"":"<small>Fill in Your cost to see the profit.</small>");
  const lines=o.items.map((i,n)=>(n+1)+". "+i.product_name+" - "+i.colour+", "+i.size+": "+i.quantity+(c.rates[n]>0?" x "+money(c.rates[n])+" = "+money(c.rates[n]*Number(i.quantity)):" (rate to be confirmed)"));
  const text=["Jay Shankar Bag Printing","Order: "+o.order_number,...lines,c.other?"Printing / delivery: "+money(c.other):"",c.discount?"Discount: -"+money(c.discount):"","Total: "+(unrated(o,c)?"to be confirmed":money(s.total)),c.advance?"Received: "+money(c.advance):"",unrated(o,c)?"":"Balance: "+money(s.balance)].filter(Boolean).join("\n");
  f.querySelector("[data-bill]").href="https://wa.me/"+waNumber(o.customer_mobile)+"?text="+encodeURIComponent(text);
 }
 $("cost-list").addEventListener("input",e=>{const f=e.target.closest("form");calc(f);f.querySelector(".admin-feedback").textContent="Not saved yet.";});
 $("cost-list").addEventListener("submit",async e=>{
  e.preventDefault();const f=e.target,b=f.querySelector("button"),feedback=f.querySelector(".admin-feedback");b.disabled=true;feedback.textContent="Saving…";
  try{const {order}=await api("/api/admin/orders/"+encodeURIComponent(f.dataset.id)+"/cost",{method:"PATCH",body:JSON.stringify(read(f))});orders.find(o=>o.id===order.id).cost=order.cost;drawHome();drawOrders();drawPeople();f.querySelector(".order-meta p").textContent="Cost saved";feedback.textContent="Cost saved.";}
  catch(error){feedback.textContent="Save failed: "+error.message;}
  finally{b.disabled=false;}
 });
 const TABS={"tab-home":"home-panel","tab-pending":"orders-panel","tab-orders":"orders-panel","tab-cost":"cost-panel","tab-people":"people-panel","tab-new":"new-panel"};
 for(const id in TABS)$(id).addEventListener("click",()=>{for(const t in TABS){$(t).setAttribute("aria-selected",String(t===id));$(TABS[t]).hidden=TABS[t]!==TABS[id];}
  // both order tabs share one list: Pending only sets the status filter
  if(TABS[id]==="orders-panel"){$("orders-panel").setAttribute("aria-labelledby",id);$("only").value=id==="tab-pending"?"Pending":"";$("find").value="";drawOrders();}});
 login.addEventListener("submit",async e=>{
  e.preventDefault();token=String(new FormData(login).get("token")||"").trim();
  if(!base()){showMessage("Render API URL setup pending. Add the deployed onrender.com URL in backend-config.js.");return;}
  showMessage("Checking admin access…");
  try{await api("/api/admin/orders");login.hidden=true;dashboard.hidden=false;(login.elements.keep.checked?localStorage:sessionStorage).setItem(KEY,token);await load();}
  catch(error){token="";showMessage(error.message);}
 });
 $("new-alert").querySelector("button").addEventListener("click",async()=>{await load();$("tab-orders").click();});
 $("only").insertAdjacentHTML("beforeend",states.map(s=>"<option>"+s+"</option>").join(""));
 $("only").addEventListener("change",()=>{for(const [id,on] of [["tab-pending",$("only").value==="Pending"],["tab-orders",$("only").value!=="Pending"]])$(id).setAttribute("aria-selected",String(on));drawOrders();});$("find").addEventListener("input",drawOrders);$("period").addEventListener("change",drawHome);$("csv").addEventListener("click",downloadCsv);
 let draftId="";
 $("new-order").addEventListener("input",()=>{draftId="";});
 $("new-order").addEventListener("submit",async e=>{
  e.preventDefault();const f=e.target,d=Object.fromEntries(new FormData(f)),b=f.querySelector("button"),note=$("new-status");b.disabled=true;note.textContent="Saving…";
  // the same number is sent again on a retry, so one order is never saved twice
  draftId=draftId||"JSBP-"+Date.now().toString(36).toUpperCase()+Math.random().toString(36).slice(2,6).toUpperCase().padEnd(4,"0");
  try{
   const {order}=await api("/api/orders",{method:"POST",body:JSON.stringify({order_number:draftId,customer_name:d.customer_name,customer_mobile:d.customer_mobile,delivery_address:d.delivery_address,print_text:d.print_text,items:[{product_id:d.product_id,product_name:f.elements.product_id.selectedOptions[0].text,colour:d.colour.trim(),size:d.size.trim(),quantity:Number(d.quantity),rate:Number(d.rate)||null}]})});
   draftId="";f.reset();await load();note.textContent="Order "+order.order_number+" saved.";
  }catch(error){note.textContent="Not saved: "+error.message;}
  finally{b.disabled=false;}
 });
 list.addEventListener("click",async e=>{
  const p=e.target.closest("[data-print]");
  if(p){const card=p.closest(".order-card");if(!printBill(orders.find(o=>o.id===card.dataset.id)))card.querySelector(".admin-feedback").textContent="Allow pop-ups to print the bill.";return;}
  const b=e.target.closest("[data-save]");if(!b)return;
  const card=b.closest(".order-card"),feedback=card.querySelector(".admin-feedback"),next=b.dataset.save||card.querySelector("[data-status]").value;b.disabled=true;
  try{await api("/api/admin/orders/"+encodeURIComponent(card.dataset.id),{method:"PATCH",body:JSON.stringify({status:next})});await load();$("summary").textContent=card.querySelector("h3").textContent+" is now "+next+".";}
  catch(error){feedback.textContent="Update failed: "+error.message;}
  finally{b.disabled=false;}
 });
 document.getElementById("refresh").addEventListener("click",load);
 document.getElementById("logout").addEventListener("click",()=>{token="";sessionStorage.removeItem(KEY);localStorage.removeItem(KEY);dashboard.hidden=true;login.hidden=false;login.reset();});
 if(!base()){warning.hidden=false;login.hidden=true;}
 const saved=sessionStorage.getItem(KEY)||localStorage.getItem(KEY);
 if(saved&&base()){token=saved;login.hidden=true;dashboard.hidden=false;load();}
})();
