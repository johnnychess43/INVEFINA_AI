"use server";

import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { Route } from "next";

const allowedCurrencies = ["KES", "USD", "GBP", "EUR", "UGX", "TZS", "RWF", "ZAR", "NGN", "INR", "CAD", "AUD"];

function message(value: string) {
  return encodeURIComponent(value.slice(0, 160));
}

function showError(value: string): never {
  redirect((`/transactions?error=${message(value)}`) as Route);
}

export async function createTransaction(formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const type = String(formData.get("transaction_type") ?? "");
  const amount = Number(formData.get("amount"));
  const currency = String(formData.get("currency_code") ?? "KES").toUpperCase();
  const category = String(formData.get("category") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  const date = String(formData.get("transaction_date") ?? "");

  if (!["income", "expense"].includes(type)) {
    showError("Choose income or expense.");
  }
  if (!Number.isFinite(amount) || amount <= 0 || amount > 999999999999) {
    showError("Enter an amount greater than zero.");
  }
  if (!allowedCurrencies.includes(currency)) {
    showError("Choose a supported currency.");
  }
  if (!category || category.length > 60 || description.length > 180) {
    showError("Enter a category (up to 60 characters) and a description under 180 characters.");
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date))) {
    showError("Choose a valid transaction date.");
  }

  const { error } = await supabase.from("transactions").insert({
    user_id: user.id,
    transaction_type: type,
    amount,
    currency_code: currency,
    category,
    description: description || null,
    transaction_date: date,
  });

  if (error) showError(error.message);
  revalidatePath("/transactions");
  revalidatePath("/dashboard");
  redirect("/transactions?success=Transaction%20saved.");
}

export async function deleteTransaction(formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const id = String(formData.get("transactionId") ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(id)) {
    showError("That transaction could not be identified.");
  }

  const { error } = await supabase
    .from("transactions")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id);

  if (error) redirect("/transactions?error=" + message(error.message));
  revalidatePath("/transactions");
  revalidatePath("/dashboard");
  redirect("/transactions?success=Transaction%20deleted.");
}
