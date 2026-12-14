"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import { ArrowLeft, Bot, Send, Sparkles, UserRound, Volume2, Square } from "lucide-react";

type Message = { role: "user" | "model"; content: string };

const suggestions = [
  "How can I reduce my spending this month?",
  "Explain my cash flow in simple terms.",
  "What is the difference between saving and investing?",
  "How should I approach paying off debt?",
];

export default function AssistantPage() {
  const [messages, setMessages] = useState<Message[]>([
    { role: "model", content: "Hello! I'm INVEFINA AI. I can help you understand your recorded finances, build better money habits, and learn about financial topics. What would you like to work on today?" },
  ]);
  const [question, setQuestion] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [speakingIndex, setSpeakingIndex] = useState<number | null>(null);

  useEffect(() => {
    return () => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  function speakReply(content: string, index: number) {
    if (!("speechSynthesis" in window)) {
      setError("Voice playback is not supported by this browser. Try a recent version of Chrome or Edge.");
      return;
    }
    if (speakingIndex === index) {
      window.speechSynthesis.cancel();
      setSpeakingIndex(null);
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(content);
    utterance.lang = "en-US";
    utterance.rate = 0.96;
    utterance.pitch = 1;
    utterance.onstart = () => setSpeakingIndex(index);
    utterance.onend = () => setSpeakingIndex(null);
    utterance.onerror = () => setSpeakingIndex(null);
    setSpeakingIndex(index);
    window.speechSynthesis.speak(utterance);
  }

  function stopSpeaking() {
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    setSpeakingIndex(null);
  }

  async function sendMessage(event?: FormEvent, suggested?: string) {
    event?.preventDefault();
    const text = (suggested ?? question).trim();
    if (!text || loading) return;
    const previous = messages.filter((message, index) => !(index === 0 && message.role === "model"));
    const nextMessages = [...messages, { role: "user" as const, content: text }];
    setMessages(nextMessages);
    setQuestion("");
    setError("");
    setLoading(true);
    try {
      const response = await fetch("/api/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: text, history: previous.slice(-10) }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to get a response.");
      setMessages((current) => [...current, { role: "model", content: data.answer }]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#f6f8f6] text-[#10231a]">
      <header className="border-b border-[#e7ede8] bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-5 py-4">
          <Link href="/dashboard" className="inline-flex items-center gap-2 text-sm font-semibold text-[#52645a]"><ArrowLeft size={17} /> Dashboard</Link>
          <Link href="/" className="text-lg font-bold">INVEFINA <span className="text-[#15945b]">AI</span></Link>
        </div>
      </header>
      <section className="mx-auto flex max-w-5xl flex-col px-4 py-7 sm:px-5">
        <div className="mb-6">
          <p className="text-xs font-bold uppercase tracking-[.18em] text-[#15945b]">Your financial companion</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight">AI Financial Assistant</h1>
          <p className="mt-2 max-w-2xl text-sm text-[#718078]">Ask questions, understand your money, and explore practical ways to improve your financial habits.</p>
        </div>
        <div className="flex min-h-[62vh] flex-col overflow-hidden rounded-3xl border border-[#e5ece7] bg-white shadow-sm">
          <div className="flex items-center gap-3 border-b border-[#edf1ee] px-5 py-4">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#eaf7ef] text-[#15945b]"><Bot size={23} /></div>
            <div><p className="font-semibold">INVEFINA AI</p><p className="text-xs text-[#829087]">Financial education · Account-aware insights · Voice replies</p></div>
            <span className="ml-auto rounded-full bg-[#edf8f1] px-3 py-1 text-xs font-semibold text-[#137b4c]">Ready</span>
          </div>
          <div className="flex-1 space-y-5 overflow-y-auto p-4 sm:p-6">
            {messages.map((message, index) => (
              <div key={index} className={`flex gap-3 ${message.role === "user" ? "justify-end" : "justify-start"}`}>
                {message.role === "model" && <div className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#eaf7ef] text-[#15945b]"><Bot size={17} /></div>}
                <div className="max-w-[88%]">
                  <div className={`whitespace-pre-wrap rounded-2xl px-4 py-3 text-sm leading-6 ${message.role === "user" ? "bg-[#0d2b20] text-white" : "bg-[#f2f6f3] text-[#263a30]"}`}>{message.content}</div>
                  {message.role === "model" && (
                    <div className="mt-2 flex items-center gap-2">
                      <button type="button" onClick={() => speakReply(message.content, index)} className="inline-flex items-center gap-1.5 rounded-full border border-[#dce6de] px-3 py-1.5 text-xs font-medium text-[#426052] transition hover:border-[#15945b] hover:bg-[#f3faf5]" aria-label={speakingIndex === index ? "Stop speaking" : "Read reply aloud"}>
                        {speakingIndex === index ? <Square size={13} /> : <Volume2 size={14} />}
                        {speakingIndex === index ? "Stop" : "Read aloud"}
                      </button>
                    </div>
                  )}
                </div>
                {message.role === "user" && <div className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#e9eeeb] text-[#52645a]"><UserRound size={17} /></div>}
              </div>
            ))}
            {loading && <div className="flex items-center gap-3 text-sm text-[#718078]"><div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#eaf7ef] text-[#15945b]"><Sparkles size={17} /></div>INVEFINA is thinking…</div>}
            {error && <div className="ml-11 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">{error}</div>}
            {messages.length === 1 && <div className="ml-11 flex flex-wrap gap-2">{suggestions.map((suggestion) => <button key={suggestion} onClick={() => sendMessage(undefined, suggestion)} className="rounded-full border border-[#dce6de] px-3 py-2 text-left text-xs text-[#52645a] transition hover:border-[#15945b] hover:bg-[#f3faf5]">{suggestion}</button>)}</div>}
          </div>
          <form onSubmit={sendMessage} className="border-t border-[#edf1ee] p-4 sm:p-5">
            <div className="flex items-end gap-3 rounded-2xl border border-[#dce6de] bg-[#fbfdfb] p-2 focus-within:border-[#15945b]">
              <textarea value={question} onChange={(event) => setQuestion(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); sendMessage(); } }} placeholder="Ask about budgeting, saving, debt, or financial concepts…" rows={2} maxLength={2000} className="max-h-36 min-h-[48px] flex-1 resize-y bg-transparent px-2 py-2 text-sm outline-none placeholder:text-[#9aa69e]" />
              <button type="submit" disabled={!question.trim() || loading} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#0d2b20] text-white transition hover:bg-[#15945b] disabled:cursor-not-allowed disabled:opacity-40" aria-label="Send message"><Send size={18} /></button>
            </div>
            <div className="mt-2 flex items-center justify-between gap-3">
              <p className="text-[11px] text-[#9aa69e]">AI can make mistakes. Educational information only — not licensed financial advice. Never share passwords, PINs, or card details.</p>
              {speakingIndex !== null && <button type="button" onClick={stopSpeaking} className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-[#15945b]"><Square size={12} /> Stop voice</button>}
            </div>
          </form>
        </div>
      </section>
    </main>
  );
}
