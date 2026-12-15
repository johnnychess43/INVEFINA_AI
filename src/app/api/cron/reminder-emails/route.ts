import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Reminder = {
  id: string;
  user_id: string;
  title: string;
  description: string | null;
  reminder_type: string;
  due_at: string;
};

function utcDate(offsetDays: number) {
  const date = new Date();
  date.setUTCHours(0, 0, 0, 0);
  date.setUTCDate(date.getUTCDate() + offsetDays);
  return date.toISOString().slice(0, 10);
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[character] ?? character);
}

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const resendKey = process.env.RESEND_API_KEY;
  const testRecipient = process.env.RESEND_TEST_RECIPIENT?.trim().toLowerCase();
  if (!resendKey || !testRecipient) {
    return NextResponse.json(
      { error: "Email automation is missing RESEND_API_KEY or RESEND_TEST_RECIPIENT." },
      { status: 500 },
    );
  }

  try {
    const supabase = createAdminClient();
    const yesterday = utcDate(-1);
    const tomorrow = utcDate(1);
    const start = `${yesterday}T00:00:00.000Z`;
    const end = `${tomorrow}T23:59:59.999Z`;

    const { data: reminders, error } = await supabase
      .from("reminders")
      .select("id,user_id,title,description,reminder_type,due_at")
      .eq("is_completed", false)
      .gte("due_at", start)
      .lte("due_at", end)
      .order("due_at", { ascending: true });

    if (error) throw error;
    const items = (reminders ?? []) as Reminder[];
    let sent = 0;
    let skipped = 0;
    const failures: string[] = [];
    const userEmails = new Map<string, string | null>();

    for (const item of items) {
      let email = userEmails.get(item.user_id);
      if (email === undefined) {
        const { data, error: userError } = await supabase.auth.admin.getUserById(item.user_id);
        if (userError) {
          failures.push(`Could not look up account for reminder ${item.id}.`);
          continue;
        }
        email = data.user?.email?.toLowerCase() ?? null;
        userEmails.set(item.user_id, email);
      }

      // Resend's shared test sender is restricted to the account owner's address.
      // This allowlist keeps the Hobby/test phase from attempting delivery to other users.
      if (!email || email !== testRecipient) {
        skipped += 1;
        continue;
      }

      const dueDate = item.due_at.slice(0, 10);
      const today = utcDate(0);
      const kind = dueDate < today ? "overdue" : dueDate === today ? "due_today" : "day_before";
      const { data: existing, error: logReadError } = await supabase
        .from("email_reminder_logs")
        .select("id")
        .eq("reminder_id", item.id)
        .eq("notification_type", kind)
        .maybeSingle();
      if (logReadError) {
        failures.push(`Could not check email history for reminder ${item.id}.`);
        continue;
      }
      if (existing) {
        skipped += 1;
        continue;
      }

      const labels = {
        day_before: "Due tomorrow",
        due_today: "Due today",
        overdue: "Overdue reminder",
      } as const;
      const heading = labels[kind as keyof typeof labels];
      const title = escapeHtml(item.title);
      const description = item.description ? `<p style="color:#60786b">${escapeHtml(item.description)}</p>` : "";
      const subject = `INVEFINA AI: ${heading} — ${item.title}`;
      const html = `<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#183629"><p style="color:#15945b;font-weight:bold">INVEFINA AI</p><h2>${heading}</h2><p>This is a friendly reminder about:</p><h3>${title}</h3>${description}<p>Due date: <strong>${dueDate}</strong></p><p style="color:#718078;font-size:13px">Manage your reminders by signing in to INVEFINA AI.</p></div>`;

      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${resendKey}`,
          "Content-Type": "application/json",
          "Idempotency-Key": `invefina-${item.id}-${kind}`,
        },
        body: JSON.stringify({
          from: "INVEFINA AI <onboarding@resend.dev>",
          to: [email],
          subject,
          html,
        }),
        cache: "no-store",
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        failures.push(`Resend rejected reminder ${item.id}: ${String(result?.message ?? "unknown error").slice(0, 160)}`);
        continue;
      }

      const { error: logError } = await supabase.from("email_reminder_logs").insert({
        reminder_id: item.id,
        user_id: item.user_id,
        notification_type: kind,
      });
      if (logError) {
        failures.push(`Email sent but history could not be saved for reminder ${item.id}.`);
        continue;
      }
      sent += 1;
    }

    return NextResponse.json({ ok: failures.length === 0, checked: items.length, sent, skipped, failures });
  } catch (error) {
    console.error("Reminder email cron failed:", error);
    return NextResponse.json({ error: "Reminder email job failed." }, { status: 500 });
  }
}
