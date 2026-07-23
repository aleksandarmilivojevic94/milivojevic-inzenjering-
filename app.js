
const DEFAULTS = {
  settings: { vat:20, waste:10, overhead:12, eur:117.2 },
  machines: [
    {name:"Grob G350", rate:5200},
    {name:"MAHO MH600C", rate:4000},
    {name:"MAHO MH800C", rate:4400},
    {name:"EMCO MaxxMill 500", rate:4800},
    {name:"AGIE Agiecut 100D", rate:5500},
    {name:"Mori Seiki SL15M", rate:4800},
    {name:"Mori Seiki SL00", rate:4300},
    {name:"Kontrola", rate:2200}
  ],
  materials: [
    {name:"Čelik S235/S355", density:7850, price:140},
    {name:"C45 / Č.1531", density:7850, price:190},
    {name:"Č.0563", density:7850, price:180},
    {name:"42CrMo4", density:7850, price:310},
    {name:"16MnCr5", density:7850, price:290},
    {name:"Aluminijum 6082", density:2700, price:520},
    {name:"Aluminijum 7075", density:2810, price:850},
    {name:"Inox 304", density:7930, price:650},
    {name:"Inox 316", density:8000, price:850},
    {name:"Mesing", density:8500, price:900},
    {name:"Bakar", density:8960, price:1100},
    {name:"Bronza", density:8800, price:1250},
    {name:"POM", density:1410, price:650},
    {name:"PA6", density:1150, price:480}
  ],
  quotes:[]
};

let data = loadData();
let lastCalc = null;

function loadData(){
  try{
    const saved = JSON.parse(localStorage.getItem("timiniData"));
    return saved ? {...DEFAULTS, ...saved} : structuredClone(DEFAULTS);
  }catch(e){ return structuredClone(DEFAULTS); }
}
function saveData(){ localStorage.setItem("timiniData", JSON.stringify(data)); }

function formatRsd(n){ return new Intl.NumberFormat("sr-RS",{maximumFractionDigits:2}).format(n||0)+" RSD"; }
function num(id){ return parseFloat(document.getElementById(id).value)||0; }

function showView(id){
  document.querySelectorAll(".view").forEach(v=>v.classList.remove("active"));
  document.querySelectorAll(".tab").forEach(t=>t.classList.toggle("active",t.dataset.view===id));
  document.getElementById(id).classList.add("active");
  if(id==="history") renderHistory();
  if(id==="settings") renderSettings();
}
window.showView=showView;

document.querySelectorAll(".tab").forEach(btn=>btn.addEventListener("click",()=>showView(btn.dataset.view)));

function populateSelects(){
  const material = document.getElementById("material");
  const machine = document.getElementById("machine");
  material.innerHTML = data.materials.map((m,i)=>`<option value="${i}">${m.name}</option>`).join("");
  machine.innerHTML = data.machines.filter(m=>m.name!=="Kontrola").map((m,i)=>`<option value="${data.machines.indexOf(m)}">${m.name}</option>`).join("");
}

function calcMass(shape,d1,d2,d3,length,density){
  let volume=0;
  if(shape==="round") volume=Math.PI*d1*d1/4*length;
  if(shape==="rect") volume=d1*d2*length;
  if(shape==="square") volume=d1*d1*length;
  if(shape==="tube") volume=Math.PI/4*(d2*d2-(d2-2*d3)*(d2-2*d3))*length;
  if(shape==="ring") volume=Math.PI/4*(d1*d1-d2*d2)*length;
  return volume/1e9*density;
}

function calculate(){
  const qty=Math.max(1,num("quantity"));
  const mat=data.materials[parseInt(document.getElementById("material").value)];
  const machine=data.machines[parseInt(document.getElementById("machine").value)];
  const mass=calcMass(document.getElementById("shape").value,num("d1"),num("d2"),num("d3"),num("length"),mat.density);
  const materialCost=mass*mat.price*(1+data.settings.waste/100);
  const machining=num("cycle")/60*machine.rate;
  const setup=num("setup")/60*machine.rate/qty;
  const tool=num("toolCost");
  const subcontract=num("subcontract");
  const control=(20/60*(data.machines.find(m=>m.name==="Kontrola")?.rate||2200)+1500)/qty;
  const base=materialCost+machining+setup+tool+subcontract+control;
  const overhead=base*data.settings.overhead/100;
  const cost=base+overhead;
  const margin=num("margin")/100;
  const price=cost*(1+margin);
  const total=price*qty;
  const totalVat=total*(1+data.settings.vat/100);
  const profit=(price-cost)*qty;
  lastCalc={mass,cost,price,total,totalVat,profit,materialCost,machining,setup};
  document.getElementById("massResult").textContent=mass.toFixed(3)+" kg";
  document.getElementById("costResult").textContent=formatRsd(cost);
  document.getElementById("priceResult").textContent=formatRsd(price);
  document.getElementById("totalResult").textContent=formatRsd(total);
  document.getElementById("vatResult").textContent=formatRsd(totalVat);
  document.getElementById("profitResult").textContent=formatRsd(profit);
  return lastCalc;
}

