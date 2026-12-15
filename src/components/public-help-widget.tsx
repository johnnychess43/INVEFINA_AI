"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { Bot, X, Send, Sparkles, MessageCircle, Minimize2 } from "lucide-react";

type Message={role:"user"|"model";content:string};
const starters=["What is INVEFINA AI?","How do I create a budget?","How can I start saving?","Do I need an account to explore?"];

export default function PublicHelpWidget(){
 const [open,setOpen]=useState(false);
 const [messages,setMessages]=useState<Message[]>([{role:"model",content:"Hi! I'm the INVEFINA guide. Ask me what this app does, how its tools work, or how to get started. You can explore help here without signing in."}]);
 const [input,setInput]=useState("");
 const [loading,setLoading]=useState(false);
 const [error,setError]=useState("");
 const bottom=useRef<HTMLDivElement>(null);
 useEffect(()=>{bottom.current?.scrollIntoView({behavior:"smooth"});},[messages,open]);
 async function send(text:string){
  const question=text.trim();if(!question||loading)return;
  const next=[...messages,{role:"user" as const,content:question}];
  setMessages(next);setInput("");setError("");setLoading(true);
  try{
   const response=await fetch("/api/public-assistant",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({question,history:next.slice(-7,-1)})});
   const data=await response.json();
   if(!response.ok)throw new Error(data.error||"I couldn't answer just now. Please try again.");
   setMessages(current=>[...current,{role:"model",content:String(data.answer)}]);
  }catch(e){setError(e instanceof Error?e.message:"Something went wrong.");}
  finally{setLoading(false);}
 }
 function submit(e:FormEvent){e.preventDefault();void send(input);}
 return <div className="fixed bottom-5 right-5 z-[100] flex flex-col items-end gap-3">
  {open&&<section aria-label="INVEFINA public AI help" className="flex h-[min(560px,calc(100vh-110px))] w-[min(390px,calc(100vw-28px))] flex-col overflow-hidden rounded-3xl border border-emerald-200 bg-white shadow-[0_20px_70px_rgba(0,0,0,.24)]">
   <header className="flex items-center gap-3 bg-[#064e3b] px-4 py-4 text-white">
    <span className="grid h-10 w-10 place-items-center rounded-2xl bg-emerald-400/20 text-emerald-200"><Bot size={22}/></span>
    <div className="min-w-0 flex-1"><p className="text-sm font-semibold">INVEFINA AI Guide</p><p className="mt-0.5 text-[11px] text-emerald-100/85">Here to help you explore</p></div>
    <button type="button" onClick={()=>setOpen(false)} aria-label="Minimize help chat" className="rounded-lg p-2 text-white/80 hover:bg-white/10"><Minimize2 size={18}/></button>
    <button type="button" onClick={()=>setOpen(false)} aria-label="Close help chat" className="rounded-lg p-2 text-white/80 hover:bg-white/10"><X size={18}/></button>
   </header>
   <div className="flex-1 space-y-3 overflow-y-auto bg-[#f0fdf4] p-4">
    <div className="mb-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-[11px] leading-5 text-emerald-950"><Sparkles size={13} className="mr-1 inline text-emerald-600"/> Ask about features and getting started. Sign in is only needed to use personal finance tools and view your own data.</div>
    {messages.map((m,i)=><div key={i} className={m.role==="user"?"ml-auto max-w-[88%] rounded-2xl rounded-br-md bg-[#15803d] px-3.5 py-3 text-sm leading-6 text-white":"max-w-[92%] whitespace-pre-wrap rounded-2xl rounded-bl-md border border-emerald-100 bg-white px-3.5 py-3 text-sm leading-6 text-[#173b2a] shadow-sm"}>{m.content}</div>)}
    {loading&&<div className="w-fit rounded-2xl border border-emerald-100 bg-white px-4 py-3 text-xs text-emerald-800 shadow-sm">Thinking…</div>}
    {error&&<p role="alert" className="text-xs text-red-600">{error}</p>}
    {messages.length===1&&!loading&&<div className="flex flex-wrap gap-2">{starters.map(s=><button key={s} type="button" onClick={()=>void send(s)} className="rounded-full border border-emerald-300 bg-white px-3 py-2 text-left text-[11px] text-emerald-900 transition hover:border-emerald-500 hover:bg-emerald-100">{s}</button>)}</div>}
    <div ref={bottom}/>
   </div>
   <form onSubmit={submit} className="flex items-end gap-2 border-t border-emerald-100 bg-white p-3">
    <textarea value={input} onChange={e=>setInput(e.target.value)} onKeyDown={e=>{if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();void send(input);}}} rows={1} maxLength={1000} placeholder="Ask me anything about the app…" className="max-h-24 min-h-11 flex-1 resize-y rounded-xl border border-emerald-200 bg-emerald-50/60 px-3 py-3 text-sm text-emerald-950 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"/>
    <button type="submit" disabled={!input.trim()||loading} aria-label="Send message" className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[#15803d] text-white transition hover:bg-[#166534] disabled:opacity-40"><Send size={17}/></button>
   </form>
   <p className="bg-white px-4 pb-3 text-[10px] text-emerald-700/70">General app help and financial education · No personal account data is accessed.</p>
  </section>}
  <button type="button" onClick={()=>setOpen(v=>!v)} aria-label={open?"Close INVEFINA AI help":"Open INVEFINA AI help"} className="flex items-center gap-2 rounded-full bg-[#15803d] px-4 py-3.5 text-sm font-semibold text-white shadow-[0_8px_30px_rgba(0,0,0,.25)] ring-1 ring-emerald-300/50 transition hover:-translate-y-0.5 hover:bg-[#166534]">
   {open?<X size={19}/>:<span className="grid h-7 w-7 place-items-center rounded-full bg-emerald-100 text-emerald-900"><MessageCircle size={17}/></span>}
   {open?"Close help":"Ask INVEFINA"}
  </button>
 </div>;
}
