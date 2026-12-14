import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "@/app/auth/actions";
import { createDebt, recordRepayment, updateDebt, toggleDebtStatus, deleteDebt } from "./actions";

export const dynamic = "force-dynamic";
const currencies = ["KES", "USD", "GBP", "EUR", "UGX", "TZS", "RWF", "ZAR", "NGN", "INR", "CAD", "AUD"];
function money(value: number, currency: string) {
  return new Intl.NumberFormat("en", { style: "currency", currency, maximumFractionDigits: 2 }).format(value);
}
function dateLabel(value: string | null) {
  return value ? new Date(`${value}T00:00:00`).toLocaleDateString("en", { day: "numeric", month: "short", year: "numeric" }) : "Not set";
}

export default async function DebtsPage({ searchParams }: { searchParams: Promise<{ error?: string; success?: string; strategy?: string }> }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const [{ data: profile }, params, result] = await Promise.all([
    supabase.from("profiles").select("currency_code").eq("id", user.id).maybeSingle(),
    searchParams,
    supabase.from("debts").select("id,debt_name,original_amount,remaining_amount,interest_rate,minimum_payment,currency_code,due_date,status,created_at")
      .eq("user_id", user.id).order("created_at", { ascending: false }),
  ]);
  const currency = profile?.currency_code || "KES";
  const debts = result.data ?? [];
  const current = debts.filter((debt) => debt.currency_code === currency && debt.status !== "paid");
  const total = current.reduce((sum, debt) => sum + Number(debt.remaining_amount), 0);
  const original = current.reduce((sum, debt) => sum + Number(debt.original_amount), 0);
  const paid = debts.filter((debt) => debt.currency_code === currency).reduce((sum, debt) => sum + Math.max(0, Number(debt.original_amount) - Number(debt.remaining_amount)), 0);
  const activeCount = current.filter((debt) => debt.status === "active").length;
  const strategy = params.strategy === "avalanche" ? "avalanche" : "snowball";
  const ordered = [...debts].filter((debt) => debt.currency_code === currency && debt.status === "active" && Number(debt.remaining_amount) > 0);
  ordered.sort((a, b) => strategy === "avalanche"
    ? Number(b.interest_rate) - Number(a.interest_rate)
    : Number(a.remaining_amount) - Number(b.remaining_amount));
  const queryError = result.error?.message;

  return (
    <main className="min-h-screen bg-[#f6f8f6] text-[#10231a]">
      <header className="border-b border-[#e7ede8] bg-white"><div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-4">
        <Link href="/" className="text-lg font-bold">INVEFINA <span className="text-[#15945b]">AI</span></Link>
        <nav className="flex flex-wrap items-center gap-2 text-sm"><Link href="/dashboard" className="rounded-xl border border-[#dce6de] px-3 py-2 font-semibold">Dashboard</Link><Link href="/transactions" className="rounded-xl border border-[#dce6de] px-3 py-2 font-semibold">Transactions</Link><Link href="/budgets" className="rounded-xl border border-[#dce6de] px-3 py-2 font-semibold">Budgets</Link><Link href="/savings" className="rounded-xl border border-[#dce6de] px-3 py-2 font-semibold">Savings</Link><form action={signOut}><button className="rounded-xl border border-[#dce6de] px-3 py-2 font-semibold">Sign out</button></form></nav>
      </div></header>
      <section className="mx-auto max-w-6xl px-5 py-9">
        <p className="text-xs font-bold uppercase tracking-[.18em] text-[#15945b]">Take control of borrowing</p>
        <div className="mt-2 flex flex-wrap items-end justify-between gap-4"><div><h1 className="text-3xl font-semibold">Debt management</h1><p className="mt-2 text-sm text-[#718078]">Track balances, record repayments and compare payoff approaches.</p></div><span className="rounded-xl border border-[#dce6de] bg-white px-4 py-2 text-sm">Overview currency · <strong>{currency}</strong></span></div>
        {params.error && <div role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">{params.error}</div>}
        {params.success && <div role="status" className="mt-5 rounded-xl border border-[#cce9d6] bg-[#edf8f1] p-3 text-sm text-[#126b42]">{params.success}</div>}
        {queryError && <div role="alert" className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">Debts: {queryError}</div>}
        <div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-[#e5ece7] bg-white p-5"><p className="text-sm text-[#718078]">Outstanding debt ({currency})</p><p className="mt-2 text-2xl font-semibold">{money(total, currency)}</p></div>
          <div className="rounded-2xl border border-[#e5ece7] bg-white p-5"><p className="text-sm text-[#718078]">Original balances</p><p className="mt-2 text-2xl font-semibold">{money(original, currency)}</p></div>
          <div className="rounded-2xl border border-[#e5ece7] bg-white p-5"><p className="text-sm text-[#718078]">Amount repaid</p><p className="mt-2 text-2xl font-semibold">{money(paid, currency)}</p></div>
          <div className="rounded-2xl border border-[#e5ece7] bg-white p-5"><p className="text-sm text-[#718078]">Active debts</p><p className="mt-2 text-2xl font-semibold">{activeCount}</p></div>
        </div>
        <div className="mt-7 grid items-start gap-6 lg:grid-cols-[.8fr_1.2fr]">
          <section className="rounded-2xl border border-[#e5ece7] bg-white p-5">
            <h2 className="text-lg font-semibold">Add a debt</h2><p className="mt-1 text-sm text-[#829087]">Enter the balance and repayment details you know.</p>
            <form action={createDebt} className="mt-5 space-y-4">
              <div><label htmlFor="debt_name" className="mb-1.5 block text-sm font-medium">Debt name</label><input id="debt_name" name="debt_name" required minLength={2} maxLength={100} placeholder="e.g. Student loan" className="w-full rounded-xl border border-[#dce6de] px-3 py-3 text-sm"/></div>
              <div className="grid gap-3 sm:grid-cols-2"><label className="text-sm font-medium">Original amount<input name="original_amount" type="number" min="0.01" step="0.01" required placeholder="100000" className="mt-1.5 w-full rounded-xl border border-[#dce6de] px-3 py-3 text-sm"/></label><label className="text-sm font-medium">Current balance<input name="remaining_amount" type="number" min="0" step="0.01" required placeholder="85000" className="mt-1.5 w-full rounded-xl border border-[#dce6de] px-3 py-3 text-sm"/></label></div>
              <div className="grid gap-3 sm:grid-cols-2"><label className="text-sm font-medium">Annual interest rate (%)<input name="interest_rate" type="number" min="0" max="1000" step="0.01" defaultValue="0" className="mt-1.5 w-full rounded-xl border border-[#dce6de] px-3 py-3 text-sm"/></label><label className="text-sm font-medium">Minimum payment<input name="minimum_payment" type="number" min="0" step="0.01" defaultValue="0" className="mt-1.5 w-full rounded-xl border border-[#dce6de] px-3 py-3 text-sm"/></label></div>
              <div className="grid gap-3 sm:grid-cols-2"><label className="text-sm font-medium">Currency<select name="currency_code" defaultValue={currency} className="mt-1.5 w-full rounded-xl border border-[#dce6de] bg-white px-3 py-3 text-sm">{currencies.map((code) => <option key={code}>{code}</option>)}</select></label><label className="text-sm font-medium">Next due date<input name="due_date" type="date" className="mt-1.5 w-full rounded-xl border border-[#dce6de] px-3 py-3 text-sm"/></label></div>
              <button className="w-full rounded-xl bg-[#0d2b20] px-4 py-3 text-sm font-semibold text-white hover:bg-[#174532]">Add debt</button>
            </form>
          </section>
          <section className="overflow-hidden rounded-2xl border border-[#e5ece7] bg-white">
            <div className="border-b border-[#edf1ee] px-5 py-4"><h2 className="font-semibold">Your debts</h2><p className="mt-1 text-xs text-[#829087]">Balances are updated when you record a repayment.</p></div>
            {debts.length ? <div className="divide-y divide-[#edf1ee]">{debts.map((debt) => {
              const start = Number(debt.original_amount);
              const balance = Number(debt.remaining_amount);
              const percent = start > 0 ? Math.round(((start - balance) / start) * 100) : 0;
              const done = debt.status === "paid" || balance === 0;
              return <article key={debt.id} className="px-5 py-5">
                <div className="flex flex-wrap items-start justify-between gap-3"><div><div className="flex flex-wrap items-center gap-2"><h3 className="font-semibold">{debt.debt_name}</h3><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${done ? "bg-[#edf8f1] text-[#137b4c]" : debt.status === "paused" ? "bg-amber-50 text-amber-700" : "bg-[#f0f4f1] text-[#65746b]"}`}>{done ? "Paid" : debt.status === "paused" ? "Paused" : "Active"}</span></div><p className="mt-1 text-xs text-[#829087]">{Number(debt.interest_rate)}% annual interest · Minimum {money(Number(debt.minimum_payment), debt.currency_code)} · Due {dateLabel(debt.due_date)}</p></div><div className="text-right"><p className="text-sm font-semibold">{money(balance, debt.currency_code)}</p><p className="mt-1 text-xs text-[#829087]">of {money(start, debt.currency_code)} remaining</p></div></div>
                <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-[#edf1ee]"><div className="h-full rounded-full bg-[#2b9a68]" style={{ width: `${Math.min(percent,100)}%` }}/></div><p className="mt-1 text-right text-xs text-[#829087]">{percent}% repaid</p>
                {!done && debt.status === "active" && <form action={recordRepayment} className="mt-4 flex flex-wrap gap-2"><input type="hidden" name="debtId" value={debt.id}/><input name="amount" type="number" min="0.01" max={balance} step="0.01" required placeholder="Repayment amount" aria-label={`Repayment amount for ${debt.debt_name}`} className="min-w-0 flex-1 rounded-xl border border-[#dce6de] px-3 py-2.5 text-sm"/><button className="rounded-xl bg-[#0d2b20] px-4 py-2.5 text-sm font-semibold text-white">Record repayment</button></form>}
                <details className="mt-4"><summary className="cursor-pointer text-xs font-semibold text-[#718078]">Manage debt</summary><div className="mt-3 grid gap-3 rounded-xl bg-[#f7faf7] p-3 sm:grid-cols-2"><form action={updateDebt} className="space-y-2"><input type="hidden" name="debtId" value={debt.id}/><label className="block text-xs font-medium">Debt name<input name="debt_name" required minLength={2} maxLength={100} defaultValue={debt.debt_name} className="mt-1 w-full rounded-lg border border-[#dce6de] bg-white px-3 py-2 text-sm"/></label><label className="block text-xs font-medium">Original amount<input name="original_amount" type="number" min="0.01" step="0.01" required defaultValue={start} className="mt-1 w-full rounded-lg border border-[#dce6de] bg-white px-3 py-2 text-sm"/></label><label className="block text-xs font-medium">Remaining amount<input name="remaining_amount" type="number" min="0" step="0.01" required defaultValue={balance} className="mt-1 w-full rounded-lg border border-[#dce6de] bg-white px-3 py-2 text-sm"/></label><label className="block text-xs font-medium">Interest rate (%)<input name="interest_rate" type="number" min="0" max="1000" step="0.01" defaultValue={debt.interest_rate} className="mt-1 w-full rounded-lg border border-[#dce6de] bg-white px-3 py-2 text-sm"/></label><label className="block text-xs font-medium">Minimum payment<input name="minimum_payment" type="number" min="0" step="0.01" defaultValue={debt.minimum_payment} className="mt-1 w-full rounded-lg border border-[#dce6de] bg-white px-3 py-2 text-sm"/></label><label className="block text-xs font-medium">Due date<input name="due_date" type="date" defaultValue={debt.due_date || ""} className="mt-1 w-full rounded-lg border border-[#dce6de] bg-white px-3 py-2 text-sm"/></label><button className="rounded-lg bg-white px-3 py-2 text-xs font-semibold ring-1 ring-[#dce6de]">Save changes</button></form><div className="flex flex-wrap items-end gap-2"><form action={toggleDebtStatus}><input type="hidden" name="debtId" value={debt.id}/><input type="hidden" name="nextStatus" value={debt.status === "paused" ? "active" : "paused"}/><button disabled={done} className="rounded-lg bg-white px-3 py-2 text-xs font-semibold ring-1 ring-[#dce6de] disabled:opacity-40">{debt.status === "paused" ? "Resume" : "Pause"}</button></form><form action={deleteDebt}><input type="hidden" name="debtId" value={debt.id}/><button type="submit" className="rounded-lg px-3 py-2 text-xs font-semibold text-red-600 ring-1 ring-red-200">Delete debt</button></form></div></div></details>
              </article>;
            })}</div> : <div className="px-5 py-12 text-center"><p className="font-medium">No debts recorded</p><p className="mt-2 text-sm text-[#829087]">Add a loan or other balance to start tracking repayments.</p></div>}
          </section>
        </div>
        <section className="mt-7 rounded-2xl border border-[#e5ece7] bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-semibold">Repayment strategy guide</h2><p className="mt-1 text-xs text-[#829087]">Choose a payoff order for active debts.</p></div><div className="flex gap-2"><Link href="/debts?strategy=snowball" className={`rounded-lg px-3 py-2 text-xs font-semibold ${strategy === "snowball" ? "bg-[#0d2b20] text-white" : "bg-[#f0f4f1] text-[#53645a]"}`}>Snowball</Link><Link href="/debts?strategy=avalanche" className={`rounded-lg px-3 py-2 text-xs font-semibold ${strategy === "avalanche" ? "bg-[#0d2b20] text-white" : "bg-[#f0f4f1] text-[#53645a]"}`}>Avalanche</Link></div></div>
          <p className="mt-3 text-sm text-[#53645a]">{strategy === "snowball" ? "Snowball lists the smallest outstanding balances first. Paying these off can create early wins. Interest may cost more overall." : "Avalanche lists the highest interest rates first. This can reduce total interest when you keep making required minimum payments."} This is an ordering guide, not a payoff forecast.</p>
          {ordered.length ? <ol className="mt-4 divide-y divide-[#edf1ee]">{ordered.map((debt, index) => <li key={debt.id} className="flex items-center justify-between gap-3 py-3 text-sm"><span><strong className="mr-2 text-[#15945b]">{index + 1}.</strong>{debt.debt_name}<span className="ml-2 text-xs text-[#829087]">{Number(debt.interest_rate)}% APR</span></span><strong>{money(Number(debt.remaining_amount), debt.currency_code)}</strong></li>)}</ol> : <p className="mt-4 text-sm text-[#829087]">Add an active debt to see its suggested payoff order.</p>}
        </section>
        <p className="mt-5 text-xs text-[#829087]">Amounts and repayment progress are based on the balances you enter. Interest is not automatically accrued, and repayments are not a payment transfer. Keep lender statements as the authoritative balance.</p>
      </section>
    </main>
  );
}
