"use client";

import Link from "next/link";
import { FormEvent, useEffect, useRef, useState } from "react";
import { ArrowLeft, Bot, Send, Sparkles, UserRound, Volume2, Square, Mic, MicOff, GraduationCap } from "lucide-react";

type Message = { role: "user" | "model"; content: string };
type RecognitionResult = { 0: { transcript: string }; isFinal: boolean };
type RecognitionEvent = { resultIndex: number; results: ArrayLike<RecognitionResult> };
type RecognitionErrorEvent = { error: string };
type RecognitionInstance = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: RecognitionEvent) => void) | null;
  onerror: ((event: RecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};
type SpeechWindow = Window & {
  SpeechRecognition?: new () => RecognitionInstance;
  webkitSpeechRecognition?: new () => RecognitionInstance;
};

const suggestions = [
  "Where do I record my income and expenses?",
  "How do I create a budget or savings goal?",
  "What does each section of INVEFINA do?",
  "How do I use the dark and light mode toggle?",
  "How can I reduce my spending this month?",
  "Explain my cash flow in simple terms.",
  "What is the difference between saving and investing?",
  "How should I approach paying off debt?",
];

export default function AssistantPage() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [question, setQuestion] = useState("");
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [speakingIndex, setSpeakingIndex] = useState<number | null>(null);
  const [voiceMode, setVoiceMode] = useState(false);
  const [listening, setListening] = useState(false);
  const recognitionRef = useRef<RecognitionInstance | null>(null);
  const voiceModeRef = useRef(false);

  useEffect(() => {
    voiceModeRef.current = voiceMode;
  }, [voiceMode]);

  useEffect(() => {
    let active = true;
    fetch("/api/assistant/history")
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Could not load saved chats.");
        if (!active) return;
        setConversationId(data.conversationId || null);
        setMessages(data.messages?.length
          ? data.messages.map((item: { role: "user" | "model"; content: string }) => ({ role: item.role, content: item.content }))
          : [{ role: "model", content: "Hello! I'm INVEFINA AI. I can help you understand your recorded finances, build better money habits, and learn about financial topics. I can also show you around INVEFINA. Ask me where to record a transaction, create a budget, track a savings goal, or manage debt. What would you like help with?" }]);
      })
      .catch((err) => { if (active) setError(err instanceof Error ? err.message : "Could not load chat history."); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
      if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
    };
  }, []);

  function startListening() {
    const speechWindow = window as SpeechWindow;
    const Recognition = speechWindow.SpeechRecognition || speechWindow.webkitSpeechRecognition;
    if (!Recognition) {
      setError("Microphone speech recognition is not supported in this browser. Please use the latest Chrome or Edge.");
      return;
    }
    if (loading || speakingIndex !== null) return;
    setError("");
    const recognition = new Recognition();
    recognition.lang = "en-US";
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.onresult = (event) => {
      const transcript = Array.from(event.results)
        .slice(event.resultIndex)
        .filter((result) => result.isFinal)
        .map((result) => result[0].transcript)
        .join(" ")
        .trim();
      if (transcript) void sendMessage(undefined, transcript, true);
    };
    recognition.onerror = (event) => {
      setListening(false);
      if (event.error !== "no-speech" && event.error !== "aborted") {
        setError(event.error === "not-allowed"
          ? "Microphone access is blocked. Allow microphone permission in your browser's address bar, then try again."
          : `Microphone issue: ${event.error}. Please try again.`);
      }
    };
    recognition.onend = () => setListening(false);
    recognitionRef.current = recognition;
    try {
      recognition.start();
      setListening(true);
    } catch {
      setListening(false);
      setError("The microphone could not start. Please try again.");
    }
  }

  function stopVoiceSession() {
    voiceModeRef.current = false;
    setVoiceMode(false);
    recognitionRef.current?.stop();
    setListening(false);
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    setSpeakingIndex(null);
  }

  function speakReply(content: string, index: number, resumeConversation = false) {
    if (!("speechSynthesis" in window)) {
      setError("Voice playback is not supported by this browser. Try a recent version of Chrome or Edge.");
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(content);
    utterance.lang = "en-US";
    utterance.rate = 0.96;
    utterance.pitch = 1;
    utterance.onstart = () => setSpeakingIndex(index);
    utterance.onend = () => {
      setSpeakingIndex(null);
      if (resumeConversation && voiceModeRef.current) startListening();
    };
    utterance.onerror = () => setSpeakingIndex(null);
    setSpeakingIndex(index);
    window.speechSynthesis.speak(utterance);
  }

  function stopSpeaking() {
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    setSpeakingIndex(null);
  }

  async function sendMessage(event?: FormEvent, suggested?: string, fromVoice = false) {
    event?.preventDefault();
    const text = (suggested ?? question).trim();
    if (!text || loading) return;
    if (!conversationId) { setError("Your saved chat is still loading. Please try again in a moment."); return; }
    const previous = messages.filter((message, index) => !(index === 0 && message.role === "model"));
    setMessages((current) => [...current, { role: "user", content: text }]);
    setQuestion("");
    setError("");
    setLoading(true);
    try {
      const savedUser = await fetch("/api/assistant/history", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ conversationId, role: "user", content: text }),
      });
      if (!savedUser.ok) throw new Error("Your message could not be saved. Please try again.");
      const response = await fetch("/api/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: text, history: previous.slice(-10) }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to get a response.");
      const answer = String(data.answer ?? "I couldn't prepare a response. Please try again.");
      const savedAssistant = await fetch("/api/assistant/history", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ conversationId, role: "model", content: answer }),
      });
      if (!savedAssistant.ok) setError("The reply arrived, but could not be saved to your chat history.");
      setMessages((current) => {
        const next = [...current, { role: "model" as const, content: answer }];
        if (fromVoice && voiceModeRef.current) {
          // Speech is started after the message is committed below.
        }
        return next;
      });
      if (fromVoice && voiceModeRef.current) {
        const replyIndex = messages.length + 1;
        speakReply(answer, replyIndex, true);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
      if (fromVoice && voiceModeRef.current) startListening();
    } finally {
      setLoading(false);
    }
  }

  function beginVoiceSession() {
    if (!("speechSynthesis" in window)) {
      setError("Voice playback is not supported in this browser. Please use Chrome or Edge.");
      return;
    }
    setVoiceMode(true);
    voiceModeRef.current = true;
    const welcome = "Welcome to your INVEFINA interactive learning session. What money topic would you like us to explore together today?";
    setMessages((current) => [...current, { role: "model", content: welcome }]);
    speakReply(welcome, messages.length, true);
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
          <p className="mt-2 max-w-2xl text-sm text-[#718078]">Ask about your finances or let INVEFINA guide you through every section of the app, explain what each feature does, and show you where to go.</p>
        </div>
        <div className="mb-5 rounded-3xl border border-[#dce9df] bg-white p-5 shadow-sm sm:flex sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#eaf7ef] text-[#15945b]"><GraduationCap size={23} /></div>
            <div><h2 className="font-semibold">Interactive Teaching Session</h2><p className="mt-1 max-w-xl text-sm text-[#718078]">Talk naturally with INVEFINA. Learn money concepts, ask follow-up questions, and practise with mini quizzes.</p></div>
          </div>
          <div className="mt-4 flex shrink-0 gap-2 sm:mt-0">
            {!voiceMode ? (
              <button type="button" onClick={beginVoiceSession} className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0d2b20] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[#15945b]"><Mic size={17} /> Start teaching</button>
            ) : (
              <button type="button" onClick={stopVoiceSession} className="inline-flex items-center justify-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700 transition hover:bg-red-100"><Square size={15} /> End session</button>
            )}
          </div>
        </div>
        <div className="flex min-h-[62vh] flex-col overflow-hidden rounded-3xl border border-[#e5ece7] bg-white shadow-sm">
          <div className="flex items-center gap-3 border-b border-[#edf1ee] px-5 py-4">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#eaf7ef] text-[#15945b]"><Bot size={23} /></div>
            <div><p className="font-semibold">INVEFINA AI</p><p className="text-xs text-[#829087]">App navigation · Financial education · Account-aware insights</p></div>
            <span className="ml-auto rounded-full bg-[#edf8f1] px-3 py-1 text-xs font-semibold text-[#137b4c]">{voiceMode ? "Teaching mode" : "Ready"}</span>
          </div>
          <div className="flex-1 space-y-5 overflow-y-auto p-4 sm:p-6">
            {messages.map((message, index) => (
              <div key={index} className={`flex gap-3 ${message.role === "user" ? "justify-end" : "justify-start"}`}>
                {message.role === "model" && <div className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#eaf7ef] text-[#15945b]"><Bot size={17} /></div>}
                <div className="max-w-[88%]">
                  <div className={`whitespace-pre-wrap rounded-2xl px-4 py-3 text-sm leading-6 ${message.role === "user" ? "bg-[#0d2b20] text-white" : "bg-[#f2f6f3] text-[#263a30]"}`}>{message.content}</div>
                  {message.role === "model" && <div className="mt-2 flex items-center gap-2"><button type="button" onClick={() => speakReply(message.content, index)} className="inline-flex items-center gap-1.5 rounded-full border border-[#dce6de] px-3 py-1.5 text-xs font-medium text-[#426052] transition hover:border-[#15945b] hover:bg-[#f3faf5]">{speakingIndex === index ? <Square size={13} /> : <Volume2 size={14} />}{speakingIndex === index ? "Stop" : "Read aloud"}</button></div>}
                </div>
                {message.role === "user" && <div className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#e9eeeb] text-[#52645a]"><UserRound size={17} /></div>}
              </div>
            ))}
            {loading && <div className="flex items-center gap-3 text-sm text-[#718078]"><div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#eaf7ef] text-[#15945b]"><Sparkles size={17} /></div>INVEFINA is thinking…</div>}
            {listening && <div className="ml-11 inline-flex items-center gap-2 rounded-full bg-[#eaf7ef] px-3 py-2 text-xs font-semibold text-[#137b4c]"><span className="h-2 w-2 animate-pulse rounded-full bg-[#15945b]" /> Listening… speak now</div>}
            {error && <div className="ml-11 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">{error}</div>}
            {(messages.length === 0 || (messages.length === 1 && messages[0].role === "model")) && <div className="ml-11 flex flex-wrap gap-2">{suggestions.map((suggestion) => <button key={suggestion} onClick={() => sendMessage(undefined, suggestion)} className="rounded-full border border-[#dce6de] px-3 py-2 text-left text-xs text-[#52645a] transition hover:border-[#15945b] hover:bg-[#f3faf5]">{suggestion}</button>)}</div>}
          </div>
          <form onSubmit={sendMessage} className="border-t border-[#edf1ee] p-4 sm:p-5">
            <div className="flex items-end gap-3 rounded-2xl border border-[#dce6de] bg-[#fbfdfb] p-2 focus-within:border-[#15945b]">
              <textarea value={question} onChange={(event) => setQuestion(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); void sendMessage(); } }} placeholder="Ask about budgeting, saving, debt, or financial concepts…" rows={2} maxLength={2000} className="max-h-36 min-h-[48px] flex-1 resize-y bg-transparent px-2 py-2 text-sm outline-none placeholder:text-[#9aa69e]" />
              <button type="submit" disabled={!question.trim() || loading} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#0d2b20] text-white transition hover:bg-[#15945b] disabled:cursor-not-allowed disabled:opacity-40" aria-label="Send message"><Send size={18} /></button>
            </div>
            <div className="mt-2 flex items-center justify-between gap-3">
              <p className="text-[11px] text-[#9aa69e]">AI can make mistakes. Educational information only — not licensed financial advice. Never share passwords, PINs, or card details.</p>
              {voiceMode ? <button type="button" onClick={() => listening ? recognitionRef.current?.stop() : startListening()} disabled={loading || speakingIndex !== null} className="inline-flex shrink-0 items-center gap-1.5 text-xs font-semibold text-[#15945b] disabled:opacity-40">{listening ? <MicOff size={14} /> : <Mic size={14} />}{listening ? "Stop listening" : "Talk to INVEFINA"}</button> : speakingIndex !== null ? <button type="button" onClick={stopSpeaking} className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-[#15945b]"><Square size={12} /> Stop voice</button> : null}
            </div>
          </form>
        </div>
        <p className="mt-3 text-center text-xs text-[#829087]">Voice conversations use your browser's speech features. Microphone permission is required; Chrome and Edge are recommended.</p>
      </section>
    </main>
  );
}
