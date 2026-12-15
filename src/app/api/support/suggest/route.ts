import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
export async function POST(request:Request){
 const apiKey=process.env.OPENAI_API_KEY;
 if(!apiKey)return NextResponse.json({error:"AI draft needs OPENAI_API_KEY configured on the server."},{status:503});
 try{
  const token=request.headers.get("authorization")?.replace(/^Bearer\s+/i,"");
  const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if(!token||!url||!key)return NextResponse.json({error:"Sign in as a support agent to draft replies."},{status:401});
  const db=createClient(url,key,{global:{headers:{Authorization:"Bearer "+token}}});
  const {data:{user},error:authError}=await db.auth.getUser(token);
  if(authError||!user)return NextResponse.json({error:"Please sign in again."},{status:401});
  const {data:profile}=await db.from("user_profiles").select("role").eq("user_id",user.id).maybeSingle();
  if(!["admin","manager","support"].includes(profile?.role??""))return NextResponse.json({error:"Support team access is required."},{status:403});
  const {subject,category,messages}=await request.json();
  const context=Array.isArray(messages)?messages.slice(-8).map((m:{sender?:string;body?:string})=>(m.sender==="customer"?"Customer: ":"Agent: ")+String(m.body??"").slice(0,700)).join("\n"):"";
  const response=await fetch("https://api.openai.com/v1/responses",{method:"POST",headers:{Authorization:"Bearer "+apiKey,"Content-Type":"application/json"},body:JSON.stringify({model:"gpt-6-luna",instructions:"Draft one warm, concise customer support reply for Kapur Chupur, a Bangladesh clothing atelier. Do not invent order facts, policies, stock, delivery dates, or refunds. Ask one clear question if details are missing. Return only the reply text.",input:"Subject: "+String(subject??"").slice(0,180)+"\nCategory: "+String(category??"").slice(0,80)+"\nConversation:\n"+context,max_output_tokens:220})});
  const result=await response.json();
  if(!response.ok)return NextResponse.json({error:result.error?.message??"Draft generation failed."},{status:502});
  const reply=result.output?.flatMap((item:{content?:{type:string;text?:string}[]})=>item.content??[]).filter((item:{type:string})=>item.type==="output_text").map((item:{text?:string})=>item.text??"").join("").trim();
  if(!reply)return NextResponse.json({error:"No draft was returned."},{status:502});
  return NextResponse.json({reply});
 }catch{return NextResponse.json({error:"Could not draft a reply for this conversation."},{status:400});}
}

