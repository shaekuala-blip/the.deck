// Practice streaks live in Supabase (the `streaks` table), so a streak
// follows the student's account to any device. All the "what day is it"
// math happens inside the database, in Central time -- see
// supabase/streaks.sql -- so a phone with the wrong clock can't cheat.

import { createClient } from "@/lib/supabase/client";

// Call when the student finishes a practice round. Counts at most once per
// Central day. Returns the new streak, or null if it couldn't be saved.
export async function logPractice(deckId) {
  if (!deckId) return null;
  try {
    const supabase = createClient();
    const { data, error } = await supabase.rpc("log_practice", { p_deck_id: deckId });
    if (error) throw error;
    return data;
  } catch (err) {
    console.error("Couldn't save practice streak:", err);
    return null;
  }
}

// Returns { streak, practicedToday }. A streak stays alive through the end
// of the day after the last practice, then drops to 0.
export async function getMyStreak(deckId) {
  if (!deckId) return { streak: 0, practicedToday: false };
  const supabase = createClient();
  const { data, error } = await supabase.rpc("my_streak", { p_deck_id: deckId });
  if (error) throw error;
  const row = Array.isArray(data) ? data[0] : data;
  return { streak: row?.streak ?? 0, practicedToday: !!row?.practiced_today };
}
