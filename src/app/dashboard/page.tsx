import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "@/app/auth/actions";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase.from("profiles").select("full_name,currency_code").eq("id", user.id).maybeSingle();
  const name = profile?.full_name || user.email?.split("@")[0] || "there";
  const currency = profile?.currency_code || "KES";

  return (
    <main className="min-h-screen bg-[#f6f8f6] text-[#10231a]">
      <header className="border-b border-[#e7ede8] bg-white"><div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4"><Link href="/" className="text-lg font-bold">INVEFINA <span className="text-[#15945b]">AI</span></Link><form action={signOut}><button className="rounded-xl border border-[#dce6de] px-4 py-2 text-sm font-semibold">Sign out</button></form></div></header>
      <section className="mx-auto max-w-6xl px-5 py-12">
        <p className="text-xs font-bold uppercase tracking-[.18em] text-[#15945b]">Personal dashboard</p>
        <h1 className="mt-2 text-3xl font-semibold">Welcome, {name}.</h1>
        <p className="mt-2 text-sm text-[#718078]">Your account is connected. Your financial workspace is ready to be filled with your information.</p>
        <div className="mt-8 rounded-2xl border border-[#dce6de] bg-white p-6">
          <p className="text-sm font-semibold">Account details</p>
          <p className="mt-3 text-sm text-[#53645a]">Email: {user.email}</p>
          <p className="mt-1 text-sm text-[#53645a]">Preferred currency: {currency}</p>
          <p className="mt-4 text-xs text-[#829087]">Your dashboard currently contains no transactions. Add income, expenses, budgets and savings goals as the next step.</p>
        </div>
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {["Income & expenses","Budgets","Savings goals","Debt planner"].map((item) => <div key={item} className="rounded-2xl border border-[#e8eee9] bg-white p-5"><p className="font-semibold">{item}</p><p className="mt-2 text-xs text-[#829087]">Coming next</p></div>)}
        </div>
      </section>
    </main>
  );
}
