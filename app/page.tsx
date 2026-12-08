"use client";
import {useEffect,useRef,useState} from "react";
import {Zap, SlidersHorizontal, Hand, BarChart3, Layers3, Upload, LockKeyhole, X, Trash2, Check, Maximize, Grid2X2} from "lucide-react";
import BallotSymbol from "../components/ballot-symbol";
import {originals} from "../lib/selection";
type Item={id:string;title:string;src:string;votes:number};
type State={images:Item[];configured:boolean;admin:boolean};
type Choice={id:string;ticket:string};
const initial:State={images:originals.map(x=>({...x,src:"/stickers/"+x.id+".webp",votes:0})),configured:false,admin:false};
const paint=["#c5acf6","#a8d7f0","#ffbc84","#f6acd0","#dfe3ce","#c1c7ff"];
async function api(action:string,body?:object){
 const r=await fetch("/api/"+action,body?{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)}:{cache:"no-store"});
 const data=await r.json();if(!r.ok)throw Error(data.error||"Réessaie dans un instant.");return data;
}
async function convert(file:File){
 if(!file.type.startsWith("image/"))throw Error("Choisis un fichier image.");
 const src=URL.createObjectURL(file);
 try{const img=new Image();img.src=src;await img.decode();
 const ratio=Math.min(1,1800/Math.max(img.width,img.height));
 const canvas=document.createElement("canvas");canvas.width=Math.max(1,Math.round(img.width*ratio));canvas.height=Math.max(1,Math.round(img.height*ratio));
 canvas.getContext("2d")!.drawImage(img,0,0,canvas.width,canvas.height);
 return await new Promise<Blob>((ok,no)=>canvas.toBlob(b=>b&&b.type==="image/webp"?ok(b):no(Error("Format non pris en charge.")),"image/webp",.88));
 }finally{URL.revokeObjectURL(src);}
}
function errorText(e:unknown){return e instanceof Error?e.message:"Réessaie dans un instant."}
function unit(n:number){return n===1?"voix":"voix"}
export default function Home(){
 const [state,setState]=useState<State>(initial),[ready,setReady]=useState(false),[tab,setTab]=useState("vote"),[studio,setStudio]=useState(false),[busy,setBusy]=useState(false),[msg,setMsg]=useState(""),[err,setErr]=useState(""),[choice,setChoice]=useState<Choice|null>(null),[receipt,setReceipt]=useState<number|null>(null),[pin,setPin]=useState(""),[repeat,setRepeat]=useState(""),[confirm,setConfirm]=useState<string|null>(null);
 const changes=useRef(false),files=useRef<HTMLInputElement>(null),panel=useRef<HTMLDialogElement>(null),ack=useRef<HTMLDialogElement>(null),collection=useRef<HTMLElement>(null),requestNo=useRef(0);
 async function refresh(){const n=++requestNo.current;const next=await api("state");if(n===requestNo.current){setState(next);setReady(true)}}
 useEffect(()=>{refresh().catch(e=>setErr(errorText(e)));const id=setInterval(()=>{if(!changes.current)refresh().catch(()=>{});},4500);
 try{const saved=sessionStorage.getItem("club-ballot");if(saved){const c=JSON.parse(saved);setChoice(c.choice);setReceipt(c.receipt??null);}}catch{}
 return()=>clearInterval(id)},[]);
 useEffect(()=>{if(studio)panel.current?.showModal();else panel.current?.close()},[studio]);
 useEffect(()=>{if(choice)ack.current?.showModal();else ack.current?.close()},[choice]);
 const total=state.images.reduce((a,b)=>a+b.votes,0),ranked=[...state.images].sort((a,b)=>b.votes-a.votes),selected=state.images.find(s=>s.id===choice?.id);
 async function perform(task:()=>Promise<void>){if(changes.current)return;changes.current=true;setBusy(true);setMsg("");setErr("");try{await task()}catch(e){setErr(errorText(e))}finally{changes.current=false;setBusy(false)}}
 function remember(c:Choice,n:number|null){try{sessionStorage.setItem("club-ballot",JSON.stringify({choice:c,receipt:n}))}catch{}}
 function vote(c:Choice){return perform(async()=>{setChoice(c);setReceipt(null);remember(c,null);const res=await api("vote",c);setReceipt(res.votes);remember(c,res.votes);await refresh()})}
 function next(){if(busy)return;try{sessionStorage.removeItem("club-ballot")}catch{}setReceipt(null);setChoice(null);setErr("")}
 function openStudio(){setMsg("");setErr("");setPin("");setRepeat("");setConfirm(null);setStudio(true)}
 function closeStudio(){return perform(async()=>{if(state.admin)await api("lock",{});setState(s=>({...s,admin:false}));setStudio(false);setConfirm(null);setPin("");setRepeat("")})}
 function unlock(){return perform(async()=>{if(!state.configured&&pin!==repeat)throw Error("Les deux codes doivent correspondre.");await api("unlock",{pin});setPin("");setRepeat("");await refresh()})}
 function upload(input:File[]){return perform(async()=>{let done=0;try{for(const file of input){const blob=await convert(file);const title=file.name.replace(/\.[^.]+$/,"").replace(/[_-]/g," ");const res=await fetch("/api/upload?title="+encodeURIComponent(title),{method:"POST",headers:{"Content-Type":"image/webp"},body:blob});if(!res.ok)throw Error((await res.json()).error);done++}}
 finally{if(files.current)files.current.value="";await refresh();if(done)setMsg(done+" image"+(done>1?"s ajoutées.":" ajoutée."))}})}
 function destructive(id:string){return perform(async()=>{await api(id==="reset"?"reset":"remove",id==="reset"?{}:{id});setConfirm(null);await refresh();setMsg(id==="reset"?"Les compteurs sont à zéro.":"Image retirée.")})}
 function switchTab(t:string){setTab(t);requestAnimationFrame(()=>collection.current?.scrollIntoView({behavior:"smooth",block:"start"}))}
 return <><header><div className="top"><a href="#" className="brand" aria-label="Sticker Club, accueil"><span className="mark"><Zap size={24} fill="currentColor"/></span>Sticker<span className="soft">Club</span></a><button className="studio" onClick={openStudio}><SlidersHorizontal size={17}/>Studio</button></div></header>
 <main><section className="hero"><div className="heroText"><div className="eyebrow"><span className="liveDot"/>VOTE TACTILE</div><h1>À toi de <em>voter.</em></h1><p>Touche ton visuel préféré pour lui donner ta voix.</p></div><div className="heroArt" aria-hidden="true"><div className="dots"/><img src="/reactions-ballon.webp" alt=""/></div></section>
 <section ref={collection} className="collection"><div className="sectionTop"><div><div className="eyebrow purple"><Layers3 size={15}/> LA SÉLECTION</div><h2>{tab==="vote"?"Le mur des votes":"Le classement"}</h2></div><div className="toggle"><button className={tab==="vote"?"active":""} aria-pressed={tab==="vote"} onClick={()=>switchTab("vote")}><Grid2X2 size={16}/>Galerie</button><button className={tab==="results"?"active":""} aria-pressed={tab==="results"} onClick={()=>switchTab("results")}><BarChart3 size={17}/>Résultats</button></div></div>
 <div className="stats"><span><span className="tinyDot"/>{state.images.length} visuel{state.images.length!==1?"s":""}</span><b>·</b><span>{total} vote{total!==1?"s":""} au total</span></div>
 {err&&!studio&&!choice&&<p role="alert" className="error">{err} <button onClick={()=>perform(refresh)}>Actualiser</button></p>}
 {tab==="vote"?<div className="grid">{state.images.map((item,i)=><button className="card" disabled={!ready||busy||!!choice} key={item.id} onClick={()=>vote({id:item.id,ticket:crypto.randomUUID()})} aria-label={"Voter pour "+item.title}>
 <span className="art" style={{backgroundColor:paint[i%paint.length]}}><img src={item.src} alt={item.title} loading={i>2?"lazy":"eager"}/><span className="touch"><Hand size={17}/></span></span><span className="caption"><strong>{item.title}</strong><span className="voteCount"><BallotSymbol size={19}/>{item.votes} {unit(item.votes)}</span></span></button>)}</div>:
 <div className="ranking">{ranked.map((s,i)=><div className="row" key={s.id}><b className="rank">{s.votes?ranked.findIndex(x=>x.votes===s.votes)+1:"–"}</b><img alt="" src={s.src}/><div className="grow"><strong>{s.title}</strong><div className="track"><i style={{width:(total?100*s.votes/total:0)+"%",background:paint[i%6]}}/></div></div><b>{s.votes} voix</b></div>)}</div>}
 {!state.images.length&&<p className="empty">La galerie est vide. Ajoute tes premiers visuels dans le Studio.</p>}</section></main>
 <footer><span>Sticker Club <b>✳</b> Digital Factory</span><button onClick={()=>{if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});else if(document.documentElement.requestFullscreen)document.documentElement.requestFullscreen().catch(()=>setErr("Le plein écran est indisponible sur ce navigateur."));else setErr("Le plein écran est indisponible sur ce navigateur.")}}><Maximize size={16}/>Plein écran</button></footer>
 <dialog ref={ack} className="ack" onCancel={e=>e.preventDefault()}><div className="ackArt">{selected&&<img src={selected.src} alt=""/>}</div><div className="modalBody"><div className="eyebrow purple">{receipt!==null?<><Check size={16}/> VOTE ENREGISTRÉ</>:"TON VOTE"}</div><h2>{receipt!==null?"Ça compte !":busy?"Un instant…":"Confirmer le vote"}</h2><p>{selected?.title}{receipt!==null?" · "+receipt+" voix":""}</p>{err&&<p className="error" role="alert">{err}</p>}{receipt===null&&!busy&&choice&&<button className="primary" onClick={()=>vote(choice)}>Réessayer</button>}<button disabled={busy} className="primary" onClick={next}>{receipt!==null?"Au suivant":"Retour à la galerie"}</button></div></dialog>
 <dialog ref={panel} onCancel={e=>{e.preventDefault();if(!busy)closeStudio()}}><div className="modalBody"><div className="modalHead"><div className="eyebrow purple"><SlidersHorizontal size={16}/> ESPACE ANIMATION</div><button aria-label="Fermer et verrouiller" className="iconBtn" disabled={busy} onClick={closeStudio}><X/></button></div><h2>Le Studio</h2>
 {!ready?<button onClick={()=>perform(refresh)}>Charger le studio</button>:!state.admin?<form onSubmit={e=>{e.preventDefault();unlock()}}><p>{state.configured?"Entre ton code pour gérer la sélection.":"Avant de passer l’écran au groupe, crée ton code d’animation (6 à 12 chiffres)."}</p><label>Code d’animation<input autoComplete="off" type="password" inputMode="numeric" pattern="[0-9]{6,12}" minLength={6} maxLength={12} required value={pin} onChange={e=>setPin(e.target.value)}/></label>{!state.configured&&<label>Confirme ton code<input type="password" inputMode="numeric" autoComplete="off" required value={repeat} onChange={e=>setRepeat(e.target.value)}/></label>}<button className="primary" disabled={busy}><LockKeyhole size={16}/>{state.configured?"Ouvrir le studio":"Créer mon code"}</button></form>:<>
 <p>Choisis les images qui apparaissent sur le mur.</p><input ref={files} hidden type="file" accept="image/*" multiple onChange={e=>upload(Array.from(e.target.files||[]))}/><button className="primary" disabled={busy} onClick={()=>files.current?.click()}><Upload size={18}/>{busy?"En cours…":"Ajouter des images"}</button><div className="manageList">{state.images.map(s=><div key={s.id}><img src={s.src} alt=""/><span>{s.title}</span><button className="iconBtn" disabled={busy} aria-label={"Retirer "+s.title} onClick={()=>setConfirm(s.id)}><Trash2 size={16}/></button></div>)}</div>
 {confirm?<div className="confirmBox"><p>{confirm==="reset"?"Remettre tous les votes à zéro ?":"Retirer ce visuel et ses votes ?"}</p><button disabled={busy} onClick={()=>destructive(confirm)}>Confirmer</button> <button disabled={busy} onClick={()=>setConfirm(null)}>Annuler</button></div>:<button className="reset" disabled={busy||!total} onClick={()=>setConfirm("reset")}>Remettre les votes à zéro</button>}<button className="primary" disabled={busy} onClick={closeStudio}><LockKeyhole size={17}/>Verrouiller et voter</button></>}
 {err&&<p role="alert" className="error">{err}</p>}{msg&&<p role="status">{msg}</p>}</div></dialog></>
}
