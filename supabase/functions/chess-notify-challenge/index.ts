// Secure best-effort web push for a Chess invite (60 s), a saved-game invite (10 min), a friend request,
// or (action "declined") telling the sender their invite was declined.
// (Voice chat is a walkie-talkie inside a shared game since D-40, so there is no call notification.)
// Secrets CHESS_VAPID_PRIVATE_KEY + CHESS_VAPID_PUBLIC_KEY live ONLY in Supabase Edge Secrets.
import { createClient } from "npm:@supabase/supabase-js@2.119.0";
import webpush from "npm:web-push@3.6.7";

const appOrigin="https://chess.allseasonpestllc.com";
const headers={
 "Access-Control-Allow-Origin":appOrigin,
 "Access-Control-Allow-Methods":"POST, OPTIONS",
 "Access-Control-Allow-Headers":"authorization, apikey, content-type, x-client-info",
 "Content-Type":"application/json"
};
const respond=(status:number,body:Record<string,unknown>)=>
 new Response(JSON.stringify(body),{status,headers});
const uuid=(s:unknown)=>typeof s==="string"&&
 /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);
Deno.serve(async req=>{
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers});
 if(req.method!=="POST")return respond(405,{error:"Method not allowed"});
 if(req.headers.get("origin")&&req.headers.get("origin")!==appOrigin)
  return respond(403,{error:"Origin denied"});
 try {
  const token=req.headers.get("authorization")?.replace(/^Bearer\s+/i,"")||"";
  if(!token)return respond(401,{error:"Authentication required"});
  const url=Deno.env.get("SUPABASE_URL")||"";
  const anon=Deno.env.get("SUPABASE_ANON_KEY")||"";
  const service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")||"";
  if(!url||!anon||!service)return respond(503,{error:"Supabase server keys unavailable"});
  const client=createClient(url,anon,{auth:{persistSession:false}});
  const {data:{user},error:userError}=await client.auth.getUser(token);
  if(userError||!user)return respond(401,{error:"Invalid login session"});
  const body=await req.json().catch(()=>({}));
  const isTest=body?.action==="self_test";
  const isFriend=body?.action==="friend_request";
  const isDeclined=body?.action==="declined";
  const challengeId=body?.challenge_id;
  if(isFriend&&!uuid(body?.target_id))return respond(400,{error:"Invalid player"});
  if(!isTest&&!isFriend&&!uuid(challengeId))return respond(400,{error:"Invalid challenge ID"});
  const admin=createClient(url,service,{auth:{persistSession:false}});
  let c:any;
  if(isFriend){
   // One push per pending request the caller sent (push_sent_at claims it).
   const a=user.id<body.target_id?user.id:body.target_id,b=user.id<body.target_id?body.target_id:user.id;
   const {data:fr}=await admin.from("chess_friendships").update({push_sent_at:new Date().toISOString()})
    .eq("user_a",a).eq("user_b",b).eq("requested_by",user.id).eq("status","pending").is("push_sent_at",null)
    .select("id").maybeSingle();
   if(!fr)return respond(200,{configured:true,sent:0,already_sent:true});
   c={id:fr.id,challenger_id:user.id,target_id:body.target_id,status:"pending",kind:"friend",
      expires_at:new Date(Date.now()+86400000).toISOString(),push_sent_at:null};
  } else if(isTest){
   c={id:null,challenger_id:user.id,target_id:user.id,status:"pending",kind:"play",
      expires_at:new Date(Date.now()+60000).toISOString(),push_sent_at:null};
  } else if(isDeclined){
   // Only the invited player, only for an invite they declined in the last 2 minutes; the push goes to the sender.
   const {data:ch}=await admin.from("chess_challenges")
    .select("id,challenger_id,target_id,status,kind,responded_at").eq("id",challengeId).maybeSingle();
   if(!ch||ch.target_id!==user.id)return respond(403,{error:"Not your invite"});
   if(ch.status!=="declined"||!ch.responded_at||Date.now()-Date.parse(ch.responded_at)>120000)
    return respond(409,{error:"Invite was not just declined"});
   c={id:ch.id,challenger_id:user.id,target_id:ch.challenger_id,status:"declined",kind:ch.kind==="saved"?"saved":"play",
      expires_at:new Date(Date.now()+600000).toISOString(),push_sent_at:null};
  } else {
   const {data:challenge,error:challengeError}=await admin.from("chess_challenges")
    .select("id,challenger_id,target_id,status,expires_at,push_sent_at,kind")
    .eq("id",challengeId).maybeSingle();
   if(challengeError)return respond(500,{error:"Unable to load challenge"});
   if(!challenge||challenge.challenger_id!==user.id)return respond(403,{error:"Not your challenge"});
   if(challenge.status!=="pending"||Date.parse(challenge.expires_at)<=Date.now())
    return respond(409,{error:"Challenge is not active"});
   if(challenge.push_sent_at)return respond(200,{configured:true,sent:0,already_sent:true});
   c=challenge;
  }
  let publicKey=Deno.env.get("CHESS_VAPID_PUBLIC_KEY")||"";
  let privateKey=Deno.env.get("CHESS_VAPID_PRIVATE_KEY")||"";
  if(!publicKey||!privateKey){
   // This project already has Supabase Vault; keep the private signing key
   // encrypted there and only fetch it using this service-role Edge Function.
   const {data:keys,error:keysError}=await admin.rpc("chess_vapid_config");
   if(keysError)console.warn("Chess push signing key lookup failed",keysError.code||"unknown");
   else {publicKey=keys?.publicKey||"";privateKey=keys?.privateKey||"";}
  }
  if(!publicKey||!privateKey){
   console.warn("Chess push signing keys unavailable");
   return respond(200,{configured:false,sent:0,error:"Push signing keys unavailable"});
  }
  const {data:subs,error:subsError}=await admin.from("chess_push_subscriptions")
   .select("id,endpoint,p256dh,auth").eq("user_id",c.target_id).limit(10);
  if(subsError)return respond(500,{error:"Push subscriptions unavailable"});
  if(!subs?.length)return respond(200,{configured:true,sent:0});
  // An atomic update prevents repeated push spam if the client retries the request.
  if(!isTest&&!isFriend&&!isDeclined){
   const {data:claimed,error:claimError}=await admin.from("chess_challenges")
    .update({push_sent_at:new Date().toISOString()}).eq("id",c.id)
    .is("push_sent_at",null).eq("status","pending")
    .gt("expires_at",new Date().toISOString()).select("id").maybeSingle();
   if(claimError)return respond(500,{error:"Could not lock notification"});
   if(!claimed)return respond(200,{configured:true,sent:0,already_sent:true});
  }
  const {data:sender}=await admin.from("chess_profiles")
   .select("display_name").eq("id",user.id).maybeSingle();
  const name=String(sender?.display_name||"A family member").slice(0,40);
  const saved=c.kind==="saved",friend=c.kind==="friend";
  webpush.setVapidDetails("mailto:no-reply@auth.allseasonpestllc.com",publicKey,privateKey);
  const message=JSON.stringify(isDeclined?{
   title:"Invite declined",
   body:name+(c.kind==="saved"?" declined your saved game. It’s still in Saved games.":" declined your invite to play."),
   url:"/",tag:"chess-declined-"+c.id
  }:{
   title:isTest?"Chess test":friend?"Friend request":saved?"Pick up your saved game":"Chess invite",
   body:isTest?"Notifications are working on this device.":friend?name+" wants to be friends on Chess. Tap Online to accept.":saved
    ?name+" wants to continue your saved game. Accept within 10 minutes."
    :name+" invited you to play. Accept within 60 seconds.",
   url:isTest||friend?"/":"/?challenge="+c.id,
   tag:isTest?"chess-push-self-test":friend?"chess-friend-"+c.id:"chess-challenge-"+c.id
  });
  const ttl=isDeclined?600:friend?86400:Math.max(1,Math.min(saved?600:60,Math.ceil((Date.parse(c.expires_at)-Date.now())/1000)));
  let sent=0,failed=0;
  const failureCodes: string[]=[];
  await Promise.all(subs.map(async sub=>{
   try{
    await webpush.sendNotification({
      endpoint:sub.endpoint,keys:{p256dh:sub.p256dh,auth:sub.auth}
    },message,{TTL:ttl,urgency:"high"});
    sent++;
   }catch(e){
    failed++;
    const code=typeof e==="object"&&e!==null&&"statusCode" in e ?
      String((e as any).statusCode) : "transport";
    failureCodes.push(code);
    console.warn("Chess push provider rejected notification",code);
    if(e&&typeof e==="object"&&"statusCode" in e&&
      ((e as any).statusCode===404||(e as any).statusCode===410)){
      await admin.from("chess_push_subscriptions").delete().eq("id",sub.id);
    }
   }
  }));
  // If the provider rejected every delivery, do not permanently consume
  // the one notification attempt. This allows a retry within the window.
  if(isFriend&&sent===0&&failed>0)await admin.from("chess_friendships").update({push_sent_at:null}).eq("id",c.id);
  if(!isTest&&!isFriend&&!isDeclined&&sent===0&&failed>0){
   await admin.from("chess_challenges").update({push_sent_at:null})
     .eq("id",c.id).eq("status","pending");
  }
  return respond(200,{configured:true,sent,failed,
    failureCodes:[...new Set(failureCodes)].slice(0,5)});

 }catch(e){
  console.error("Chess challenge push failed",e instanceof Error?e.message:"unknown");
  return respond(500,{error:"Push delivery failed"});
 }
});
