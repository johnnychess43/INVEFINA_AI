"use server";

import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { Route } from "next";

const allowedCurrencies = ["KES", "USD", "GBP", "EUR", "UGX", "TZS", "RWF", "ZAR", "NGN", "INR", "CAD", "AUD"];
const allowedCategories = ["Food", "Transport", "Rent", "Utilities", "Shopping", "Healthcare", "Education", "Entertainment", "Debt payment", "Other expense"];

function fail(value: string): never {
  redirect((`/budgets?error=${encodeURIComponent(value.slice(0, 160))}`) as Route);
}

export async function saveBudget(formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const category = String(formData.get("category") ?? "");
  const amount = Number(formData.get("amount"));
  const currency = String(formData.get("currency_code") ?? "KES").toUpperCase();
  const month = String(formData.get("month") ?? "");
  if (!allowedCategories.includes(category)) fail("Choose a valid budget category.");
  if (!Number.isFinite(amount) || amount <= 0 || amount > 999999999999) fail("Enter a budget amount greater than zero.");
  if (!allowedCurrencies.includes(currency)) fail("Choose a supported currency.");
  if (!/^\\d{4}-\\d{2}$/.test(month)) fail("Choose a valid budget month.");

  const [year, monthNumber] = month.split("-").map(Number);
  const start = new Date(Date.UTC(year, monthNumber - 1, 1));
  if (start.getUTCFullYear() !== year || start.getUTCMonth() !== monthNumber - 1) fail("Choose a valid budget month.");
  const end = new Date(Date.UTC(year, monthNumber, 0));
  const periodStart = start.toISOString().slice(0, 10);
  const periodEnd = end.toISOString().slice(0, 10);

  const { data: existing, error: lookupError } = await supabase.from("budgets")
    .select("id").eq("user_id", user.id).eq("category", category)
    .eq("currency_code", currency).eq("period_start", periodStart).eq("period_end", periodEnd)
    .maybeSingle();
  if (lookupError) fail(lookupError.message);

  const result = existing
    ? await supabase.from("budgets").update({ amount }).eq("id", existing.id).eq("user_id", user.id)
    : await supabase.from("budgets").insert({ user_id: user.id, category, amount, currency_code: currency, period_start: periodStart, period_end: periodEnd });
  if (result.error) fail(result.error.message);

  revalidatePath("/budgets");
  revalidatePath("/dashboard");
  redirect("/budgets?success=Budget%20saved.");
}

export async function deleteBudget(formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const id = String(formData.get("budgetId") ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(id)) fail("That budget could not be identified.");
  const { error } = await supabase.from("budgets").delete().eq("id", id).eq("user_id", user.id);
  if (error) fail(error.message);
  revalidatePath("/budgets");
  revalidatePath("/dashboard");
  redirect("/budgets?success=Budget%20deleted.");
}
