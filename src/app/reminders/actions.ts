"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

function message(kind: "success" | "error", text: string) {
  return redirect(`/reminders?${kind}=${encodeURIComponent(text)}`);
}

export async function createReminder(formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const title = String(formData.get("title") || "").trim();
  const description = String(formData.get("description") || "").trim();
  const reminderType = String(formData.get("reminder_type") || "bill");
  const dueDate = String(formData.get("due_date") || "");
  const allowedTypes = ["bill", "budget", "savings", "other"];

  if (title.length < 2 || title.length > 120) message("error", "Enter a title between 2 and 120 characters.");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dueDate) || Number.isNaN(Date.parse(`${dueDate}T00:00:00Z`))) message("error", "Choose a valid due date.");
  if (!allowedTypes.includes(reminderType)) message("error", "Choose a valid reminder category.");

  const { error } = await supabase.from("reminders").insert({
    user_id: user.id,
    title,
    description: description.slice(0, 500) || null,
    reminder_type: reminderType,
    due_at: `${dueDate}T12:00:00.000Z`,
  });
  if (error) message("error", error.message);
  revalidatePath("/reminders");
  message("success", "Reminder created.");
}

export async function toggleReminder(formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const id = String(formData.get("reminder_id") || "");
  const completed = String(formData.get("is_completed") || "") === "true";
  if (!/^[0-9a-f-]{36}$/i.test(id)) message("error", "Invalid reminder.");

  const { error } = await supabase.from("reminders")
    .update({ is_completed: completed })
    .eq("id", id)
    .eq("user_id", user.id);
  if (error) message("error", error.message);
  revalidatePath("/reminders");
  message("success", completed ? "Reminder marked complete." : "Reminder reopened.");
}

export async function deleteReminder(formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const id = String(formData.get("reminder_id") || "");
  if (!/^[0-9a-f-]{36}$/i.test(id)) message("error", "Invalid reminder.");

  const { error } = await supabase.from("reminders").delete().eq("id", id).eq("user_id", user.id);
  if (error) message("error", error.message);
  revalidatePath("/reminders");
  message("success", "Reminder deleted.");
}

export async function sendTestReminderEmail() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  if (!user.email) message("error", "Your account does not have an email address.");

  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) message("error", "Email is not configured yet. Add RESEND_API_KEY in Vercel and redeploy.");

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: "INVEFINA AI <onboarding@resend.dev>",
      to: [user.email],
      subject: "INVEFINA AI — email reminders are connected",
      html: "<div style=\"font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#183629\"><h2 style=\"color:#15945b\">Email test successful</h2><p>Your INVEFINA AI account can now send email notifications through Resend.</p><p>When email reminders are enabled, you can receive helpful notices about upcoming bills, budgets and savings goals.</p><p style=\"color:#718078;font-size:13px\">This was a test message sent from your INVEFINA AI account.</p></div>",
    }),
    cache: "no-store",
  });

  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    const detail = typeof result?.message === "string" ? result.message : "Resend could not send the test email.";
    message("error", detail.slice(0, 220));
  }
  revalidatePath("/reminders");
  message("success", `Test email accepted by Resend for ${user.email}. Check your inbox and spam folder.`);
}

