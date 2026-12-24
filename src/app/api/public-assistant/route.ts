import { NextResponse } from "next/server";
export const runtime="nodejs";
export const dynamic="force-dynamic";
type ChatMessage={role:"user"|"model";content:string};

export async function POST(request:Request){
 try{
  const declaredLength = Number(request.headers.get("content-length") || 0);
  if (declaredLength > 12 * 1024) return NextResponse.json({error:"Request is too large."},{status:413});
  const origin = request.headers.get("origin");
  if (origin && new URL(origin).origin !== new URL(request.url).origin) {
   return NextResponse.json({error:"Cross-origin requests are not allowed."},{status:403});
  }
  const apiKey=process.env.GEMINI_API_KEY;
  if(!apiKey)return NextResponse.json({error:"The help assistant is temporarily unavailable."},{status:503});
  const body=await request.json();
  const question=typeof body.question==="string"?body.question.trim():"";
  const history=Array.isArray(body.history)?body.history as ChatMessage[]:[];
  if(!question||question.length>1000)return NextResponse.json({error:"Please enter a question under 1,000 characters."},{status:400});
  const safeHistory=history.filter(m=>m&&(m.role==="user"||m.role==="model")&&typeof m.content==="string").slice(-6).map(m=>({role:m.role,parts:[{text:m.content.slice(0,1000)}]}));
  const systemInstruction=`You are the public INVEFINA AI Guide, a friendly help assistant available to visitors before they sign in. Explain the purpose of INVEFINA AI and how to use its features in simple, practical language. INVEFINA AI is a personal finance companion. Its main areas are: Overview/Dashboard for monthly income, expenses, cash flow, savings and recent activity; Activities (/transactions) to record income and expenses; Budgets (/budgets) to set category spending limits; My goals (/savings) to create savings goals and track contributions; Debt plan (/debts) to record debts and repayments; AI assistant (/assistant) for account-aware financial questions and voice learning after sign-in. Visitors can explore this public help chat without an account. Signing in is required to save and manage personal financial records and access private account-aware features. Give clear step-by-step guidance and direct users to sign in or get started when they want to use personal tools. Do not claim to access visitor data, see their account, perform actions, or provide account-specific balances. If a feature's details are unknown, say so rather than inventing. Give general financial education only, explain risk, never guarantee investment returns, and do not claim to be a licensed financial adviser. Never ask for passwords, PINs, API keys, card numbers or secrets. Keep answers concise, welcoming and useful.`;
  const response=await fetch("https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent",{method:"POST",headers:{"Content-Type":"application/json","x-goog-api-key":apiKey},body:JSON.stringify({systemInstruction:{parts:[{text:systemInstruction}]},contents:[...safeHistory,{role:"user",parts:[{text:question}]}],generationConfig:{maxOutputTokens:500}}),signal:AbortSignal.timeout(20000)});
  const result=await response.json();
  if(!response.ok){console.error("Public guide Gemini error:",response.status);return NextResponse.json({error:response.status===429?"The assistant is busy. Please try again shortly.":"The assistant is temporarily unavailable. Please try again."},{status:502});}
  const answer=result?.candidates?.[0]?.content?.parts?.map((p:{text?:string})=>p.text||"").join("").trim();
  if(!answer)return NextResponse.json({error:"I couldn't prepare an answer. Please try again."},{status:502});
  return NextResponse.json({answer});
 }catch(error){console.error("Public INVEFINA guide error:",error);return NextResponse.json({error:"Something went wrong. Please try again."},{status:500});}
}