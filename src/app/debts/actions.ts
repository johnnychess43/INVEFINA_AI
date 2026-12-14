"use server";

import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { Route } from "next";

const currencies = ["KES", "USD", "GBP", "EUR", "UGX", "TZS", "RWF", "ZAR", "NGN", "INR", "CAD", "AUD"];
function fail(message: string): never {
  redirect((`/debts?error=${encodeURIComponent(message.slice(0, 180))}`) as Route);
}
function validDate(value: string) {
  if (!value) return true;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}
async function getUserClient() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  return { supabase, user };
}
function finish(message: string): never {
  revalidatePath("/debts");
  revalidatePath("/dashboard");
  redirect((`/debts?success=${encodeURIComponent(message)}`) as Route);
}

export async function createDebt(formData: FormData) {
  const { supabase, user } = await getUserClient();
  const name = String(formData.get("debt_name") ?? "").trim();
  const original = Number(formData.get("original_amount"));
  const remaining = Number(formData.get("remaining_amount"));
  const rate = Number(formData.get("interest_rate") || 0);
  const minimum = Number(formData.get("minimum_payment") || 0);
  const currency = String(formData.get("currency_code") ?? "KES").toUpperCase();
  const dueDate = String(formData.get("due_date") ?? "");
  if (name.length < 2 || name.length > 100) fail("Enter a debt name between 2 and 100 characters.");
  if (!Number.isFinite(original) || original <= 0 || original > 999999999999) fail("Enter a valid original debt amount.");
  if (!Number.isFinite(remaining) || remaining < 0 || remaining > original) fail("Remaining balance must be between zero and the original amount.");
  if (!Number.isFinite(rate) || rate < 0 || rate > 1000) fail("Enter a valid annual interest rate.");
  if (!Number.isFinite(minimum) || minimum < 0 || minimum > 999999999999) fail("Enter a valid minimum payment.");
  if (!currencies.includes(currency)) fail("Choose a supported currency.");
  if (!validDate(dueDate)) fail("Choose a valid due date.");
  const status = remaining === 0 ? "paid" : "active";
  const { error } = await supabase.from("debts").insert({
    user_id: user.id, debt_name: name, original_amount: original, remaining_amount: remaining,
    interest_rate: rate, minimum_payment: minimum, currency_code: currency,
    due_date: dueDate || null, status,
  });
  if (error) fail(error.message);
  finish("Debt added successfully.");
}

export async function recordRepayment(formData: FormData) {
  const { supabase, user } = await getUserClient();
  const id = String(formData.get("debtId") ?? "");
  const amount = Number(formData.get("amount"));
  if (!/^[0-9a-f-]{36}$/i.test(id)) fail("That debt could not be identified.");
  if (!Number.isFinite(amount) || amount <= 0 || amount > 999999999999) fail("Enter a repayment greater than zero.");
  const { data: debt, error: lookupError } = await supabase.from("debts")
    .select("remaining_amount,status").eq("id", id).eq("user_id", user.id).single();
  if (lookupError || !debt) fail(lookupError?.message || "Debt not found.");
  if (debt.status !== "active") fail("Only active debts can receive repayments.");
  if (amount > Number(debt.remaining_amount)) fail("Repayment cannot exceed the outstanding balance.");
  const next = Number(debt.remaining_amount) - amount;
  const { error } = await supabase.from("debts").update({
    remaining_amount: next, status: next === 0 ? "paid" : "active", updated_at: new Date().toISOString(),
  }).eq("id", id).eq("user_id", user.id);
  if (error) fail(error.message);
  finish(next === 0 ? "Debt fully repaid. Congratulations!" : "Repayment recorded and balance updated.");
}

export async function updateDebt(formData: FormData) {
  const { supabase, user } = await getUserClient();
  const id = String(formData.get("debtId") ?? "");
  const name = String(formData.get("debt_name") ?? "").trim();
  const original = Number(formData.get("original_amount"));
  const remaining = Number(formData.get("remaining_amount"));
  const rate = Number(formData.get("interest_rate") || 0);
  const minimum = Number(formData.get("minimum_payment") || 0);
  const dueDate = String(formData.get("due_date") ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(id)) fail("That debt could not be identified.");
  if (name.length < 2 || name.length > 100) fail("Enter a valid debt name.");
  if (!Number.isFinite(original) || original <= 0 || !Number.isFinite(remaining) || remaining < 0 || remaining > original) fail("Check the original and remaining amounts.");
  if (!Number.isFinite(rate) || rate < 0 || rate > 1000 || !Number.isFinite(minimum) || minimum < 0) fail("Check the interest rate and minimum payment.");
  if (!validDate(dueDate)) fail("Choose a valid due date.");
  const { error } = await supabase.from("debts").update({
    debt_name: name, original_amount: original, remaining_amount: remaining,
    interest_rate: rate, minimum_payment: minimum, due_date: dueDate || null,
    status: remaining === 0 ? "paid" : "active", updated_at: new Date().toISOString(),
  }).eq("id", id).eq("user_id", user.id);
  if (error) fail(error.message);
  finish("Debt details updated.");
}

export async function toggleDebtStatus(formData: FormData) {
  const { supabase, user } = await getUserClient();
  const id = String(formData.get("debtId") ?? "");
  const nextStatus = String(formData.get("nextStatus") ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(id) || !["active", "paused"].includes(nextStatus)) fail("Invalid debt action.");
  const { error } = await supabase.from("debts").update({
    status: nextStatus, updated_at: new Date().toISOString(),
  }).eq("id", id).eq("user_id", user.id).neq("status", "paid");
  if (error) fail(error.message);
  finish(nextStatus === "paused" ? "Debt paused." : "Debt resumed.");
}

export async function deleteDebt(formData: FormData) {
  const { supabase, user } = await getUserClient();
  const id = String(formData.get("debtId") ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(id)) fail("That debt could not be identified.");
  const { data: deleted, error } = await supabase.from("debts")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id)
    .select("id")
    .maybeSingle();
  if (error) fail(`Could not delete this debt: ${error.message}`);
  if (!deleted) fail("No matching debt was deleted. Refresh the page and try again.");
  finish("Debt record deleted successfully.");
}
