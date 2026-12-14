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
  {open&&<section aria-label="INVEFINA public AI help" className="flex h-[min( min(620px,calc(100vh-110px)),560px)] w-[min( min(390px,calc(100vw-28px)),390px)] flex-col overflow-hidden rounded-3xl border border-[#dce9e0] bg-white shadow-[0_20px_70px_rgba(0,0,0,.24)]">
   <header className="flex items-center gap-3 bg-[#09271b] px-4 py-4 text-white">
    <span className="grid h-10 w-10 place-items-center rounded-2xl bg-emerald-400/15 text-emerald-200"><Bot size={22}/></span>
    <div className="min-w-0 flex-1"><p className="text-sm font-semibold">INVEFINA AI Guide</p><p className="mt-0.5 text-[11px] text-emerald-100/75">Here to help you explore</p></div>
    <button type="button" onClick={()=>setOpen(false)} aria-label="Minimize help chat" className="rounded-lg p-2 text-white/80 hover:bg-white/10"><Minimize2 size={18}/></button>
    <button type="button" onClick={()=>setOpen(false)} aria-label="Close help chat" className="rounded-lg p-2 text-white/80 hover:bg-white/10"><X size={18}/></button>
   </header>
   <div className="flex-1 space-y-3 overflow-y-auto bg-[#f6faf7] p-4">
    <div className="mb-2 rounded-xl border border-emerald-100 bg-emerald-50 px-3 py-2 text-[11px] leading-5 text-emerald-900"><Sparkles size={13} className="mr-1 inline"/> Ask about features and getting started. Sign in is only needed to use personal finance tools and view your own data.</div>
    {messages.map((m,i)=><div key={i} className={m.role==="user"?"ml-auto max-w-[88%] rounded-2xl rounded-br-md bg-[#0d3a28] px-3.5 py-3 text-sm leading-6 text-white":"max-w-[92%] whitespace-pre-wrap rounded-2xl rounded-bl-md border border-[#e6eee8] bg-white px-3.5 py-3 text-sm leading-6 text-[#24382d] shadow-sm"}>{m.content}</div>)}
    {loading&&<div className="w-fit rounded-2xl bg-white px-4 py-3 text-xs text-[#718078] shadow-sm">Thinking…</div>}
    {error&&<p role="alert" className="text-xs text-red-600">{error}</p>}
    {messages.length===1&&!loading&&<div className="flex flex-wrap gap-2">{starters.map(s=><button key={s} type="button" onClick={()=>void send(s)} className="rounded-full border border-emerald-200 bg-white px-3 py-2 text-left text-[11px] text-emerald-900 hover:bg-emerald-50">{s}</button>)}</div>}
    <div ref={bottom}/>
   </div>
   <form onSubmit={submit} className="flex items-end gap-2 border-t border-[#e8eee9] bg-white p-3">
    <textarea value={input} onChange={e=>setInput(e.target.value)} onKeyDown={e=>{if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();void send(input);}}} rows={1} maxLength={1000} placeholder="Ask me anything about the app…" className="max-h-24 min-h-11 flex-1 resize-y rounded-xl border border-[#dce6de] bg-[#f8faf8] px-3 py-3 text-sm text-[#10231a] outline-none focus:border-emerald-500"/>
    <button type="submit" disabled={!input.trim()||loading} aria-label="Send message" className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[#0d3a28] text-white hover:bg-[#15583c] disabled:opacity-40"><Send size={17}/></button>
   </form>
   <p className="bg-white px-4 pb-3 text-[10px] text-[#829087]">General app help and financial education · No personal account data is accessed.</p>
  </section>}
  <button type="button" onClick={()=>setOpen(v=>!v)} aria-label={open?"Close INVEFINA AI help":"Open INVEFINA AI help"} className="flex items-center gap-2 rounded-full bg-[#0b3525] px-4 py-3.5 text-sm font-semibold text-white shadow-[0_8px_30px_rgba(0,0,0,.25)] ring-1 ring-emerald-300/30 transition hover:-translate-y-0.5 hover:bg-[#14563b]">
   {open?<X size={19}/>:<span className="grid h-7 w-7 place-items-center rounded-full bg-emerald-300 text-[#07301e]"><MessageCircle size={17}/></span>}
   {open?"Close help":"Ask INVEFINA"}
  </button>
 </div>;
}