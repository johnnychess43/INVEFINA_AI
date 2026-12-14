import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "@/app/auth/actions";
import { createGoal, contributeToGoal, updateGoal, toggleGoalStatus, deleteGoal } from "./actions";

export const dynamic = "force-dynamic";

const currencies = ["KES", "USD", "GBP", "EUR", "UGX", "TZS", "RWF", "ZAR", "NGN", "INR", "CAD", "AUD"];
function money(value: number, currency: string) {
  return new Intl.NumberFormat("en", { style: "currency", currency, maximumFractionDigits: 2 }).format(value);
}
function dateLabel(value: string | null) {
  return value ? new Date(`${value}T00:00:00`).toLocaleDateString("en", { day: "numeric", month: "short", year: "numeric" }) : "No deadline";
}

export default async function SavingsPage({ searchParams }: { searchParams: Promise<{ error?: string; success?: string }> }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const [{ data: profile }, params, result] = await Promise.all([
    supabase.from("profiles").select("currency_code").eq("id", user.id).maybeSingle(),
    searchParams,
    supabase.from("savings_goals").select("id,name,target_amount,current_amount,currency_code,target_date,status,created_at")
      .eq("user_id", user.id).order("created_at", { ascending: false }),
  ]);
  const currency = profile?.currency_code || "KES";
  const goals = result.data ?? [];
  const active = goals.filter((goal) => goal.status === "active");
  const completed = goals.filter((goal) => goal.status === "completed");
  const saved = goals.filter((goal) => goal.currency_code === currency).reduce((sum, goal) => sum + Number(goal.current_amount), 0);
  const targets = goals.filter((goal) => goal.currency_code === currency).reduce((sum, goal) => sum + Number(goal.target_amount), 0);
  const queryError = result.error?.message;

  return (
    <main className="min-h-screen bg-[#f6f8f6] text-[#10231a]">
      <header className="border-b border-[#e7ede8] bg-white"><div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-4">
        <Link href="/" className="text-lg font-bold">INVEFINA <span className="text-[#15945b]">AI</span></Link>
        <nav className="flex flex-wrap items-center gap-2 text-sm"><Link href="/dashboard" className="rounded-xl border border-[#dce6de] px-3 py-2 font-semibold">Dashboard</Link><Link href="/transactions" className="rounded-xl border border-[#dce6de] px-3 py-2 font-semibold">Transactions</Link><Link href="/budgets" className="rounded-xl border border-[#dce6de] px-3 py-2 font-semibold">Budgets</Link><form action={signOut}><button className="rounded-xl border border-[#dce6de] px-3 py-2 font-semibold">Sign out</button></form></nav>
      </div></header>
      <section className="mx-auto max-w-6xl px-5 py-9">
        <p className="text-xs font-bold uppercase tracking-[.18em] text-[#15945b]">Build your future</p>
        <div className="mt-2 flex flex-wrap items-end justify-between gap-4"><div><h1 className="text-3xl font-semibold">Savings goals</h1><p className="mt-2 text-sm text-[#718078]">Give every savings plan a target and track each contribution.</p></div><span className="rounded-xl border border-[#dce6de] bg-white px-4 py-2 text-sm">Overview currency · <strong>{currency}</strong></span></div>
        {params.error && <div role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">{params.error}</div>}
        {params.success && <div role="status" className="mt-5 rounded-xl border border-[#cce9d6] bg-[#edf8f1] p-3 text-sm text-[#126b42]">{params.success}</div>}
        {queryError && <div role="alert" className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">Savings goals: {queryError}</div>}
        <div className="mt-7 grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-[#e5ece7] bg-white p-5"><p className="text-sm text-[#718078]">Total saved ({currency})</p><p className="mt-2 text-2xl font-semibold">{money(saved, currency)}</p></div>
          <div className="rounded-2xl border border-[#e5ece7] bg-white p-5"><p className="text-sm text-[#718078]">Active goals</p><p className="mt-2 text-2xl font-semibold">{active.length}</p></div>
          <div className="rounded-2xl border border-[#e5ece7] bg-white p-5"><p className="text-sm text-[#718078]">Completed goals</p><p className="mt-2 text-2xl font-semibold">{completed.length}</p></div>
        </div>
        <div className="mt-7 grid items-start gap-6 lg:grid-cols-[.8fr_1.2fr]">
          <section className="rounded-2xl border border-[#e5ece7] bg-white p-5">
            <h2 className="text-lg font-semibold">Create a savings goal</h2><p className="mt-1 text-sm text-[#829087]">Start with a clear target. You can add contributions later.</p>
            <form action={createGoal} className="mt-5 space-y-4">
              <div><label htmlFor="name" className="mb-1.5 block text-sm font-medium">Goal name</label><input id="name" name="name" required minLength={2} maxLength={80} placeholder="e.g. Emergency fund" className="w-full rounded-xl border border-[#dce6de] px-3 py-3 text-sm"/></div>
              <div><label htmlFor="target_amount" className="mb-1.5 block text-sm font-medium">Target amount</label><input id="target_amount" name="target_amount" type="number" min="0.01" max="999999999999" step="0.01" required placeholder="e.g. 50000" className="w-full rounded-xl border border-[#dce6de] px-3 py-3 text-sm"/></div>
              <div><label htmlFor="currency_code" className="mb-1.5 block text-sm font-medium">Currency</label><select id="currency_code" name="currency_code" defaultValue={currency} className="w-full rounded-xl border border-[#dce6de] bg-white px-3 py-3 text-sm">{currencies.map((code) => <option key={code}>{code}</option>)}</select></div>
              <div><label htmlFor="target_date" className="mb-1.5 block text-sm font-medium">Target date <span className="font-normal text-[#829087]">(optional)</span></label><input id="target_date" name="target_date" type="date" min={new Date().toISOString().slice(0,10)} className="w-full rounded-xl border border-[#dce6de] px-3 py-3 text-sm"/></div>
              <button type="submit" className="w-full rounded-xl bg-[#0d2b20] px-4 py-3 text-sm font-semibold text-white hover:bg-[#174532]">Create savings goal</button>
            </form>
          </section>
          <section className="overflow-hidden rounded-2xl border border-[#e5ece7] bg-white">
            <div className="border-b border-[#edf1ee] px-5 py-4"><h2 className="font-semibold">Your savings goals</h2><p className="mt-1 text-xs text-[#829087]">Contributions update the amount saved and progress automatically.</p></div>
            {goals.length ? <div className="divide-y divide-[#edf1ee]">{goals.map((goal) => {
              const target = Number(goal.target_amount);
              const current = Number(goal.current_amount);
              const percent = target > 0 ? Math.round((current / target) * 100) : 0;
              const done = goal.status === "completed" || current >= target;
              return <article key={goal.id} className="px-5 py-5">
                <div className="flex flex-wrap items-start justify-between gap-3"><div><div className="flex flex-wrap items-center gap-2"><h3 className="font-semibold">{goal.name}</h3><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${done ? "bg-[#edf8f1] text-[#137b4c]" : goal.status === "paused" ? "bg-amber-50 text-amber-700" : "bg-[#f0f4f1] text-[#65746b]"}`}>{done ? "Completed" : goal.status === "paused" ? "Paused" : "Active"}</span></div><p className="mt-1 text-xs text-[#829087]">Target date: {dateLabel(goal.target_date)} · {goal.currency_code}</p></div><div className="text-right"><p className="text-sm font-semibold">{money(current, goal.currency_code)} <span className="font-normal text-[#829087]">/ {money(target, goal.currency_code)}</span></p><p className="mt-1 text-xs text-[#829087]">{percent}% saved</p></div></div>
                <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-[#edf1ee]"><div className={`h-full rounded-full ${done ? "bg-[#15945b]" : "bg-[#2b9a68]"}`} style={{ width: `${Math.min(percent,100)}%` }}/></div>
                {!done && goal.status === "active" && <form action={contributeToGoal} className="mt-4 flex flex-wrap gap-2"><input type="hidden" name="goalId" value={goal.id}/><input name="amount" type="number" min="0.01" max="999999999999" step="0.01" required placeholder="Contribution amount" aria-label={`Contribution amount for ${goal.name}`} className="min-w-0 flex-1 rounded-xl border border-[#dce6de] px-3 py-2.5 text-sm"/><button className="rounded-xl bg-[#0d2b20] px-4 py-2.5 text-sm font-semibold text-white">Add savings</button></form>}
                <details className="mt-4"><summary className="cursor-pointer text-xs font-semibold text-[#718078]">Manage goal</summary><div className="mt-3 grid gap-3 rounded-xl bg-[#f7faf7] p-3 sm:grid-cols-2"><form action={updateGoal} className="space-y-2"><input type="hidden" name="goalId" value={goal.id}/><label className="block text-xs font-medium">Goal name<input name="name" required minLength={2} maxLength={80} defaultValue={goal.name} className="mt-1 w-full rounded-lg border border-[#dce6de] bg-white px-3 py-2 text-sm"/></label><label className="block text-xs font-medium">Target amount<input name="target_amount" type="number" min="0.01" step="0.01" required defaultValue={target} className="mt-1 w-full rounded-lg border border-[#dce6de] bg-white px-3 py-2 text-sm"/></label><label className="block text-xs font-medium">Target date<input name="target_date" type="date" defaultValue={goal.target_date || ""} className="mt-1 w-full rounded-lg border border-[#dce6de] bg-white px-3 py-2 text-sm"/></label><button className="rounded-lg bg-white px-3 py-2 text-xs font-semibold ring-1 ring-[#dce6de]">Save changes</button></form><div className="flex flex-wrap items-end gap-2"><form action={toggleGoalStatus}><input type="hidden" name="goalId" value={goal.id}/><input type="hidden" name="nextStatus" value={goal.status === "paused" ? "active" : "paused"}/><button disabled={done} className="rounded-lg bg-white px-3 py-2 text-xs font-semibold ring-1 ring-[#dce6de] disabled:opacity-40">{goal.status === "paused" ? "Resume" : "Pause"}</button></form><form action={deleteGoal}><input type="hidden" name="goalId" value={goal.id}/><button className="rounded-lg px-3 py-2 text-xs font-semibold text-red-600 ring-1 ring-red-200">Delete</button></form></div></div></details>
              </article>;
            })}</div> : <div className="px-5 py-12 text-center"><p className="font-medium">No savings goals yet</p><p className="mt-2 text-sm text-[#829087]">Create your first goal using the form.</p></div>}
          </section>
        </div>
        <p className="mt-5 text-xs text-[#829087]">Your savings goals are private to your account. Keep entries up to date; these figures are based on amounts you record and are not linked to a bank account.</p>
      </section>
    </main>
  );
}
