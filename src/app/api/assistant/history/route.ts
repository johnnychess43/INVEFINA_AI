import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
export const dynamic = "force-dynamic";

export async function GET() {
 const supabase=await createClient();
 const {data:{user}}=await supabase.auth.getUser();
 if(!user)return NextResponse.json({error:"Please sign in."},{status:401});
 let {data:conversation,error:conversationError}=await supabase.from("assistant_conversations").select("id,title").eq("user_id",user.id).order("updated_at",{ascending:false}).limit(1).maybeSingle();
 if(conversationError)return NextResponse.json({error:"Could not load your conversations."},{status:500});
 if(!conversation){
  const created=await supabase.from("assistant_conversations").insert({user_id:user.id,title:"New conversation"}).select("id,title").single();
  if(created.error||!created.data)return NextResponse.json({error:"Could not start a saved conversation."},{status:500});
  conversation=created.data;
 }
 const {data:messages,error}=await supabase.from("assistant_messages").select("id,role,content,created_at").eq("user_id",user.id).eq("conversation_id",conversation.id).order("created_at",{ascending:true}).limit(200);
 if(error)return NextResponse.json({error:"Could not load saved chat history."},{status:500});
 return NextResponse.json({conversationId:conversation.id,messages:messages||[]});
}

export async function POST(request:Request) {
 const supabase=await createClient();
 const {data:{user}}=await supabase.auth.getUser();
 if(!user)return NextResponse.json({error:"Please sign in."},{status:401});
 const body=await request.json().catch(()=>({}));
 const conversationId=typeof body.conversationId==="string"?body.conversationId:"";
 const role=body.role;
 const content=typeof body.content==="string"?body.content.trim():"";
 if(!conversationId||(role!=="user"&&role!=="model")||!content||content.length>8000)return NextResponse.json({error:"Invalid chat message."},{status:400});
 const {data:conversation,error:conversationError}=await supabase.from("assistant_conversations").select("id,title").eq("id",conversationId).eq("user_id",user.id).maybeSingle();
 if(conversationError||!conversation)return NextResponse.json({error:"Conversation not found."},{status:404});
 const {data,error}=await supabase.from("assistant_messages").insert({conversation_id:conversationId,user_id:user.id,role,content}).select("id,role,content,created_at").single();
 if(error)return NextResponse.json({error:"Could not save this message."},{status:500});
 const updates: {updated_at:string;title?:string}={updated_at:new Date().toISOString()};
 if(role==="user"&&conversation.title==="New conversation")updates.title=content.slice(0,60);
 await supabase.from("assistant_conversations").update(updates).eq("id",conversationId).eq("user_id",user.id);
 return NextResponse.json({message:data});
}