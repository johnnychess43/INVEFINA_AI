import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
export const dynamic = "force-dynamic";
export async function GET(){
 const supabase=await createClient();
 const {data:{user}}=await supabase.auth.getUser();
 if(!user)return NextResponse.json({error:"Please sign in."},{status:401});
 const {data,error}=await supabase.from("assistant_messages").select("id,role,content,created_at").eq("user_id",user.id).order("created_at",{ascending:true}).limit(200);
 if(error)return NextResponse.json({error:"Could not load saved chat history."},{status:500});
 return NextResponse.json({messages:data||[]});
}
export async function POST(request:Request){
 const supabase=await createClient();
 const {data:{user}}=await supabase.auth.getUser();
 if(!user)return NextResponse.json({error:"Please sign in."},{status:401});
 const body=await request.json().catch(()=>({}));
 const role=body.role;
 const content=typeof body.content==="string"?body.content.trim():"";
 if((role!=="user"&&role!=="model")||!content||content.length>10000)return NextResponse.json({error:"Invalid chat message."},{status:400});
 const {data,error}=await supabase.from("assistant_messages").insert({user_id:user.id,role,content}).select("id,role,content,created_at").single();
 if(error)return NextResponse.json({error:"Could not save this message."},{status:500});
 return NextResponse.json({message:data});
}