import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
export const dynamic = "force-dynamic";
export async function GET() {
 const supabase=await createClient();
 const {data:{user}}=await supabase.auth.getUser();
 if(!user)return NextResponse.json({error:"Please sign in again."},{status:401});
 const {data:profile}=await supabase.from("profiles").select("full_name,currency_code").eq("id",user.id).maybeSingle();
 const currency=profile?.currency_code||"KES";
 const start=new Date(new Date().getFullYear(),new Date().getMonth(),1).toISOString().slice(0,10);
 const trendStart=new Date(new Date().getFullYear(),new Date().getMonth()-5,1).toISOString().slice(0,10);
 const [tx,monthTx,trendRows,budgets,goals,debts]=await Promise.all([
  supabase.from("transactions").select("id,type:transaction_type,amount,currency:currency_code,category,description,transaction_date").eq("user_id",user.id).order("transaction_date",{ascending:false}).limit(7),
  supabase.from("transactions").select("type:transaction_type,amount,currency:currency_code,transaction_date").eq("user_id",user.id).eq("currency_code",currency).gte("transaction_date",start),
  supabase.from("transactions").select("type:transaction_type,amount,transaction_date").eq("user_id",user.id).eq("currency_code",currency).gte("transaction_date",trendStart),
  supabase.from("budgets").select("id").eq("user_id",user.id),
  supabase.from("savings_goals").select("id,name,target_amount,current_amount,currency_code").eq("user_id",user.id).eq("status","active"),
  supabase.from("debts").select("remaining_amount").eq("user_id",user.id).neq("status","paid")
 ]);
 const month=monthTx.data||[];
 const matching=(goals.data||[]).filter(g=>g.currency_code===currency);
 const trend=Array.from({length:6},(_,i)=>{const date=new Date(new Date().getFullYear(),new Date().getMonth()-5+i,1);const key=date.getFullYear()+"-"+String(date.getMonth()+1).padStart(2,"0");const rows=(trendRows.data||[]).filter(t=>t.transaction_date.slice(0,7)===key);return {label:date.toLocaleDateString("en",{month:"short"}),income:rows.filter(t=>t.type==="income").reduce((a,t)=>a+Number(t.amount||0),0),expenses:rows.filter(t=>t.type==="expense").reduce((a,t)=>a+Number(t.amount||0),0)};});
 return NextResponse.json({
  name:profile?.full_name||user.email?.split("@")[0]||"there",currency,
  income:month.filter(t=>t.type==="income").reduce((a,t)=>a+Number(t.amount||0),0),
  expenses:month.filter(t=>t.type==="expense").reduce((a,t)=>a+Number(t.amount||0),0),
  savings:matching.reduce((a,g)=>a+Number(g.current_amount||0),0),
  savingsTarget:matching.reduce((a,g)=>a+Number(g.target_amount||0),0),
  debt:(debts.data||[]).reduce((a,d)=>a+Number(d.remaining_amount||0),0),
  budgets:budgets.data?.length||0,goals:matching,transactions:tx.data||[],trend
 });
}