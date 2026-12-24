import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type ChatMessage = { role: "user" | "model"; content: string };

function total(rows: Array<{ amount?: number | string | null }>) {
  return rows.reduce((sum, row) => sum + Number(row.amount || 0), 0);
}

export async function POST(request: Request) {
  try {
    const declaredLength = Number(request.headers.get("content-length") || 0);
    if (declaredLength > 32 * 1024) return NextResponse.json({ error: "Request is too large." }, { status: 413 });
    const origin = request.headers.get("origin");
    if (origin && new URL(origin).origin !== new URL(request.url).origin) {
      return NextResponse.json({ error: "Cross-origin requests are not allowed." }, { status: 403 });
    }
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Please sign in to use the assistant." }, { status: 401 });

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json({ error: "The AI service is not configured yet. Add GEMINI_API_KEY to the Vercel project environment variables, then redeploy." }, { status: 503 });
    }

    const body = await request.json();
    const question = typeof body.question === "string" ? body.question.trim() : "";
    const history = Array.isArray(body.history) ? body.history as ChatMessage[] : [];
    if (!question || question.length > 2000) {
      return NextResponse.json({ error: "Enter a question between 1 and 2,000 characters." }, { status: 400 });
    }

    const [{ data: profile }, { data: transactions }, { data: budgets }, { data: goals }, { data: debts }] = await Promise.all([
      supabase.from("profiles").select("currency_code,full_name").eq("id", user.id).maybeSingle(),
      supabase.from("transactions").select("transaction_type,amount,currency_code,category,description,transaction_date").eq("user_id", user.id).order("transaction_date", { ascending: false }).limit(100),
      supabase.from("budgets").select("category,amount,currency_code,period_start,period_end").eq("user_id", user.id),
      supabase.from("savings_goals").select("name,target_amount,current_amount,currency_code,status,target_date").eq("user_id", user.id),
      supabase.from("debts").select("debt_name,original_amount,remaining_amount,interest_rate,minimum_payment,currency_code,status,due_date").eq("user_id", user.id),
    ]);

    const currency = profile?.currency_code || "KES";
    const now = new Date();
    const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString().slice(0, 10);
    const monthTransactions = (transactions || []).filter((item) => item.transaction_date >= monthStart && item.currency_code === currency);
    const monthIncome = total(monthTransactions.filter((item) => item.transaction_type === "income"));
    const monthExpenses = total(monthTransactions.filter((item) => item.transaction_type === "expense"));
    const financialContext = {
      preferredCurrency: currency,
      currentMonth: monthStart.slice(0, 7),
      currentMonthIncome: monthIncome,
      currentMonthExpenses: monthExpenses,
      currentMonthNetCashFlow: monthIncome - monthExpenses,
      recentTransactions: (transactions || []).slice(0, 12).map((item) => ({
        type: item.transaction_type, amount: item.amount, currency: item.currency_code,
        category: item.category, description: item.description, date: item.transaction_date,
      })),
      budgets: budgets || [],
      savingsGoals: goals || [],
      debts: debts || [],
    };

    const safeHistory = history
      .filter((item) => item && (item.role === "user" || item.role === "model") && typeof item.content === "string")
      .slice(-10)
      .map((item) => ({ role: item.role, parts: [{ text: item.content.slice(0, 2000) }] }));

    const systemInstruction = `You are INVEFINA AI, a clear, supportive personal-finance education and in-app navigation assistant. You must also help users understand and navigate the INVEFINA AI application. App guide: Overview/Dashboard (/dashboard) shows the user's monthly income, expenses, net cash flow, savings goals, recent activities and six-month income-versus-expense trend; the theme toggle switches dark and light appearance. Activities (/transactions) lets users record income and expenses and review or delete transactions. Budgets (/budgets) lets users set category spending limits and monitor progress. My goals (/savings) lets users create savings goals, add contributions, and track progress or pause/resume goals. Debt plan (/debts) lets users record debts, repayments and track remaining balances. AI assistant (/assistant) answers finance questions, explains concepts, can read replies aloud and offers an interactive voice teaching session where supported. The app stores assistant conversation history for the signed-in user. Explain each feature in plain language, give step-by-step navigation using the exact sidebar labels and routes, and recommend the correct page for a task. If asked how to do something not covered here, say you may need to check rather than inventing a feature. Never claim to click buttons, change settings, create records, or perform actions for the user; guide them through the interface instead. Use the user's supplied account summary when relevant, and distinguish recorded facts from estimates. Explain concepts simply, use the preferred currency ${currency}, and never invent transactions or balances. Offer practical, realistic next steps. You are not a licensed financial adviser: provide general education, explain risks and trade-offs, never guarantee returns, and do not tell users that an investment is certain to profit. Do not request passwords, API keys, PINs, full card numbers, or other secrets. If the data is incomplete, say so and ask a focused question. Keep replies readable and reasonably concise. Account summary (private to this authenticated user): ${JSON.stringify(financialContext)}`;

    const response = await fetch("https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemInstruction }] },
        contents: [...safeHistory, { role: "user", parts: [{ text: question }] }],
        generationConfig: { maxOutputTokens: 800 },
      }),
      signal: AbortSignal.timeout(30000),
    });

    const result = await response.json();
    if (!response.ok) {
      console.error("Gemini request failed:", response.status, result?.error?.message || "Unknown provider error");
      return NextResponse.json({ error: response.status === 429 ? "The AI service is busy or its free quota has been reached. Please try again later." : "The AI service could not answer right now. Please check the Gemini API key and model access." }, { status: 502 });
    }

    const answer = result?.candidates?.[0]?.content?.parts
      ?.map((part: { text?: string }) => part.text || "")
      .join("")
      .trim();
    if (!answer) return NextResponse.json({ error: "The AI service returned an empty response. Please try asking another way." }, { status: 502 });
    return NextResponse.json({ answer });
  } catch (error) {
    console.error("INVEFINA assistant error:", error);
    return NextResponse.json({ error: "Something went wrong while preparing your answer. Please try again." }, { status: 500 });
  }
}
