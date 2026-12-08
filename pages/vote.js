const $ = id => document.getElementById(id);
const defaults = [["graffiti","Graffiti"],["y2k","Chrome Y2K"],["punk","Collage punk"],["pop","Comic pop"],["manga","Manga tramé"],["cyber","Cyber-sigilisme"]];
const colors = ["#c5acf6","#a8d7f0","#ffbc84","#f6acd0","#dfe3ce","#c1c7ff"];
let db, items = [], showResults = false, unlocked = false, voting = false;
const imageUrls = new Map();
function make(tag, cls, text) {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (text !== undefined) el.textContent = text;
  return el;
}
function transaction(stores, mode, action) {
  return new Promise((resolve,reject) => {
    const tx = db.transaction(stores,mode);
    let value;
    tx.oncomplete = () => resolve(value);
    tx.onabort = () => reject(tx.error || Error("Enregistrement interrompu."));
    action(tx, result => {value = result;});
  });
}
function read(store,key) {
  return transaction(store,"readonly",(tx,done) => {
    const table = tx.objectStore(store);
    const req = key === undefined ? table.getAll() : table.get(key);
    req.onsuccess = () => done(req.result);
  });
}
function init() {
  return new Promise((resolve,reject) => {
    const req = indexedDB.open("digitalfactory-stickerclub-v1",1);
    req.onupgradeneeded = () => {
      const images = req.result.createObjectStore("images",{keyPath:"id"});
      req.result.createObjectStore("settings");
      defaults.forEach(([id,title],order) => images.add({id,title,order,src:"./public/stickers/"+id+".webp",votes:0}));
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
function source(item) {
  if (item.src) return item.src;
  if (!imageUrls.has(item.id)) imageUrls.set(item.id,URL.createObjectURL(item.blob));
  return imageUrls.get(item.id);
}
function thumbnail(item) {
  const img = make("img"); img.alt = ""; img.src = source(item); return img;
}
function openPreview(item) {
  $("preview-title").textContent = item.title;
  const image = $("preview-image");
  image.src = source(item);
  image.alt = item.title;
  $("sticker-preview").showModal();
}
function drawWinnerActions(ranked) {
  const panel = $("winner-actions");
  panel.replaceChildren();
  panel.hidden = !showResults || !ranked[0]?.votes;
  if (panel.hidden) return;
  const winners = ranked.filter(item => item.votes === ranked[0].votes);
  panel.append(make("p", "notice", winners.length === 1
    ? "Sticker en tête · " + winners[0].title
    : "Ex æquo · choisis le sticker à préparer."));
  for (const item of winners) {
    const link = make("a", "primary", winners.length === 1
      ? "Ouvrir dans Cut Studio"
      : "Ouvrir « " + item.title + " » dans Cut Studio");
    const destination = new URL("../Stickers/", location.href);
    destination.hash = new URLSearchParams({sticker: item.id}).toString();
    link.href = destination.href;
    link.target = "_blank";
    link.rel = "noopener";
    panel.append(link);
  }
}
function draw() {
  const total = items.reduce((sum,i) => sum+i.votes,0);
  $("stats").textContent = items.length+" visuel"+(items.length>1?"s":"")+" · "+total+" vote"+(total>1?"s":"")+" au total";
  $("heading").textContent = showResults ? "Le classement" : "Le mur des votes";
  const wall = $("wall"); wall.replaceChildren(); wall.className = showResults ? "ranking" : "grid";
  const ordered = showResults ? [...items].sort((a,b) => b.votes-a.votes) : items;
  drawWinnerActions(ordered);
  if (!ordered.length) wall.append(make("p","empty","Ajoute tes premiers visuels dans le Studio."));
  ordered.forEach((item,index) => {
    if (showResults) {
      const row=make("div","row"), body=make("div","grow"), track=make("div","track"), bar=make("i");
      bar.style.width=(total?100*item.votes/total:0)+"%"; bar.style.background=colors[index%colors.length];track.append(bar);
      body.append(make("strong","",item.title),track);
      row.append(make("b","rank",item.votes?ordered.findIndex(i=>i.votes===item.votes)+1:"–"),thumbnail(item),body,make("b","rankValue",item.votes+" voix"));wall.append(row);return;
    }
    const card=make("button","card"), art=make("span","art"), cap=make("span","caption"), counter=make("span","voteCount");
    art.style.backgroundColor=colors[index%colors.length];art.append(thumbnail(item));counter.append($("voteIcon").content.cloneNode(true),item.votes+" voix");
    cap.append(make("strong","",item.title),counter);card.append(art,cap);card.setAttribute("aria-label","Voter pour "+item.title);
    card.onclick=()=>vote(item);
    const tile = make("div", "sticker-tile");
    const zoom = make("button", "sticker-zoom");
    zoom.type = "button";
    zoom.setAttribute("aria-label", "Agrandir « " + item.title + " »");
    zoom.append($("zoom-icon").content.cloneNode(true));
    zoom.onclick = () => openPreview(item);
    tile.append(card, zoom);
    wall.append(tile);
  });
}
async function refresh() { items=(await read("images")).sort((a,b)=>a.order-b.order);draw(); }
function report(err) {
  const target=$("studio").open?$("note"):$("error");
  target.textContent=err.name==="QuotaExceededError"?"Stockage plein. Retire une image et réessaie.":err.message || "Impossible d’enregistrer sur cet appareil.";
}
async function vote(item) {
  if (voting || $("receipt").open) return;
  voting=true;
  try {
    const count=await transaction("images","readwrite",(tx,done)=>{
      const store=tx.objectStore("images"), req=store.get(item.id);
      req.onsuccess=()=>{const current=req.result;if(!current){tx.abort();return;}current.votes++;store.put(current);done(current.votes);};
    });
    $("picked").src=source(item);$("count").textContent=item.title+" · "+count+" voix";$("receipt").showModal();await refresh();
  } catch(err){report(err);} finally{voting=false;}
}
$("receipt").oncancel=e=>e.preventDefault();
$("next").onclick=()=>$("receipt").close();
for(const [id,value] of [["gallery",false],["results",true]]) $(id).onclick=()=>{
  showResults=value;for(const button of ["gallery","results"]){$(button).classList.toggle("active",button===id);$(button).setAttribute("aria-pressed",String(button===id));}draw();
};
function manage(){
  $("list").replaceChildren();
  for(const item of items) {
    const row=make("div"), remove=make("button","iconBtn","×");remove.setAttribute("aria-label","Retirer "+item.title);
    remove.onclick=async()=>{if(!unlocked||!confirm("Retirer « "+item.title+" » et ses votes ?"))return;
      try{await transaction("images","readwrite",tx=>tx.objectStore("images").delete(item.id));await refresh();manage();if(imageUrls.has(item.id)){URL.revokeObjectURL(imageUrls.get(item.id));imageUrls.delete(item.id);}}catch(e){report(e);}};
    row.append(thumbnail(item),make("span","",item.title),remove);$("list").append(row);
  }
  $("reset").disabled=!items.some(x=>x.votes);
}
$("open").onclick=async()=>{try{const key=await read("settings","pin");$("login").reset();$("login").hidden=false;$("controls").hidden=true;$("note").textContent="";$("repeatLabel").hidden=!!key;$("repeat").required=!key;
  $("prompt").textContent=key?"Entre ton code d’animation.":"Choisis le code du Studio sur cet appareil (6 à 12 chiffres).";$("unlock").textContent=key?"Ouvrir le studio":"Créer mon code";$("studio").showModal();}catch(e){report(e);}};
$("studio").onclose=()=>{unlocked=false;$("login").reset();$("files").value="";};
$("lock").onclick=$("close").onclick=()=>$("studio").close();
async function hash(pin,salt){
  const enc=new TextEncoder(), key=await crypto.subtle.importKey("raw",enc.encode(pin),"PBKDF2",false,["deriveBits"]);
  const bits=await crypto.subtle.deriveBits({name:"PBKDF2",salt:enc.encode(salt),hash:"SHA-256",iterations:100000},key,256);
  return Array.from(new Uint8Array(bits),b=>b.toString(16).padStart(2,"0")).join("");
}
$("login").onsubmit=async e=>{e.preventDefault();$("unlock").disabled=true;
  try{const current=await read("settings","pin"), pin=$("pin").value;
    if(current){if(await hash(pin,current.salt)!==current.hash)throw Error("Code incorrect.");}
    else{if(pin!==$("repeat").value)throw Error("Les deux codes doivent correspondre.");const salt=crypto.randomUUID(), data={salt,hash:await hash(pin,salt)};await transaction("settings","readwrite",tx=>tx.objectStore("settings").add(data,"pin"));}
    if(!$("studio").open)return;unlocked=true;$("login").hidden=true;$("controls").hidden=false;$("note").textContent="";manage();
  }catch(err){report(err);}finally{$("unlock").disabled=false;}};
$("add").onclick=()=>$("files").click();
$("files").onchange=async e=>{if(!unlocked)return;const chosen=Array.from(e.target.files);$("add").disabled=true;
  try{for(const file of chosen){if(!unlocked)break;
    const url=URL.createObjectURL(file),img=new Image();try{img.src=url;await img.decode();}catch{throw Error("Format illisible. Choisis une image JPEG, PNG ou WebP.");}finally{URL.revokeObjectURL(url);}
    const id=crypto.randomUUID(),title=file.name.replace(/\.[^.]+$/,"").replace(/[_-]/g," ")||"Mon visuel";
    await transaction("images","readwrite",tx=>tx.objectStore("images").add({id,title,order:Date.now(),blob:file,votes:0}));}
    $("note").textContent="Sélection enregistrée.";
  }catch(err){report(err);}finally{$("files").value="";$("add").disabled=false;await refresh();manage();}};
$("reset").onclick=async()=>{if(!unlocked||!confirm("Remettre tous les votes à zéro ?"))return;
  try{await transaction("images","readwrite",tx=>{const cursor=tx.objectStore("images").openCursor();cursor.onsuccess=()=>{const c=cursor.result;if(c){c.update({...c.value,votes:0});c.continue();}};});await refresh();manage();$("note").textContent="Les compteurs sont à zéro.";}catch(err){report(err);}};
$("fullscreen").onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else if(document.documentElement.requestFullscreen)await document.documentElement.requestFullscreen();else throw Error("Le plein écran est indisponible dans ce navigateur.");}catch(err){report(err);}};
try{db=await init();await refresh();$("open").disabled=false;}catch(err){$("stats").textContent="";report(err);}
