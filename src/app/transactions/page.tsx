import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "@/app/auth/actions";
import { createTransaction, deleteTransaction } from "./actions";

export const dynamic = "force-dynamic";

const categories = [
  "Salary", "Business", "Freelance", "Other income",
  "Food", "Transport", "Rent", "Utilities", "Shopping",
  "Healthcare", "Education", "Entertainment", "Debt payment", "Other expense",
];
const currencies = ["KES", "USD", "GBP", "EUR", "UGX", "TZS", "RWF", "ZAR", "NGN", "INR", "CAD", "AUD"];

function money(value: number, currency: string) {
  return new Intl.NumberFormat("en", { style: "currency", currency, maximumFractionDigits: 2 }).format(value);
}

export default async function TransactionsPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; success?: string }>;
}) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const [{ data: profile }, { data: transactions, error: listError }] = await Promise.all([
    supabase.from("profiles").select("currency_code").eq("id", user.id).maybeSingle(),
    supabase.from("transactions")
      .select("id,transaction_type,amount,currency_code,category,description,transaction_date")
      .eq("user_id", user.id)
      .order("transaction_date", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(100),
  ]);
  const params = await searchParams;
  const preferredCurrency = profile?.currency_code || "KES";
  const today = new Date().toISOString().slice(0, 10);
  const records = transactions ?? [];
  const preferredCurrencyRecords = records.filter((item) => item.currency_code === preferredCurrency);
  const income = preferredCurrencyRecords.filter((item) => item.transaction_type === "income").reduce((sum, item) => sum + Number(item.amount), 0);
  const expenses = preferredCurrencyRecords.filter((item) => item.transaction_type === "expense").reduce((sum, item) => sum + Number(item.amount), 0);

  return (
    <main className="min-h-screen bg-[#f6f8f6] text-[#10231a]">
      <header className="border-b border-[#e7ede8] bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4">
          <Link href="/" className="text-lg font-bold">INVEFINA <span className="text-[#15945b]">AI</span></Link>
          <nav className="flex items-center gap-3 text-sm">
            <Link href="/dashboard" className="rounded-xl border border-[#dce6de] px-3 py-2 font-semibold">Dashboard</Link>
            <form action={signOut}><button className="rounded-xl border border-[#dce6de] px-3 py-2 font-semibold">Sign out</button></form>
          </nav>
        </div>
      </header>

      <section className="mx-auto max-w-6xl px-5 py-9">
        <p className="text-xs font-bold uppercase tracking-[.18em] text-[#15945b]">Money management</p>
        <div className="mt-2 flex flex-wrap items-end justify-between gap-4">
          <div><h1 className="text-3xl font-semibold">Transactions</h1><p className="mt-2 text-sm text-[#718078]">Keep track of money coming in and going out.</p></div>
          <span className="rounded-xl border border-[#dce6de] bg-white px-4 py-2 text-sm">Preferred currency: <strong>{preferredCurrency}</strong></span>
        </div>

        {params.error && <div role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">{params.error}</div>}
        {params.success && <div role="status" className="mt-5 rounded-xl border border-[#cce9d6] bg-[#edf8f1] p-3 text-sm text-[#126b42]">{params.success}</div>}

        <div className="mt-7 grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-[#e5ece7] bg-white p-5"><p className="text-sm text-[#718078]">Income in {preferredCurrency}</p><p className="mt-2 text-2xl font-semibold text-[#15945b]">{money(income, preferredCurrency)}</p></div>
          <div className="rounded-2xl border border-[#e5ece7] bg-white p-5"><p className="text-sm text-[#718078]">Expenses in {preferredCurrency}</p><p className="mt-2 text-2xl font-semibold">{money(expenses, preferredCurrency)}</p></div>
          <div className="rounded-2xl border border-[#e5ece7] bg-white p-5"><p className="text-sm text-[#718078]">Transactions shown</p><p className="mt-2 text-2xl font-semibold">{records.length}</p></div>
        </div>

        <div className="mt-7 grid gap-6 lg:grid-cols-[.85fr_1.15fr]">
          <section className="h-fit rounded-2xl border border-[#e5ece7] bg-white p-5">
            <h2 className="text-lg font-semibold">Add a transaction</h2>
            <p className="mt-1 text-sm text-[#829087]">Enter the details below to save it to your account.</p>
            <form action={createTransaction} className="mt-5 space-y-4">
              <div><label htmlFor="transaction_type" className="mb-1.5 block text-sm font-medium">Transaction type</label><select id="transaction_type" name="transaction_type" required defaultValue="expense" className="w-full rounded-xl border border-[#dce6de] bg-white px-3 py-3 text-sm outline-none focus:border-[#15945b]"><option value="income">Income</option><option value="expense">Expense</option></select></div>
              <div><label htmlFor="amount" className="mb-1.5 block text-sm font-medium">Amount</label><input id="amount" name="amount" type="number" min="0.01" max="999999999999" step="0.01" required placeholder="e.g. 2500" className="w-full rounded-xl border border-[#dce6de] px-3 py-3 text-sm outline-none focus:border-[#15945b]"/></div>
              <div><label htmlFor="currency_code" className="mb-1.5 block text-sm font-medium">Currency</label><select id="currency_code" name="currency_code" defaultValue={preferredCurrency} required className="w-full rounded-xl border border-[#dce6de] bg-white px-3 py-3 text-sm outline-none focus:border-[#15945b]">{currencies.map((code) => <option key={code} value={code}>{code}</option>)}</select></div>
              <div><label htmlFor="category" className="mb-1.5 block text-sm font-medium">Category</label><select id="category" name="category" required defaultValue="" className="w-full rounded-xl border border-[#dce6de] bg-white px-3 py-3 text-sm outline-none focus:border-[#15945b]"><option value="" disabled>Select a category</option>{categories.map((category) => <option key={category} value={category}>{category}</option>)}</select></div>
              <div><label htmlFor="description" className="mb-1.5 block text-sm font-medium">Description <span className="font-normal text-[#829087]">(optional)</span></label><input id="description" name="description" maxLength={180} placeholder="What was this transaction for?" className="w-full rounded-xl border border-[#dce6de] px-3 py-3 text-sm outline-none focus:border-[#15945b]"/></div>
              <div><label htmlFor="transaction_date" className="mb-1.5 block text-sm font-medium">Date</label><input id="transaction_date" name="transaction_date" type="date" defaultValue={today} required className="w-full rounded-xl border border-[#dce6de] px-3 py-3 text-sm outline-none focus:border-[#15945b]"/></div>
              <button type="submit" className="w-full rounded-xl bg-[#0d2b20] px-4 py-3 text-sm font-semibold text-white hover:bg-[#174532]">Save transaction</button>
            </form>
          </section>

          <section className="overflow-hidden rounded-2xl border border-[#e5ece7] bg-white">
            <div className="border-b border-[#edf1ee] px-5 py-4"><h2 className="font-semibold">Transaction history</h2><p className="mt-1 text-xs text-[#829087]">Your 100 most recent records</p></div>
            {listError ? <p className="p-5 text-sm text-red-700">Could not load transactions: {listError.message}</p> : records.length ? (
              <div className="divide-y divide-[#edf1ee]">
                {records.map((item) => (
                  <div key={item.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
                    <div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><p className="truncate text-sm font-semibold">{item.description || item.category}</p><span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${item.transaction_type === "income" ? "bg-[#edf8f1] text-[#137b4c]" : "bg-[#fff1f0] text-[#a33f3a]"}`}>{item.transaction_type}</span></div><p className="mt-1 text-xs text-[#829087]">{item.category} · {new Date(`${item.transaction_date}T00:00:00`).toLocaleDateString()}</p></div>
                    <div className="flex items-center gap-3"><p className={`whitespace-nowrap text-sm font-semibold ${item.transaction_type === "income" ? "text-[#15945b]" : "text-[#b45353]"}`}>{item.transaction_type === "income" ? "+" : "−"}{money(Number(item.amount), item.currency_code)}</p><form action={deleteTransaction}><input type="hidden" name="transactionId" value={item.id}/><button type="submit" aria-label="Delete transaction" className="rounded-lg border border-[#e5ece7] px-2.5 py-2 text-xs font-medium text-[#829087] hover:border-red-200 hover:text-red-700">Delete</button></form></div>
                  </div>
                ))}
              </div>
            ) : <div className="px-5 py-12 text-center"><p className="font-medium">No transactions yet</p><p className="mt-2 text-sm text-[#829087]">Add your first income or expense using the form.</p></div>}
          </section>
        </div>
        <p className="mt-5 text-xs text-[#829087]">Your records are protected by your account's existing database access policies. Amounts in different currencies are displayed separately; totals above use your preferred currency.</p>
      </section>
    </main>
  );
}