document.getElementById("calculateBtn").addEventListener("click",calculate);
document.getElementById("quoteForm").addEventListener("submit",e=>{
  e.preventDefault();
  const c=calculate();
  const quote={
    id:Date.now(),
    date:new Date().toISOString(),
    part:document.getElementById("partName").value.trim(),
    customer:document.getElementById("customerName").value.trim(),
    qty:num("quantity"),
    machine:data.machines[parseInt(document.getElementById("machine").value)].name,
    material:data.materials[parseInt(document.getElementById("material").value)].name,
    ...c
  };
  data.quotes.unshift(quote);
  saveData(); updateDashboard(); renderHistory();
  alert("Ponuda je sačuvana na telefonu.");
  showView("history");
});

function renderHistory(){
  const root=document.getElementById("historyList");
  root.innerHTML="";
  if(!data.quotes.length){root.innerHTML='<div class="empty">Još nema sačuvanih ponuda.</div>';return;}
  data.quotes.forEach(q=>{
    const tpl=document.getElementById("historyItemTemplate").content.cloneNode(true);
    tpl.querySelector(".h-title").textContent=q.part;
    tpl.querySelector(".h-meta").textContent=`${q.customer||"Bez kupca"} · ${q.qty} kom · ${new Date(q.date).toLocaleDateString("sr-RS")}`;
    tpl.querySelector(".h-total").textContent=formatRsd(q.total);
    tpl.querySelector(".h-delete").addEventListener("click",()=>{
      data.quotes=data.quotes.filter(x=>x.id!==q.id); saveData(); renderHistory(); updateDashboard();
    });
    root.appendChild(tpl);
  });
}

function updateDashboard(){
  document.getElementById("quoteCount").textContent=data.quotes.length;
  document.getElementById("quoteValue").textContent=formatRsd(data.quotes.reduce((s,q)=>s+q.total,0));
  document.getElementById("profitValue").textContent=formatRsd(data.quotes.reduce((s,q)=>s+q.profit,0));
}

function renderSettings(){
  document.getElementById("vatSetting").value=data.settings.vat;
  document.getElementById("wasteSetting").value=data.settings.waste;
  document.getElementById("overheadSetting").value=data.settings.overhead;
  document.getElementById("eurSetting").value=data.settings.eur;
  document.getElementById("machineSettings").innerHTML=data.machines.map((m,i)=>`
    <div class="setting-row"><span>${m.name}</span><input data-machine="${i}" type="number" value="${m.rate}" /></div>`).join("");
  document.getElementById("materialSettings").innerHTML=data.materials.map((m,i)=>`
    <div class="setting-row"><span>${m.name}</span><input data-material="${i}" type="number" value="${m.price}" /></div>`).join("");
}

document.getElementById("saveSettings").addEventListener("click",()=>{
  data.settings.vat=num("vatSetting");
  data.settings.waste=num("wasteSetting");
  data.settings.overhead=num("overheadSetting");
  data.settings.eur=num("eurSetting");
  document.querySelectorAll("[data-machine]").forEach(x=>data.machines[+x.dataset.machine].rate=parseFloat(x.value)||0);
  document.querySelectorAll("[data-material]").forEach(x=>data.materials[+x.dataset.material].price=parseFloat(x.value)||0);
  saveData(); populateSelects(); alert("Podešavanja su sačuvana.");
});

document.getElementById("clearHistory").addEventListener("click",()=>{
  if(confirm("Obrisati sve sačuvane ponude?")){data.quotes=[];saveData();renderHistory();updateDashboard();}
});

document.getElementById("exportData").addEventListener("click",()=>{
  const blob=new Blob([JSON.stringify(data,null,2)],{type:"application/json"});
  const a=document.createElement("a"); a.href=URL.createObjectURL(blob); a.download="timini_backup.json"; a.click();
});
document.getElementById("importData").addEventListener("change",e=>{
  const file=e.target.files[0]; if(!file)return;
  const reader=new FileReader();
  reader.onload=()=>{
    try{data=JSON.parse(reader.result);saveData();populateSelects();updateDashboard();renderSettings();alert("Podaci su uvezeni.");}
    catch{alert("Fajl nije ispravan.");}
  };
  reader.readAsText(file);
});

populateSelects(); updateDashboard(); renderHistory();

if("serviceWorker" in navigator){navigator.serviceWorker.register("service-worker.js");}
let deferredPrompt;
window.addEventListener("beforeinstallprompt",e=>{
  e.preventDefault(); deferredPrompt=e; document.getElementById("installBtn").classList.remove("hidden");
});
document.getElementById("installBtn").addEventListener("click",async()=>{
  if(deferredPrompt){deferredPrompt.prompt(); await deferredPrompt.userChoice; deferredPrompt=null;}
});
