import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "@/app/auth/actions";

export const dynamic = "force-dynamic";

type Transaction = {
  id: string;
  type: "income" | "expense";
  amount: number | string;
  currency: string;
  category: string | null;
  description: string | null;
  transaction_date: string;
};

function money(value: number, currency: string) {
  return new Intl.NumberFormat("en", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(value);
}

export default async function DashboardPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name,currency_code")
    .eq("id", user.id)
    .maybeSingle();

  const name = profile?.full_name || user.email?.split("@")[0] || "there";
  const currency = profile?.currency_code || "KES";
  const today = new Date();
  const monthStart = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), 1))
    .toISOString()
    .slice(0, 10);

  const [monthResult, recentResult, budgetResult, goalResult, debtResult] = await Promise.all([
    supabase.from("transactions").select("type:transaction_type,amount,currency:currency_code").eq("user_id", user.id).gte("transaction_date", monthStart).eq("currency_code", currency),
    supabase.from("transactions").select("id,type:transaction_type,amount,currency:currency_code,category,description,transaction_date").eq("user_id", user.id).order("transaction_date", { ascending: false }).limit(6),
    supabase.from("budgets").select("id,category,amount,currency:currency_code").eq("user_id", user.id).eq("currency_code", currency),
    supabase.from("savings_goals").select("id,name,target_amount,current_amount,currency:currency_code,status").eq("user_id", user.id).eq("currency_code", currency).eq("status", "active"),
    supabase.from("debts").select("id,remaining_amount,currency:currency_code,status").eq("user_id", user.id).eq("currency_code", currency).neq("status", "paid"),
  ]);

  const monthTransactions = monthResult.data ?? [];
  const income = monthTransactions.filter((t) => t.type === "income").reduce((sum, t) => sum + Number(t.amount || 0), 0);
  const expenses = monthTransactions.filter((t) => t.type === "expense").reduce((sum, t) => sum + Number(t.amount || 0), 0);
  const savings = (goalResult.data ?? []).reduce((sum, goal) => sum + Number(goal.current_amount || 0), 0);
  const savingsTarget = (goalResult.data ?? []).reduce((sum, goal) => sum + Number(goal.target_amount || 0), 0);
  const debtTotal = (debtResult.data ?? []).reduce((sum, debt) => sum + Number(debt.remaining_amount || 0), 0);
  const recentTransactions = (recentResult.data ?? []) as Transaction[];
  const queryErrors = [
    { section: "Monthly transactions", error: monthResult.error },
    { section: "Recent transactions", error: recentResult.error },
    { section: "Budgets", error: budgetResult.error },
    { section: "Savings goals", error: goalResult.error },
    { section: "Debts", error: debtResult.error },
  ].filter((item) => item.error !== null);
  const hasDataError = queryErrors.length > 0;

  const metrics = [
    { label: "Income this month", value: money(income, currency), note: "Recorded income" },
    { label: "Expenses this month", value: money(expenses, currency), note: "Recorded expenses" },
    { label: "Net cash flow", value: money(income - expenses, currency), note: "Income minus expenses" },
    { label: "Savings progress", value: savingsTarget > 0 ? `${Math.round((savings / savingsTarget) * 100)}%` : money(savings, currency), note: savingsTarget > 0 ? `${money(savings, currency)} of ${money(savingsTarget, currency)}` : "Across active goals" },
  ];

  return (
    <main className="min-h-screen bg-[#f6f8f6] text-[#10231a]">
      <header className="border-b border-[#e7ede8] bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4">
          <Link href="/" className="text-lg font-bold">INVEFINA <span className="text-[#15945b]">AI</span></Link>
          <nav className="flex items-center gap-3"><Link href="/transactions" className="rounded-xl border border-[#dce6de] px-4 py-2 text-sm font-semibold">Transactions</Link><Link href="/budgets" className="rounded-xl bg-[#0d2b20] px-4 py-2 text-sm font-semibold text-white">Budgets</Link><Link href="/savings" className="rounded-xl border border-[#dce6de] px-4 py-2 text-sm font-semibold">Savings</Link><Link href="/debts" className="rounded-xl border border-[#dce6de] px-4 py-2 text-sm font-semibold">Debts</Link><Link href="/assistant" className="rounded-xl bg-[#15945b] px-4 py-2 text-sm font-semibold text-white">AI Assistant</Link><form action={signOut}><button className="rounded-xl border border-[#dce6de] px-4 py-2 text-sm font-semibold">Sign out</button></form></nav>
        </div>
      </header>
      <section className="mx-auto max-w-6xl px-5 py-10">
        <p className="text-xs font-bold uppercase tracking-[.18em] text-[#15945b]">Personal dashboard</p>
        <div className="mt-2 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl font-semibold">Welcome, {name}.</h1>
            <p className="mt-2 text-sm text-[#718078]">Your financial overview, based on the information you record.</p>
          </div>
          <div className="rounded-xl border border-[#dce6de] bg-white px-4 py-2 text-sm"><span className="text-[#829087]">Currency</span> <strong className="ml-2">{currency}</strong></div>
        </div>

        {hasDataError && <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900"><p className="font-semibold">Database query diagnostics</p><p className="mt-1">The dashboard could not load these sections:</p><ul className="mt-2 list-disc space-y-1 pl-5">{queryErrors.map(({ section, error }) => <li key={section}><strong>{section}:</strong> {error?.message} (code: {error?.code || "unknown"})</li>)}</ul></div>}

        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {metrics.map((metric) => (
            <div key={metric.label} className="rounded-2xl border border-[#e5ece7] bg-white p-5">
              <p className="text-sm text-[#718078]">{metric.label}</p>
              <p className="mt-3 text-2xl font-semibold tracking-tight">{metric.value}</p>
              <p className="mt-2 text-xs text-[#829087]">{metric.note}</p>
            </div>
          ))}
        </div>

        <div className="mt-6 grid gap-4 md:grid-cols-3">
          <div className="rounded-2xl border border-[#e5ece7] bg-white p-5"><p className="text-sm text-[#718078]">Active budgets</p><p className="mt-2 text-2xl font-semibold">{budgetResult.data?.length ?? 0}</p><p className="mt-1 text-xs text-[#829087]">In {currency}</p></div>
          <div className="rounded-2xl border border-[#e5ece7] bg-white p-5"><p className="text-sm text-[#718078]">Active savings goals</p><p className="mt-2 text-2xl font-semibold">{goalResult.data?.length ?? 0}</p><p className="mt-1 text-xs text-[#829087]">Saved: {money(savings, currency)}</p></div>
          <div className="rounded-2xl border border-[#e5ece7] bg-white p-5"><p className="text-sm text-[#718078]">Outstanding debt</p><p className="mt-2 text-2xl font-semibold">{money(debtTotal, currency)}</p><p className="mt-1 text-xs text-[#829087]">Based on your active debt records</p></div>
        </div>

        <div className="mt-8 overflow-hidden rounded-2xl border border-[#e5ece7] bg-white">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#edf1ee] px-5 py-4">
            <div><h2 className="font-semibold">Recent transactions</h2><p className="mt-1 text-xs text-[#829087]">Your latest recorded activity</p></div>
            <span className="rounded-lg bg-[#edf8f1] px-3 py-1.5 text-xs font-semibold text-[#137b4c]">Live account data</span>
          </div>
          {recentTransactions.length ? (
            <div className="divide-y divide-[#edf1ee]">
              {recentTransactions.map((transaction) => (
                <div key={transaction.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
                  <div><p className="text-sm font-semibold">{transaction.description || transaction.category || (transaction.type === "income" ? "Income" : "Expense")}</p><p className="mt-1 text-xs text-[#829087]">{transaction.category || "Uncategorised"} · {new Date(transaction.transaction_date).toLocaleDateString()}</p></div>
                  <p className={`text-sm font-semibold ${transaction.type === "income" ? "text-[#15945b]" : "text-[#b45353]"}`}>{transaction.type === "income" ? "+" : "−"}{money(Number(transaction.amount), transaction.currency || currency)}</p>
                </div>
              ))}
            </div>
          ) : <div className="px-5 py-10 text-center"><p className="font-medium">No transactions yet</p><p className="mt-2 text-sm text-[#829087]">Once you record income or expenses, your activity will appear here.</p></div>}
        </div>
        <p className="mt-5 text-xs text-[#829087]">Figures are calculated from records in your account. Monthly totals include transactions in your preferred currency from the first day of this month.</p>
      </section>
    </main>
  );
}
