"use server";

import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { Route } from "next";

const currencies = ["KES", "USD", "GBP", "EUR", "UGX", "TZS", "RWF", "ZAR", "NGN", "INR", "CAD", "AUD"];

function fail(message: string): never {
  redirect((`/savings?error=${encodeURIComponent(message.slice(0, 180))}`) as Route);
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
  revalidatePath("/savings");
  revalidatePath("/dashboard");
  redirect((`/savings?success=${encodeURIComponent(message)}`) as Route);
}

export async function createGoal(formData: FormData) {
  const { supabase, user } = await getUserClient();
  const name = String(formData.get("name") ?? "").trim();
  const target = Number(formData.get("target_amount"));
  const currency = String(formData.get("currency_code") ?? "KES").toUpperCase();
  const targetDate = String(formData.get("target_date") ?? "");
  if (name.length < 2 || name.length > 80) fail("Enter a goal name between 2 and 80 characters.");
  if (!Number.isFinite(target) || target <= 0 || target > 999999999999) fail("Enter a target amount greater than zero.");
  if (!currencies.includes(currency)) fail("Choose a supported currency.");
  if (!validDate(targetDate)) fail("Choose a valid target date.");
  const { error } = await supabase.from("savings_goals").insert({
    user_id: user.id, name, target_amount: target, current_amount: 0,
    currency_code: currency, target_date: targetDate || null, status: "active",
  });
  if (error) fail(error.message);
  finish("Savings goal created.");
}

export async function contributeToGoal(formData: FormData) {
  const { supabase, user } = await getUserClient();
  const id = String(formData.get("goalId") ?? "");
  const amount = Number(formData.get("amount"));
  if (!/^[0-9a-f-]{36}$/i.test(id)) fail("That savings goal could not be identified.");
  if (!Number.isFinite(amount) || amount <= 0 || amount > 999999999999) fail("Enter a contribution greater than zero.");
  const { data: goal, error: lookupError } = await supabase.from("savings_goals")
    .select("id,current_amount,target_amount,status").eq("id", id).eq("user_id", user.id).single();
  if (lookupError || !goal) fail(lookupError?.message || "Savings goal not found.");
  if (goal.status !== "active") fail("Only active goals can receive contributions.");
  const nextAmount = Number(goal.current_amount) + amount;
  const { error } = await supabase.from("savings_goals").update({
    current_amount: nextAmount,
    status: nextAmount >= Number(goal.target_amount) ? "completed" : "active",
    updated_at: new Date().toISOString(),
  }).eq("id", id).eq("user_id", user.id);
  if (error) fail(error.message);
  finish(nextAmount >= Number(goal.target_amount) ? "Congratulations! Your goal is complete." : "Savings contribution added.");
}

export async function updateGoal(formData: FormData) {
  const { supabase, user } = await getUserClient();
  const id = String(formData.get("goalId") ?? "");
  const name = String(formData.get("name") ?? "").trim();
  const target = Number(formData.get("target_amount"));
  const targetDate = String(formData.get("target_date") ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(id)) fail("That savings goal could not be identified.");
  if (name.length < 2 || name.length > 80) fail("Enter a goal name between 2 and 80 characters.");
  if (!Number.isFinite(target) || target <= 0 || target > 999999999999) fail("Enter a valid target amount.");
  if (!validDate(targetDate)) fail("Choose a valid target date.");
  const { data: goal, error: lookupError } = await supabase.from("savings_goals")
    .select("current_amount,status").eq("id", id).eq("user_id", user.id).single();
  if (lookupError || !goal) fail(lookupError?.message || "Savings goal not found.");
  const status = goal.status === "paused" ? "paused" : Number(goal.current_amount) >= target ? "completed" : "active";
  const { error } = await supabase.from("savings_goals").update({
    name, target_amount: target, target_date: targetDate || null, status, updated_at: new Date().toISOString(),
  }).eq("id", id).eq("user_id", user.id);
  if (error) fail(error.message);
  finish("Savings goal updated.");
}

export async function toggleGoalStatus(formData: FormData) {
  const { supabase, user } = await getUserClient();
  const id = String(formData.get("goalId") ?? "");
  const nextStatus = String(formData.get("nextStatus") ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(id) || !["active", "paused"].includes(nextStatus)) fail("Invalid savings goal action.");
  const { error } = await supabase.from("savings_goals").update({
    status: nextStatus, updated_at: new Date().toISOString(),
  }).eq("id", id).eq("user_id", user.id).neq("status", "completed");
  if (error) fail(error.message);
  finish(nextStatus === "paused" ? "Savings goal paused." : "Savings goal resumed.");
}

export async function deleteGoal(formData: FormData) {
  const { supabase, user } = await getUserClient();
  const id = String(formData.get("goalId") ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(id)) fail("That savings goal could not be identified.");
  const { error } = await supabase.from("savings_goals").delete().eq("id", id).eq("user_id", user.id);
  if (error) fail(error.message);
  finish("Savings goal deleted.");
}
