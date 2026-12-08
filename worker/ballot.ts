import { originals } from "../lib/selection";
const json=(value:unknown,status=200,headers:Record<string,string>={})=>Response.json(value,{status,headers:{"Cache-Control":"no-store",...headers}});
const fail=(msg:string,status:number)=>json({error:msg},status);
const hex=(input:ArrayBuffer)=>Array.from(new Uint8Array(input),b=>b.toString(16).padStart(2,"0")).join("");
async function pinHash(pin:string,salt:string){
 const key=await crypto.subtle.importKey("raw",new TextEncoder().encode(pin),"PBKDF2",false,["deriveBits"]);
 return hex(await crypto.subtle.deriveBits({name:"PBKDF2",salt:new TextEncoder().encode(salt),iterations:100000,hash:"SHA-256"},key,256));
}
async function initialize(db:D1Database){
 if(await db.prepare("SELECT value FROM settings WHERE key='seeded'").first())return;
 await db.batch([...originals.map((s,i)=>db.prepare("INSERT OR IGNORE INTO images (id,title,src,position) SELECT ?,?,?,? WHERE NOT EXISTS (SELECT 1 FROM settings WHERE key='seeded')").bind(s.id,s.title,"/stickers/"+s.id+".webp",i)),db.prepare("INSERT OR IGNORE INTO settings VALUES ('seeded','1')")]);
}
export async function ballot(req:Request,env:Cloudflare.Env):Promise<Response>{
 const db=env.DB!, bucket=env.BUCKET!, url=new URL(req.url), action=url.pathname.split("/")[2], post=req.method==="POST";
 if(post&&req.headers.get("origin")&&req.headers.get("origin")!==url.origin)return fail("Origine incorrecte.",403);
 const sid=req.headers.get("cookie")?.match(/(?:^|;\s*)studio=([a-f0-9-]{36})(?:;|$)/)?.[1];
 const secret=()=>db.prepare("SELECT value FROM settings WHERE key='pin'").first<{value:string}>();
 const admin=async()=>!!sid&&!!await db.prepare("SELECT id FROM studio_sessions WHERE id=? AND expires>?").bind(sid,Date.now()).first();
 if(action==="file"&&req.method==="GET"){
  const id=url.searchParams.get("id")||"";
  if(!/^[a-f0-9-]{36}$/.test(id))return fail("Image inconnue.",404);
  const object=await bucket.get(id);
  if(!object)return fail("Image introuvable.",404);
  return new Response(object.body,{headers:{"Content-Type":object.httpMetadata?.contentType||"image/webp","X-Content-Type-Options":"nosniff","Cache-Control":"private, max-age=86400"}});
 }
 if(action==="state"&&req.method==="GET"){
  await initialize(db);
  const [images,configured,unlocked]=await Promise.all([db.prepare("SELECT i.id,i.title,i.src,count(v.id) AS votes FROM images i LEFT JOIN votes v ON v.image=i.id GROUP BY i.id ORDER BY i.position,i.id").all(),secret(),admin()]);
  return json({images:images.results,configured:!!configured,admin:unlocked});
 }
 if(!post)return fail("Action inconnue.",404);
 if(action==="vote"){
  const {id,ticket}=await req.json() as {id:string,ticket:string};
  if(typeof id!=="string"||!/^([a-f0-9]{8}-[a-f0-9-]{27})$/.test(ticket))return fail("Bulletin invalide.",400);
  const [_,existing,count]=await db.batch([db.prepare("INSERT OR IGNORE INTO votes (id,image) SELECT ?,id FROM images WHERE id=?").bind(ticket,id),db.prepare("SELECT image FROM votes WHERE id=?").bind(ticket),db.prepare("SELECT COUNT(*) AS n FROM votes WHERE image=?").bind(id)]);
  if(existing.results[0]?.image!==id)return fail("Ce visuel n’est plus disponible.",409);
  return json({votes:count.results[0].n});
 }
 if(action==="unlock"){
  const {pin}=await req.json() as {pin:string};
  if(typeof pin!=="string"||!/^\d{6,12}$/.test(pin))return fail("Choisis un code de 6 à 12 chiffres.",400);
  const windowKey="attempts:"+Math.floor(Date.now()/300000);
  await db.prepare("INSERT INTO settings (key,value) VALUES (?,'1') ON CONFLICT(key) DO UPDATE SET value=CAST(value AS INTEGER)+1").bind(windowKey).run();
  const attempts=await db.prepare("SELECT value FROM settings WHERE key=?").bind(windowKey).first<{value:string}>();
  if(Number(attempts?.value)>12)return fail("Trop d’essais. Réessaie dans cinq minutes.",429);
  let configured=await secret();
  if(!configured){const salt=crypto.randomUUID();await db.prepare("INSERT OR IGNORE INTO settings VALUES ('pin',?)").bind(salt+":"+await pinHash(pin,salt)).run();configured=await secret();}
  const [salt,expected]=configured!.value.split(":");
  if(await pinHash(pin,salt)!==expected)return fail("Code incorrect.",403);
  const token=crypto.randomUUID();
  await db.batch([db.prepare("DELETE FROM studio_sessions WHERE expires<?").bind(Date.now()),db.prepare("INSERT INTO studio_sessions VALUES (?,?)").bind(token,Date.now()+3600000),db.prepare("DELETE FROM settings WHERE key LIKE 'attempts:%'")]);
  return json({ok:true},200,{"Set-Cookie":"studio="+token+"; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=3600"});
 }
 if(!await admin())return fail("Déverrouille le studio pour continuer.",403);
 if(action==="lock"){await db.prepare("DELETE FROM studio_sessions WHERE id=?").bind(sid).run();return json({ok:true},200,{"Set-Cookie":"studio=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0"});}
 if(action==="upload"){
  if(Number(req.headers.get("content-length"))>5000000)return fail("Image trop lourde.",413);
  const data=await req.arrayBuffer(),bytes=new Uint8Array(data);
  if(data.byteLength>5000000||String.fromCharCode(...bytes.slice(0,4))!=="RIFF"||String.fromCharCode(...bytes.slice(8,12))!=="WEBP")return fail("Image WebP invalide.",400);
  const id=crypto.randomUUID(),title=(url.searchParams.get("title")||"Mon visuel").trim().slice(0,80)||"Mon visuel";
  await bucket.put(id,data,{httpMetadata:{contentType:"image/webp"}});
  try{await db.prepare("INSERT INTO images (id,title,src,position) SELECT ?,?,?,COALESCE(MAX(position),-1)+1 FROM images").bind(id,title,"/api/file?id="+id).run();}
  catch(error){await bucket.delete(id);throw error;}
  return json({ok:true});
 }
 if(action==="reset"){await db.prepare("DELETE FROM votes").run();return json({ok:true});}
 if(action==="remove"){
  const {id}=await req.json() as {id:string};
  await db.batch([db.prepare("DELETE FROM votes WHERE image=?").bind(id),db.prepare("DELETE FROM images WHERE id=?").bind(id)]);
  if(/^[a-f0-9-]{36}$/.test(id))await bucket.delete(id);
  return json({ok:true});
 }
 return fail("Action inconnue.",404);
}
