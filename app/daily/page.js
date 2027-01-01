"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { getDeck, isDebutToday } from "@/lib/decks";
import { getTodayResult, recordTodayResult, getDailyLeaderboard } from "@/lib/dailyPuzzle";
import { effectiveDeckId } from "@/lib/activeDeck";
import { centralDayNumber } from "@/lib/centralTime";
import { answerKey, plainText } from "@/lib/displayText";
import { displayName } from "@/lib/displayName";
import { LINK_BUTTON } from "@/lib/styles";
import { BIG_CARD_STYLE, bigTextClass } from "@/lib/bigCard";
import Header from "@/components/Header";
import FlashCard from "@/components/FlashCard";
import CardText from "@/components/CardText";
import Leaderboard from "@/components/Leaderboard";
import InstructionsModal, { instructionsKey, instructionsSuppressed } from "@/components/InstructionsModal";
import AuthGate from "@/components/AuthGate";
import { useAuth } from "@/components/AuthProvider";

// Same card for every student in the group: pick deterministically by day.
// The day changes at midnight Central time.
function dailyCard(cards) {
  const dayNum = centralDayNumber();
  return cards[dayNum % cards.length];
}

export default function Daily() {
  return (
    <AuthGate>
      <DailyContent />
    </AuthGate>
  );
}

function DailyContent() {
  // AuthGate guarantees roster is non-null by the time this renders.
  const { roster } = useAuth();
  const [deckId] = useState(() => effectiveDeckId(roster));
  const [deck, setDeck] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!deckId) {
      setLoading(false);
      return;
    }
    let active = true;
    getDeck(deckId).then((d) => {
      if (active) {
        setDeck(d);
        setLoading(false);
      }
    });
    return () => {
      active = false;
    };
  }, [deckId]);

  if (loading) {
    return (
      <main className="min-h-dvh bg-green-dark flex items-center justify-center">
        <Header />
      </main>
    );
  }

  if (!deck) {
    return (
      <main className="min-h-dvh bg-green-dark flex flex-col items-center justify-center gap-4 px-6 text-center">
        <Header />
        <p className="text-off-white text-sm max-w-xs">
          Pick a deck first from "Choose Your Deck" on the home page.
        </p>
        <Link href="/" className={LINK_BUTTON}>Go there now</Link>
      </main>
    );
  }

  if (deck.cards.length === 0) {
    return (
      <main className="min-h-dvh bg-green-dark flex flex-col items-center justify-center gap-4 px-6 text-center">
        <Header />
        <p className="text-off-white text-sm max-w-xs">This deck doesn&apos;t have any cards yet.</p>
        <Link href="/" className={LINK_BUTTON}>Back to the deck</Link>
      </main>
    );
  }

  return <DailyGame deckId={deckId} cards={deck.cards} roster={roster} />;
}

