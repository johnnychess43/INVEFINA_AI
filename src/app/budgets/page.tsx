import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "@/app/auth/actions";
import { saveBudget, deleteBudget } from "./actions";

export const dynamic = "force-dynamic";

const categories = ["Food", "Transport", "Rent", "Utilities", "Shopping", "Healthcare", "Education", "Entertainment", "Debt payment", "Other expense"];
const currencies = ["KES", "USD", "GBP", "EUR", "UGX", "TZS", "RWF", "ZAR", "NGN", "INR", "CAD", "AUD"];
function money(value: number, currency: string) {
  return new Intl.NumberFormat("en", { style: "currency", currency, maximumFractionDigits: 2 }).format(value);
}
function monthLabel(value: string) {
  return new Date(`${value}T00:00:00`).toLocaleDateString("en", { month: "long", year: "numeric" });
}

export default async function BudgetsPage({ searchParams }: { searchParams: Promise<{ error?: string; success?: string }> }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const [{ data: profile }, params] = await Promise.all([
    supabase.from("profiles").select("currency_code").eq("id", user.id).maybeSingle(),
    searchParams,
  ]);
  const currency = profile?.currency_code || "KES";
  const now = new Date();
  const year = now.getFullYear();
  const monthIndex = now.getMonth();
  const monthStart = new Date(year, monthIndex, 1).toISOString().slice(0, 10);
  const monthEnd = new Date(year, monthIndex + 1, 0).toISOString().slice(0, 10);
  const monthValue = `${year}-${String(monthIndex + 1).padStart(2, "0")}`;

  const [budgetResult, transactionResult] = await Promise.all([
    supabase.from("budgets").select("id,category,amount,currency_code,period_start,period_end")
      .eq("user_id", user.id).eq("currency_code", currency)
      .eq("period_start", monthStart).eq("period_end", monthEnd).order("category"),
    supabase.from("transactions").select("category,amount,currency_code,transaction_type,transaction_date")
      .eq("user_id", user.id).eq("currency_code", currency).eq("transaction_type", "expense")
      .gte("transaction_date", monthStart).lte("transaction_date", monthEnd),
  ]);
  const budgets = budgetResult.data ?? [];
  const expenses = transactionResult.data ?? [];
  const spentFor = (category: string) => expenses.filter((item) => item.category === category).reduce((sum, item) => sum + Number(item.amount), 0);
  const totalBudget = budgets.reduce((sum, item) => sum + Number(item.amount), 0);
  const totalSpent = expenses.reduce((sum, item) => sum + Number(item.amount), 0);
  const totalRemaining = totalBudget - budgets.reduce((sum, item) => sum + Math.min(spentFor(item.category), Number(item.amount)), 0);
  const queryErrors = [
    budgetResult.error && `Budgets: ${budgetResult.error.message}`,
    transactionResult.error && `Expenses: ${transactionResult.error.message}`,
  ].filter(Boolean);

  return (
    <main className="min-h-screen bg-[#f6f8f6] text-[#10231a]">
      <header className="border-b border-[#e7ede8] bg-white"><div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4">
        <Link href="/" className="text-lg font-bold">INVEFINA <span className="text-[#15945b]">AI</span></Link>
        <nav className="flex items-center gap-3 text-sm"><Link href="/dashboard" className="rounded-xl border border-[#dce6de] px-3 py-2 font-semibold">Dashboard</Link><Link href="/transactions" className="rounded-xl border border-[#dce6de] px-3 py-2 font-semibold">Transactions</Link><Link href="/savings" className="rounded-xl border border-[#dce6de] px-3 py-2 font-semibold">Savings</Link><Link href="/debts" className="rounded-xl border border-[#dce6de] px-3 py-2 font-semibold">Debts</Link><form action={signOut}><button className="rounded-xl border border-[#dce6de] px-3 py-2 font-semibold">Sign out</button></form></nav>
      </div></header>
      <section className="mx-auto max-w-6xl px-5 py-9">
        <p className="text-xs font-bold uppercase tracking-[.18em] text-[#15945b]">Plan with purpose</p>
        <div className="mt-2 flex flex-wrap items-end justify-between gap-4"><div><h1 className="text-3xl font-semibold">Budget planner</h1><p className="mt-2 text-sm text-[#718078]">Set monthly spending limits and keep an eye on your expenses.</p></div><span className="rounded-xl border border-[#dce6de] bg-white px-4 py-2 text-sm">{monthLabel(monthStart)} · <strong>{currency}</strong></span></div>
        {params.error && <div role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">{params.error}</div>}
        {params.success && <div role="status" className="mt-5 rounded-xl border border-[#cce9d6] bg-[#edf8f1] p-3 text-sm text-[#126b42]">{params.success}</div>}
        {queryErrors.length > 0 && <div role="alert" className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">{queryErrors.map((error) => <p key={error}>{error}</p>)}</div>}
        <div className="mt-7 grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-[#e5ece7] bg-white p-5"><p className="text-sm text-[#718078]">Total budget</p><p className="mt-2 text-2xl font-semibold">{money(totalBudget, currency)}</p></div>
          <div className="rounded-2xl border border-[#e5ece7] bg-white p-5"><p className="text-sm text-[#718078]">Expenses this month</p><p className="mt-2 text-2xl font-semibold">{money(totalSpent, currency)}</p></div>
          <div className="rounded-2xl border border-[#e5ece7] bg-white p-5"><p className="text-sm text-[#718078]">Budget remaining</p><p className={`mt-2 text-2xl font-semibold ${totalRemaining < 0 ? "text-red-600" : "text-[#15945b]"}`}>{money(totalRemaining, currency)}</p></div>
        </div>
        <div className="mt-7 grid items-start gap-6 lg:grid-cols-[.8fr_1.2fr]">
          <section className="rounded-2xl border border-[#e5ece7] bg-white p-5">
            <h2 className="text-lg font-semibold">Set a monthly budget</h2><p className="mt-1 text-sm text-[#829087]">Saving a category again updates its budget for this month.</p>
            <form action={saveBudget} className="mt-5 space-y-4">
              <div><label htmlFor="category" className="mb-1.5 block text-sm font-medium">Category</label><select id="category" name="category" required defaultValue="" className="w-full rounded-xl border border-[#dce6de] bg-white px-3 py-3 text-sm"><option value="" disabled>Select category</option>{categories.map((category) => <option key={category}>{category}</option>)}</select></div>
              <div><label htmlFor="amount" className="mb-1.5 block text-sm font-medium">Budget amount</label><input id="amount" name="amount" type="number" min="0.01" max="999999999999" step="0.01" required placeholder="e.g. 10000" className="w-full rounded-xl border border-[#dce6de] px-3 py-3 text-sm"/></div>
              <div><label htmlFor="currency_code" className="mb-1.5 block text-sm font-medium">Currency</label><select id="currency_code" name="currency_code" defaultValue={currency} required className="w-full rounded-xl border border-[#dce6de] bg-white px-3 py-3 text-sm">{currencies.map((code) => <option key={code}>{code}</option>)}</select></div>
              <input type="hidden" name="month" value={monthValue}/>
              <button type="submit" className="w-full rounded-xl bg-[#0d2b20] px-4 py-3 text-sm font-semibold text-white hover:bg-[#174532]">Save monthly budget</button>
            </form>
          </section>
          <section className="overflow-hidden rounded-2xl border border-[#e5ece7] bg-white">
            <div className="border-b border-[#edf1ee] px-5 py-4"><h2 className="font-semibold">Your monthly budgets</h2><p className="mt-1 text-xs text-[#829087]">Progress is calculated from expense transactions in the same currency and month.</p></div>
            {budgets.length ? <div className="divide-y divide-[#edf1ee]">{budgets.map((budget) => {
              const limit = Number(budget.amount);
              const spent = spentFor(budget.category);
              const percent = limit > 0 ? Math.round((spent / limit) * 100) : 0;
              const exceeded = spent > limit;
              const nearLimit = percent >= 80 && !exceeded;
              return <div key={budget.id} className="px-5 py-5">
                <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="font-semibold">{budget.category}</p><p className="mt-1 text-xs text-[#829087]">{money(spent, currency)} spent of {money(limit, currency)}</p></div><div className="text-right"><p className={`text-sm font-semibold ${exceeded ? "text-red-600" : nearLimit ? "text-amber-600" : "text-[#15945b]"}`}>{percent}%</p><p className="text-xs text-[#829087]">{exceeded ? "Over budget" : nearLimit ? "Near limit" : "Remaining " + money(Math.max(0, limit - spent), currency)}</p></div></div>
                <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-[#edf1ee]"><div className={`h-full rounded-full ${exceeded ? "bg-red-500" : nearLimit ? "bg-amber-500" : "bg-[#15945b]"}`} style={{ width: `${Math.min(percent, 100)}%` }}/></div>
                <div className="mt-3 flex justify-end"><form action={deleteBudget}><input type="hidden" name="budgetId" value={budget.id}/><button type="submit" className="text-xs font-semibold text-[#829087] hover:text-red-600">Delete budget</button></form></div>
              </div>;
            })}</div> : <div className="px-5 py-12 text-center"><p className="font-medium">No budgets for this month yet</p><p className="mt-2 text-sm text-[#829087]">Create your first category budget using the form.</p></div>}
          </section>
        </div>
        <p className="mt-5 text-xs text-[#829087]">Only recorded expenses within the current month and selected currency count toward each category. Budget alerts are based on your entered data and are not bank-linked.</p>
      </section>
    </main>
  );
}
