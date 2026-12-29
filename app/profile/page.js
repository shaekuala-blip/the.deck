"use client";

import { useEffect, useState } from "react";
import { getDeck } from "@/lib/decks";
import { getMyStreak } from "@/lib/streak";
import { getDuelLadder } from "@/lib/duelLadder";
import { getDailyLeaderboard } from "@/lib/dailyPuzzle";
import { effectiveDeckId } from "@/lib/activeDeck";
import { displayName } from "@/lib/displayName";
import { createClient } from "@/lib/supabase/client";
import Header from "@/components/Header";
import AuthGate from "@/components/AuthGate";
import { useAuth } from "@/components/AuthProvider";

export default function Profile() {
  return (
    <AuthGate>
      <ProfileContent />
    </AuthGate>
  );
}

function ProfileContent() {
  const { roster } = useAuth();
  const isAdmin = roster.role === "admin";

  return (
    <main className="min-h-dvh bg-green-dark flex flex-col items-center justify-center gap-6 px-6 text-center">
      <Header />
      <h1 className="text-2xl font-medium text-off-white">Profile</h1>
      {isAdmin ? <AdminProfile roster={roster} /> : <StudentProfile roster={roster} />}
    </main>
  );
}

// Loads the streak and this person's place on both leaderboards for one deck.
// Each field stays null while loading, and "error" if its lookup failed.
function useProfileStats(deckId, email) {
  const [stats, setStats] = useState({ streak: null, duel: null, daily: null });

  useEffect(() => {
    if (!deckId) return;
    let active = true;
    const set = (key, value) => active && setStats((s) => ({ ...s, [key]: value }));

    getMyStreak(deckId)
      .then((r) => set("streak", r))
      .catch(() => set("streak", "error"));

    getDuelLadder(deckId)
      .then((rows) => {
        const i = rows.findIndex((r) => r.email === email);
        set("duel", { rank: i === -1 ? null : i + 1, total: rows.length });
      })
      .catch(() => set("duel", "error"));

    getDailyLeaderboard(deckId)
      .then((rows) => {
        const mine = rows.find((r) => r.email === email);
        // Ties share a place: your place is 1 + the number of faster times.
        const rank = mine ? 1 + rows.filter((r) => r.elapsed_seconds < mine.elapsed_seconds).length : null;
        set("daily", { rank, total: rows.length, seconds: mine?.elapsed_seconds });
      })
      .catch(() => set("daily", "error"));

    return () => {
      active = false;
    };
  }, [deckId, email]);

  return stats;
}

function streakText(s) {
  if (s === null) return "...";
  if (s === "error") return "Couldn't load";
  return `${s.streak} day${s.streak === 1 ? "" : "s"}`;
}

function duelText(d) {
  if (d === null) return "...";
  if (d === "error") return "Couldn't load";
  return d.rank ? `#${d.rank} of ${d.total}` : "Not on the ladder yet";
}

function dailyText(d) {
  if (d === null) return "...";
  if (d === "error") return "Couldn't load";
  return d.rank ? `#${d.rank} of ${d.total} (${d.seconds}s)` : "Not played yet today";
}

function StatRows({ stats }) {
  return (
    <>
      <Row label="Duel ladder" value={duelText(stats.duel)} />
      <Row label="Today's Daily Card" value={dailyText(stats.daily)} />
    </>
  );
}

function StudentProfile({ roster }) {
  const [deckName, setDeckName] = useState("...");
  const stats = useProfileStats(roster.deck_id, roster.email);

  useEffect(() => {
    getDeck(roster.deck_id).then((d) => setDeckName(d?.name || roster.deck_id));
  }, [roster.deck_id]);

  return (
    <div className="bg-off-white rounded-xl p-6 w-full max-w-xs flex flex-col gap-3 text-left">
      <Row label="Name" value={roster.name} />
      <Row label="Email" value={roster.email} />
      <Row label="Course" value={deckName} />
      <Row label="Streak" value={streakText(stats.streak)} />
      <StatRows stats={stats} />
    </div>
  );
}

function AdminProfile({ roster }) {
  const [honorific, setHonorific] = useState(roster.honorific || "");
  const [saved, setSaved] = useState(false);
  // Admins can belong to several decks; show the one they're currently in.
  const [deckId] = useState(() => effectiveDeckId(roster));
  const stats = useProfileStats(deckId, roster.email);

  async function save(e) {
    e.preventDefault();
    const supabase = createClient();
    const { error } = await supabase.rpc("update_my_honorific", { new_honorific: honorific || null });
    if (!error) {
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    }
  }

  return (
    <div className="bg-off-white rounded-xl p-6 w-full max-w-xs flex flex-col gap-4 text-left">
      <Row label="Name" value={displayName(roster) || roster.name} />
      <Row label="Email" value={roster.email} />
      {deckId && (
        <>
          <Row label="Streak" value={streakText(stats.streak)} />
          <StatRows stats={stats} />
        </>
      )}
      <form onSubmit={save} className="flex flex-col gap-2">
        <label className="text-xs text-blue/70">Honorific (students see you as, for example, "Ms. Fox")</label>
        <div className="flex gap-2">
          <input
            value={honorific}
            onChange={(e) => setHonorific(e.target.value)}
            placeholder="e.g. Mr., Ms., Dr."
            className="flex-1 border border-blue rounded-lg px-3 py-2 text-sm text-blue bg-off-white"
          />
          <button type="submit" className="px-4 py-2 rounded-lg bg-green-light text-green-dark text-sm">
            Save
          </button>
        </div>
        {saved && <p className="text-xs text-green-dark">Saved.</p>}
      </form>
    </div>
  );
}

function Row({ label, value }) {
  return (
    <div>
      <p className="text-xs text-blue/60">{label}</p>
      <p className="text-blue">{value}</p>
    </div>
  );
}
