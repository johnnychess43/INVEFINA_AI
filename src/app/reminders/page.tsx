import Link from "next/link";
import { redirect } from "next/navigation";
import { Bell, CalendarClock, CheckCircle2, Circle, Clock3, Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "@/app/auth/actions";
import { createReminder, deleteReminder, sendTestReminderEmail, toggleReminder } from "./actions";

export const dynamic = "force-dynamic";

type Reminder = {
  id: string;
  title: string;
  description: string | null;
  reminder_type: "bill" | "budget" | "savings" | "other";
  due_at: string;
  is_completed: boolean;
};

const today = () => new Date().toISOString().slice(0, 10);
const dateLabel = (value: string) => new Date(value).toLocaleDateString("en", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

function ReminderCard({ item }: { item: Reminder }) {
  const date = item.due_at.slice(0, 10);
  const overdue = date < today() && !item.is_completed;
  const dueToday = date === today() && !item.is_completed;
  const category = { bill: "Bill payment", budget: "Budget check", savings: "Savings goal", other: "Other" }[item.reminder_type];
  return (
    <article className={`rounded-2xl border p-4 ${item.is_completed ? "border-[#e5ece7] bg-[#f8faf8]" : overdue ? "border-red-200 bg-red-50/60" : "border-[#e5ece7] bg-white"}`}>
      <div className="flex items-start gap-3">
        <form action={toggleReminder} className="pt-0.5">
          <input type="hidden" name="reminder_id" value={item.id}/>
          <input type="hidden" name="is_completed" value={String(!item.is_completed)}/>
          <button type="submit" aria-label={item.is_completed ? "Reopen reminder" : "Mark reminder complete"} className="rounded-full text-[#15945b] hover:opacity-70">
            {item.is_completed ? <CheckCircle2 size={22}/> : <Circle size={22}/>}
          </button>
        </form>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className={`font-semibold ${item.is_completed ? "text-[#829087] line-through" : "text-[#10231a]"}`}>{item.title}</h3>
            <span className="rounded-full bg-[#edf8f1] px-2.5 py-1 text-[10px] font-semibold text-[#137b4c]">{category}</span>
            {overdue && <span className="rounded-full bg-red-100 px-2.5 py-1 text-[10px] font-semibold text-red-700">Overdue</span>}
            {dueToday && <span className="rounded-full bg-amber-100 px-2.5 py-1 text-[10px] font-semibold text-amber-800">Due today</span>}
          </div>
          {item.description && <p className="mt-1.5 whitespace-pre-wrap text-sm text-[#718078]">{item.description}</p>}
          <p className="mt-2 flex items-center gap-1.5 text-xs text-[#829087]"><CalendarClock size={13}/> Due {dateLabel(date)}</p>
        </div>
        <form action={deleteReminder}>
          <input type="hidden" name="reminder_id" value={item.id}/>
          <button type="submit" aria-label={`Delete ${item.title}`} className="rounded-lg p-2 text-[#9aa69f] hover:bg-red-50 hover:text-red-600"><Trash2 size={16}/></button>
        </form>
      </div>
    </article>
  );
}

export default async function RemindersPage({ searchParams }: { searchParams: Promise<{ error?: string; success?: string }> }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const [{ data, error }, params] = await Promise.all([
    supabase.from("reminders").select("id,title,description,reminder_type,due_at,is_completed").eq("user_id", user.id).order("due_at", { ascending: true }),
    searchParams,
  ]);
  const reminders = (data ?? []) as Reminder[];
  const pending = reminders.filter((item) => !item.is_completed);
  const completed = reminders.filter((item) => item.is_completed);
  const todayValue = today();
  const overdueCount = pending.filter((item) => item.due_at.slice(0, 10) < todayValue).length;
  const upcomingCount = pending.length - overdueCount;
  const grouped = [
    { title: "Needs attention", items: pending.filter((item) => item.due_at.slice(0, 10) < todayValue) },
    { title: "Upcoming reminders", items: pending.filter((item) => item.due_at.slice(0, 10) >= todayValue) },
  ];

  return (
    <main className="min-h-screen bg-[#f6f8f6] text-[#10231a]">
      <header className="border-b border-[#e7ede8] bg-white"><div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-4">
        <Link href="/" className="text-lg font-bold">INVEFINA <span className="text-[#15945b]">AI</span></Link>
        <nav className="flex flex-wrap items-center gap-2 text-sm"><Link href="/dashboard" className="rounded-xl border border-[#dce6de] px-3 py-2 font-semibold">Dashboard</Link><Link href="/budgets" className="rounded-xl border border-[#dce6de] px-3 py-2 font-semibold">Budgets</Link><Link href="/savings" className="rounded-xl border border-[#dce6de] px-3 py-2 font-semibold">Savings</Link><form action={signOut}><button className="rounded-xl border border-[#dce6de] px-3 py-2 font-semibold">Sign out</button></form></nav>
      </div></header>
      <section className="mx-auto max-w-6xl px-5 py-9">
        <p className="text-xs font-bold uppercase tracking-[.18em] text-[#15945b]">Stay on track</p>
        <div className="mt-2 flex flex-wrap items-end justify-between gap-4"><div><h1 className="flex items-center gap-2 text-3xl font-semibold"><Bell className="text-[#15945b]" size={28}/> Smart reminders</h1><p className="mt-2 text-sm text-[#718078]">Keep important payments, budgets and savings goals on your radar.</p></div><span className="rounded-xl border border-[#dce6de] bg-white px-4 py-2 text-sm">Today · {dateLabel(todayValue)}</span></div>
        {params.error && <div role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">{params.error}</div>}
        {params.success && <div role="status" className="mt-5 rounded-xl border border-[#cce9d6] bg-[#edf8f1] p-3 text-sm text-[#126b42]">{params.success}</div>}
        {error && <div role="alert" className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">Could not load reminders: {error.message}</div>}
        <div className="mt-7 grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-[#e5ece7] bg-white p-5"><p className="text-sm text-[#718078]">Pending reminders</p><p className="mt-2 text-2xl font-semibold">{pending.length}</p></div>
          <div className="rounded-2xl border border-[#f2d2d0] bg-white p-5"><p className="text-sm text-[#718078]">Overdue</p><p className="mt-2 text-2xl font-semibold text-red-600">{overdueCount}</p></div>
          <div className="rounded-2xl border border-[#e5ece7] bg-white p-5"><p className="text-sm text-[#718078]">Upcoming</p><p className="mt-2 text-2xl font-semibold text-[#15945b]">{upcomingCount}</p></div>
        </div>
        <div className="mt-7 grid items-start gap-6 lg:grid-cols-[.75fr_1.25fr]">
          <section className="rounded-2xl border border-[#e5ece7] bg-white p-5">
            <h2 className="flex items-center gap-2 text-lg font-semibold"><CalendarClock size={19} className="text-[#15945b]"/> Create a reminder</h2>
            <p className="mt-1 text-sm text-[#829087]">Add a due date and a short note to help you remember.</p>
            <form action={createReminder} className="mt-5 space-y-4">
              <div><label htmlFor="title" className="mb-1.5 block text-sm font-medium">Reminder title</label><input id="title" name="title" minLength={2} maxLength={120} required placeholder="e.g. Pay electricity bill" className="w-full rounded-xl border border-[#dce6de] px-3 py-3 text-sm"/></div>
              <div><label htmlFor="reminder_type" className="mb-1.5 block text-sm font-medium">Reminder type</label><select id="reminder_type" name="reminder_type" defaultValue="bill" className="w-full rounded-xl border border-[#dce6de] bg-white px-3 py-3 text-sm"><option value="bill">Bill payment</option><option value="budget">Budget check</option><option value="savings">Savings goal</option><option value="other">Other</option></select></div>
              <div><label htmlFor="due_date" className="mb-1.5 block text-sm font-medium">Due date</label><input id="due_date" name="due_date" type="date" min="2000-01-01" defaultValue={todayValue} required className="w-full rounded-xl border border-[#dce6de] px-3 py-3 text-sm"/></div>
              <div><label htmlFor="description" className="mb-1.5 block text-sm font-medium">Note <span className="font-normal text-[#829087]">(optional)</span></label><textarea id="description" name="description" maxLength={500} rows={3} placeholder="Add any useful details..." className="w-full rounded-xl border border-[#dce6de] px-3 py-3 text-sm"/></div>
              <button type="submit" className="w-full rounded-xl bg-[#0d2b20] px-4 py-3 text-sm font-semibold text-white hover:bg-[#174532]">Save reminder</button>
            </form>
            <div className="mt-5 rounded-xl border border-[#dceee2] bg-[#f3faf5] p-4"><h3 className="text-sm font-semibold text-[#145c3c]">Email delivery test</h3><p className="mt-1 text-xs leading-5 text-[#60786b]">Send a one-time test message to your INVEFINA sign-in email to confirm Resend is connected.</p><form action={sendTestReminderEmail} className="mt-3"><button type="submit" className="w-full rounded-xl border border-[#15945b] bg-white px-4 py-2.5 text-sm font-semibold text-[#137b4c] hover:bg-[#edf8f1]">Send test email</button></form></div><p className="mt-4 text-xs leading-5 text-[#829087]">Your reminders are currently saved in the app. Automatic scheduled email reminders will be the next step after we confirm this test.</p>
          </section>
          <section className="space-y-6">
            {grouped.map((group) => <div key={group.title} className="overflow-hidden rounded-2xl border border-[#e5ece7] bg-white">
              <div className="border-b border-[#edf1ee] px-5 py-4"><h2 className="font-semibold">{group.title}</h2><p className="mt-1 text-xs text-[#829087]">{group.items.length} reminder{group.items.length === 1 ? "" : "s"}</p></div>
              {group.items.length ? <div className="space-y-3 p-4">{group.items.map((item) => <ReminderCard key={item.id} item={item}/>)}</div> : <p className="px-5 py-8 text-center text-sm text-[#829087]">Nothing here right now.</p>}
            </div>)}
            <div className="overflow-hidden rounded-2xl border border-[#e5ece7] bg-white">
              <div className="flex items-center justify-between border-b border-[#edf1ee] px-5 py-4"><div><h2 className="font-semibold">Completed</h2><p className="mt-1 text-xs text-[#829087]">{completed.length} completed reminder{completed.length === 1 ? "" : "s"}</p></div><CheckCircle2 className="text-[#15945b]" size={20}/></div>
              {completed.length ? <div className="space-y-3 p-4">{completed.map((item) => <ReminderCard key={item.id} item={item}/>)}</div> : <p className="px-5 py-8 text-center text-sm text-[#829087]">Completed reminders will appear here.</p>}
            </div>
          </section>
        </div>
        <p className="mt-5 flex items-center justify-center gap-2 text-xs text-[#829087]"><Clock3 size={13}/> Your reminders are private to your account and can be edited by marking them complete or reopening them.</p>
      </section>
    </main>
  );
}
