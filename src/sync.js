import { supabase } from "./supabaseClient.js";

// Table: app_state (user_id uuid, key text, value jsonb, updated_at timestamptz)
// See supabase-schema.sql for the exact setup + Row Level Security policies.

export async function pushState(userId, key, value) {
  if (!userId) return;
  const { error } = await supabase
    .from("app_state")
    .upsert(
      { user_id: userId, key, value, updated_at: new Date().toISOString() },
      { onConflict: "user_id,key" }
    );
  if (error) console.error(`Sync push failed for "${key}":`, error.message);
}

export async function pullAllState(userId) {
  if (!userId) return {};
  const { data, error } = await supabase
    .from("app_state")
    .select("key, value")
    .eq("user_id", userId);

  if (error) {
    console.error("Sync pull failed:", error.message);
    return {};
  }
  const result = {};
  (data || []).forEach((row) => { result[row.key] = row.value; });
  return result;
}