function DailyGame({ deckId, cards, roster }) {
  const [card] = useState(() => dailyCard(cards));
  const [guess, setGuess] = useState("");
  // The clock starts when the student presses "Okay" on the instructions (or
  // right away if they chose not to see them). null = not started yet.
  const instructionsStorageKey = instructionsKey(roster.email, "daily");
  const [startedAt, setStartedAt] = useState(() =>
    instructionsSuppressed(instructionsKey(roster.email, "daily")) ? Date.now() : null
  );
  const [result, setResult] = useState(null); // null | "correct" | "wrong"
  const [elapsed, setElapsed] = useState(0);
  // undefined = haven't checked yet, null = checked and NOT played today,
  // a number = checked and already played with this score.
  const [alreadyPlayed, setAlreadyPlayed] = useState(undefined);
  const [board, setBoard] = useState(null); // null until the leaderboard has loaded
  const inputRef = useRef(null);
  const router = useRouter();

  useEffect(() => {
    getTodayResult(deckId, roster.email).then((existing) => {
      setAlreadyPlayed(existing);
      if (existing == null) inputRef.current?.focus();
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deckId, roster.email]);

  async function submit(e) {
    e.preventDefault();
    if (result === "correct") return;
    const correct = answerKey(guess) === answerKey(card.word);
    if (correct) {
      const secs = Number(((Date.now() - (startedAt ?? Date.now())) / 1000).toFixed(1));
      setElapsed(secs);
      setResult("correct");
      await recordTodayResult(deckId, roster.email, displayName(roster), secs);
    } else {
      setResult("wrong");
    }
  }

  const isDebut = isDebutToday(card);
  const finalTime = alreadyPlayed != null ? alreadyPlayed : elapsed;
  const showLeaderboard = result === "correct" || alreadyPlayed != null;

  useEffect(() => {
    if (showLeaderboard) {
      getDailyLeaderboard(deckId).then((rows) =>
        setBoard(
          rows
            .map((r) => ({
              key: r.email,
              name: r.email === roster.email ? "You" : r.name,
              display: `${r.elapsed_seconds}s`,
              isYou: r.email === roster.email,
            }))
            .sort((a, b) => parseFloat(a.display) - parseFloat(b.display))
        )
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showLeaderboard, deckId]);

  // Pressing Enter on the results pop-up does what "Back to the deck" does.
  // It waits a moment first, so the Enter that submitted the answer doesn't
  // count, and it ignores a held-down key.
  useEffect(() => {
    if (!showLeaderboard) return;
    const readyAt = Date.now() + 500;
    function onKey(e) {
      if (e.key === "Enter" && !e.repeat && Date.now() >= readyAt) router.push("/");
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [showLeaderboard, router]);

  // Still checking on mount -- avoid a flash of the puzzle for someone
  // who's already played.
  if (alreadyPlayed === undefined) {
    return (
      <main className="min-h-dvh bg-green-dark flex items-center justify-center">
        <Header />
      </main>
    );
  }

  // The result and the leaderboard appear as a pop-up. Someone who already
  // played today gets the same pop-up over an empty page (no peeking at the card).
  const resultPopup = showLeaderboard && (
    <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/50 px-6">
      <div
        role="dialog"
        aria-modal="true"
        className="bg-green-dark border border-green-light/40 rounded-xl p-6 max-w-xs w-full text-center flex flex-col items-center gap-4 max-h-[90dvh] overflow-y-auto"
      >
        <div>
          <p className="text-sm text-off-white">
            {alreadyPlayed != null && result !== "correct" ? "Already solved today in" : "Solved in"}
          </p>
          <h1 className="text-3xl font-medium text-off-white">{finalTime}s</h1>
        </div>
        {board === null ? null : board.some((r) => !r.isYou) ? (
          <Leaderboard rows={board} />
        ) : (
          <p className="text-sm text-off-white">
            You&apos;re the first to play today! Check back in later to see your place on the leaderboard.
          </p>
        )}
        <Link href="/" className={LINK_BUTTON}>Back to the deck</Link>
      </div>
    </div>
  );

  if (alreadyPlayed != null && result !== "correct") {
    return (
      <main className="min-h-dvh bg-green-dark">
        <Header />
        {resultPopup}
      </main>
    );
  }

  // Instructions come first, and the card stays hidden until the student
  // presses "Okay", so nobody gets extra reading time before the clock starts.
  if (startedAt === null) {
    return (
      <main className="min-h-dvh bg-green-dark">
        <Header />
        <InstructionsModal
          storageKey={instructionsStorageKey}
          title="Have the Fastest Time!"
          onOkay={() => setStartedAt(Date.now())}
        >
          <p>
            {card.kind === "multiplication"
              ? "Type the product."
              : "Type in the term which is defined on the card as quickly as possible."}
          </p>
        </InstructionsModal>
      </main>
    );
  }

  return (
    <main className="min-h-dvh bg-green-dark flex flex-col items-center justify-center gap-6 px-6 text-center">
      <Header />

      {isDebut && (
        <p className="text-xs font-medium text-gold-dark bg-gold-med px-3 py-1 rounded-full">
          New card debut
        </p>
      )}

      <FlashCard gold={isDebut} style={BIG_CARD_STYLE} className="px-6">
        <p className={bigTextClass(plainText(card.definition))}><CardText text={card.definition} /></p>
      </FlashCard>

      <form onSubmit={submit} className="flex flex-col items-center gap-3 w-72">
        <input
          ref={inputRef}
          autoFocus
          value={guess}
          onChange={(e) => setGuess(e.target.value)}
          placeholder="Your answer"
          className="w-full border border-blue bg-off-white rounded-lg px-3 py-2 text-center text-blue"
        />
        <button type="submit" className="px-5 py-2 rounded-lg bg-green-light text-green-dark text-sm">
          Submit
        </button>
        {result === "wrong" && (
          <p className="text-sm text-red">Not quite — try again</p>
        )}
      </form>
      {resultPopup}
    </main>
  );
}
