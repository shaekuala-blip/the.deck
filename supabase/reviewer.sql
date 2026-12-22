-- Adds a sign-in for the person at your district who reviews the site.
-- Run in Supabase: SQL Editor > New query > paste > edit the email > Run.
--
-- 1. Replace reviewer@example.org with the reviewer's real Google account.
--    They must be able to sign in with Google (a district Google account
--    works; a Microsoft-only account does not).
-- 2. They get a normal STUDENT login in the Algebra I deck: they can try the
--    Daily Card, Mastery, and Duel, but cannot reach the admin pages.
-- 3. When the review is finished, remove them with the last line below.

insert into roster (email, name, role, deck_id)
values ('reviewer@example.org', 'District Reviewer', 'student', 'algebra-1')
on conflict (email) do nothing;

-- To remove the reviewer later, run this instead:
-- delete from roster where email = 'reviewer@example.org';
