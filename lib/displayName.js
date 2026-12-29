// How a person is named to other people. Students are shown by their name
// (leaderboards) -- admins are shown the way a student would address them:
// "Ms. Fox", built from the honorific saved on their profile.
//
// The database does the same thing for names it stores on the leaderboards
// (see display_name_for() in supabase/second_update.sql), so the two agree.
export function displayName(person) {
  const name = (person?.name || "").trim();
  if (person?.role === "admin" && person.honorific?.trim()) {
    const last = name.split(/\s+/).pop() || "";
    return `${person.honorific.trim()} ${last}`.trim();
  }
  return name;
}
