import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "@/app/auth/actions";
import ReportActions from "@/components/report-actions";

export const dynamic = "force-dynamic";

type Transaction = { transaction_type: string; amount: number | string; currency_code: string; category: string | null; description: string | null; transaction_date: string };
const money = (value: number, currency: string) => new Intl.NumberFormat("en", { style: "currency", currency, maximumFractionDigits: 2 }).format(value);

export default async function ReportsPage({ searchParams }: { searchParams: Promise<{ year?: string }> }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const [{ data: profile }, params] = await Promise.all([
    supabase.from("profiles").select("currency_code,full_name").eq("id", user.id).maybeSingle(),
    searchParams,
  ]);
  const currency = profile?.currency_code || "KES";
  const currentYear = new Date().getFullYear();
  const requestedYear = Number(params.year || currentYear);
  const year = Number.isInteger(requestedYear) && requestedYear >= 2000 && requestedYear <= currentYear ? requestedYear : currentYear;
  const start = `${year}-01-01`;
  const end = `${year}-12-31`;
  const { data, error } = await supabase.from("transactions")
    .select("transaction_type,amount,currency_code,category,description,transaction_date")
    .eq("user_id", user.id).eq("currency_code", currency)
    .gte("transaction_date", start).lte("transaction_date", end)
    .order("transaction_date", { ascending: true });
  const records = (data || []) as Transaction[];
  const monthly = Array.from({ length: 12 }, (_, index) => {
    const rows = records.filter((item) => Number(item.transaction_date.slice(5, 7)) === index + 1);
    return {
      month: new Date(year, index, 1).toLocaleDateString("en", { month: "short" }),
      income: rows.filter((item) => item.transaction_type === "income").reduce((sum, item) => sum + Number(item.amount), 0),
      expenses: rows.filter((item) => item.transaction_type === "expense").reduce((sum, item) => sum + Number(item.amount), 0),
    };
  });
  const income = records.filter((item) => item.transaction_type === "income").reduce((sum, item) => sum + Number(item.amount), 0);
  const expenses = records.filter((item) => item.transaction_type === "expense").reduce((sum, item) => sum + Number(item.amount), 0);
  const categories = Object.entries(records.filter((item) => item.transaction_type === "expense").reduce<Record<string, number>>((acc, item) => {
    const key = item.category || "Uncategorised";
    acc[key] = (acc[key] || 0) + Number(item.amount);
    return acc;
  }, {})).sort((a, b) => b[1] - a[1]);
  const maxMonthly = Math.max(1, ...monthly.flatMap((item) => [item.income, item.expenses]));

  return (
    <main className="min-h-screen bg-[#f6f8f6] text-[#10231a]">
      <header className="border-b border-[#e7ede8] bg-white print:hidden"><div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-4">
        <Link href="/dashboard" className="text-lg font-bold">INVEFINA <span className="text-[#15945b]">AI</span></Link>
        <nav className="flex flex-wrap items-center gap-2 text-sm"><Link href="/dashboard" className="rounded-xl border border-[#dce6de] px-3 py-2 font-semibold">Dashboard</Link><Link href="/transactions" className="rounded-xl border border-[#dce6de] px-3 py-2 font-semibold">Transactions</Link><form action={signOut}><button className="rounded-xl border border-[#dce6de] px-3 py-2 font-semibold">Sign out</button></form></nav>
      </div></header>
      <section className="mx-auto max-w-6xl px-5 py-9">
        <div className="flex flex-wrap items-end justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-[.18em] text-[#15945b]">Your money, in focus</p><h1 className="mt-2 text-3xl font-semibold">Financial reports</h1><p className="mt-2 text-sm text-[#718078]">Review your yearly income, expenses and spending patterns.</p></div><div className="print:hidden"><ReportActions /></div></div>
        <form className="mt-6 flex flex-wrap items-center gap-3 print:hidden"><label htmlFor="year" className="text-sm font-semibold">Report year</label><select id="year" name="year" defaultValue={String(year)} className="rounded-xl border border-[#dce6de] bg-white px-4 py-2.5 text-sm">{Array.from({ length: Math.min(8, currentYear - 2019 + 1) }, (_, i) => currentYear - i).map((item) => <option key={item} value={item}>{item}</option>)}</select><button className="rounded-xl bg-[#0d2b20] px-4 py-2.5 text-sm font-semibold text-white">View report</button></form>
        <div className="mt-6 rounded-2xl border border-[#e5ece7] bg-white p-5"><div className="flex flex-wrap items-center justify-between gap-2"><div><h2 className="text-lg font-semibold">Annual summary · {year}</h2><p className="mt-1 text-xs text-[#829087]">Transactions recorded in {currency}</p></div><span className="rounded-full bg-[#edf8f1] px-3 py-1 text-xs font-semibold text-[#137b4c]">{records.length} records</span></div>
          {error ? <p className="mt-4 text-sm text-red-700">Could not load report: {error.message}</p> : <div className="mt-5 grid gap-3 sm:grid-cols-3"><div className="rounded-xl bg-[#edf8f1] p-4"><p className="text-xs text-[#52715f]">Total income</p><p className="mt-2 text-xl font-bold text-[#137b4c]">{money(income, currency)}</p></div><div className="rounded-xl bg-[#fff6e8] p-4"><p className="text-xs text-[#8a7049]">Total expenses</p><p className="mt-2 text-xl font-bold text-[#9a6418]">{money(expenses, currency)}</p></div><div className="rounded-xl bg-[#eff5f1] p-4"><p className="text-xs text-[#52715f]">Net cash flow</p><p className={`mt-2 text-xl font-bold ${income - expenses >= 0 ? "text-[#137b4c]" : "text-red-600"}`}>{money(income - expenses, currency)}</p></div></div>}
        </div>
        <div className="mt-6 grid gap-5 lg:grid-cols-[1.4fr_.8fr]">
          <section className="rounded-2xl border border-[#e5ece7] bg-white p-5"><h2 className="font-semibold">Monthly cash flow</h2><p className="mt-1 text-xs text-[#829087]">Income and expenses by month</p><div className="mt-6 grid grid-cols-6 gap-x-3 gap-y-5 sm:grid-cols-12">{monthly.map((item) => <div key={item.month} className="flex flex-col items-center gap-2"><div className="flex h-36 w-full items-end justify-center gap-1 border-b border-[#e5ece7]">{item.income > 0 && <div title={`Income ${money(item.income, currency)}`} className="w-3 rounded-t bg-[#22a06b]" style={{ height: `${Math.max(3, item.income / maxMonthly * 100)}%` }} />}{item.expenses > 0 && <div title={`Expenses ${money(item.expenses, currency)}`} className="w-3 rounded-t bg-[#eab45b]" style={{ height: `${Math.max(3, item.expenses / maxMonthly * 100)}%` }} />}</div><span className="text-[10px] text-[#718078]">{item.month}</span></div>)}</div><div className="mt-4 flex gap-5 text-xs text-[#718078]"><span><b className="mr-2 text-[#22a06b]">●</b>Income</span><span><b className="mr-2 text-[#eab45b]">●</b>Expenses</span></div></section>
          <section className="rounded-2xl border border-[#e5ece7] bg-white p-5"><h2 className="font-semibold">Expense categories</h2><p className="mt-1 text-xs text-[#829087]">Where your money went</p>{categories.length ? <div className="mt-5 space-y-4">{categories.slice(0, 8).map(([category, amount]) => <div key={category}><div className="flex justify-between gap-3 text-xs"><span>{category}</span><b>{money(amount, currency)}</b></div><div className="mt-2 h-2 overflow-hidden rounded-full bg-[#edf1ee]"><div className="h-full rounded-full bg-[#15945b]" style={{ width: `${expenses ? amount / expenses * 100 : 0}%` }}/></div></div>)}</div> : <p className="mt-6 text-sm text-[#829087]">No expense categories recorded for this year yet.</p>}</section>
        </div>
        <section className="mt-6 overflow-hidden rounded-2xl border border-[#e5ece7] bg-white"><div className="border-b border-[#edf1ee] px-5 py-4"><h2 className="font-semibold">Monthly breakdown</h2><p className="mt-1 text-xs text-[#829087]">Detailed totals for each month</p></div><div className="overflow-x-auto"><table className="w-full min-w-[540px] text-left text-sm"><thead className="bg-[#f6f8f6] text-xs text-[#718078]"><tr><th className="px-5 py-3">Month</th><th className="px-5 py-3 text-right">Income</th><th className="px-5 py-3 text-right">Expenses</th><th className="px-5 py-3 text-right">Net</th></tr></thead><tbody className="divide-y divide-[#edf1ee]">{monthly.map((item) => <tr key={item.month}><td className="px-5 py-3 font-medium">{item.month} {year}</td><td className="px-5 py-3 text-right text-[#137b4c]">{money(item.income, currency)}</td><td className="px-5 py-3 text-right text-[#9a6418]">{money(item.expenses, currency)}</td><td className="px-5 py-3 text-right font-semibold">{money(item.income - item.expenses, currency)}</td></tr>)}</tbody></table></div></section>
        <p className="mt-5 text-xs text-[#829087]">Reports are calculated from transactions saved in your INVEFINA account, using your preferred currency. They do not include bank transactions that have not been recorded.</p>
      </section>
    </main>
  );
}
