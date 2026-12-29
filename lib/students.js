// Student roster management for admins. These go through database functions
// (see supabase/second_update.sql) that check the caller is an admin -- the
// roster table itself is not readable or writable by students.
import { createClient } from "@/lib/supabase/client";

export async function listStudents(deckId) {
  const supabase = createClient();
  const { data, error } = await supabase.rpc("admin_list_students", { p_deck_id: deckId });
  if (error) throw error;
  return data || [];
}

// students: [{ email, name }]. Returns { added, moved, skipped }.
// "moved" = the email was already a student on a different deck, so they
// were moved to this one.
export async function addStudents(deckId, students) {
  const supabase = createClient();
  const { data, error } = await supabase.rpc("admin_add_students", {
    p_deck_id: deckId,
    p_students: students,
  });
  if (error) throw error;
  return data;
}

export async function removeStudent(email) {
  const supabase = createClient();
  const { error } = await supabase.rpc("admin_remove_student", { p_email: email });
  if (error) throw error;
}

export async function deleteDeck(deckId) {
  const supabase = createClient();
  const { error } = await supabase.rpc("admin_delete_deck", { p_deck_id: deckId });
  if (error) throw error;
}
