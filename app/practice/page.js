"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { getDeck } from "@/lib/decks";
import { logPractice } from "@/lib/streak";
import { effectiveDeckId } from "@/lib/activeDeck";
import { displayText } from "@/lib/displayText";
import { LINK_BUTTON } from "@/lib/styles";
import { bigCardSizes, bigTextClass } from "@/lib/bigCard";
import Header from "@/components/Header";
import FlashCard from "@/components/FlashCard";
import MatchingBoard from "@/components/MatchingBoard";
import InstructionsModal, { instructionsKey, instructionsSuppressed } from "@/components/InstructionsModal";
import AuthGate from "@/components/AuthGate";
import { useAuth } from "@/components/AuthProvider";

// Expert mode has more under the card than the Daily does, so the card is a
// little smaller than the Daily Card on short screens.
const EXPERT_SIZES = bigCardSizes(46);

export default function Practice() {
  return (
    <AuthGate>
      <PracticeContent />
    </AuthGate>
  );
}

function PracticeContent() {
  // AuthGate guarantees roster is non-null by the time this renders.
  const { roster } = useAuth();
  const [deckId] = useState(() => effectiveDeckId(roster));
  const [deck, setDeck] = useState(null);
  const [loading, setLoading] = useState(true);
  const [mode, setMode] = useState(null); // null | "matching" | "expert"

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

  return (
    <main className="min-h-dvh bg-green-dark flex flex-col items-center justify-center gap-8 px-4 py-12 overflow-hidden">
      <Header />

      {mode === null && (
        <>
          <div className="text-center">
            <p className="text-sm text-off-white">{deck.name}</p>
            <h1 className="text-2xl font-medium mt-1 text-off-white">Choose a mode</h1>
          </div>
          <div className="flex gap-4">
            <button
              onClick={() => setMode("matching")}
              className="px-5 py-3 rounded-lg bg-off-white text-blue text-sm font-medium"
            >
              Matching mode
            </button>
            <button
              onClick={() => setMode("expert")}
              className="px-5 py-3 rounded-lg bg-off-white text-blue text-sm font-medium"
            >
              Expert mode
            </button>
          </div>
        </>
      )}

      {mode === "matching" && <MatchingMode deck={deck} deckId={deckId} onExit={() => setMode(null)} />}
      {mode === "expert" && <ExpertMode deck={deck} deckId={deckId} roster={roster} onExit={() => setMode(null)} />}
    </main>
  );
}

// ---------------------------------------------------------------------------
// Matching mode ("Mastery"): 4 cards at a time from the same group, scattered
// randomly (no overlap) as term tiles and definition tiles. The actual
// drag/pair/grade mechanic now lives in the shared <MatchingBoard>, used by
// both this and the live duel match -- see components/MatchingBoard.js.
// ---------------------------------------------------------------------------
function shuffle(arr) {
  return [...arr].sort(() => Math.random() - 0.5);
}

function pickRoundCards(deck, groupId) {
  const pool = deck.cards.filter((c) => c.groupId === groupId);
  return shuffle(pool).slice(0, Math.min(4, pool.length));
}

function MatchingMode({ deck, deckId, onExit }) {
  const eligibleGroups = (deck.groups || []).filter(
    (g) => deck.cards.filter((c) => c.groupId === g.id).length >= 2
  );
  const [groupId, setGroupId] = useState(null);
  const [round, setRound] = useState([]);
  const [won, setWon] = useState(false);

  function startCategory(gid) {
    setGroupId(gid);
    setRound(pickRoundCards(deck, gid));
    setWon(false);
  }

  function newRound() {
    setRound(pickRoundCards(deck, groupId));
    setWon(false);
  }

  function handleResult(allCorrect) {
    if (allCorrect) {
      logPractice(deckId);
      setWon(true);
    }
  }

  if (!groupId) {
    return (
      <div className="flex flex-col items-center gap-4 text-center">
        <p className="text-off-white text-sm">Choose a category</p>
        {eligibleGroups.length === 0 ? (
          <p className="text-off-white text-sm max-w-xs">
            No category has enough cards yet. Add a few more cards to a group in Manage decks.
          </p>
        ) : (
          <div className="flex gap-3 flex-wrap justify-center">
            {eligibleGroups.map((g) => (
              <button
                key={g.id}
                onClick={() => startCategory(g.id)}
                className="px-4 py-2 rounded-lg bg-off-white text-blue text-sm"
              >
                {g.name}
              </button>
            ))}
          </div>
        )}
        <button onClick={onExit} className={LINK_BUTTON}>Change mode</button>
      </div>
    );
  }

  return (
    <MatchingBoard
      cards={round}
      onResult={handleResult}
      disabled={won}
      instruction="Drag any two tiles together to pair them"
      controls={
        <>
          <button onClick={() => setGroupId(null)} className={`${LINK_BUTTON} text-center`}>
            Change category
          </button>
          <button onClick={onExit} className={`${LINK_BUTTON} text-center`}>Change mode</button>
        </>
      }
      statusPanel={
        won && (
          <>
            <p className="text-off-white text-sm">All matched correctly!</p>
            <button onClick={newRound} className="px-4 py-2 rounded-lg bg-off-white text-blue text-sm">
              New round
            </button>
          </>
        )
      }
    />
  );
}

// ---------------------------------------------------------------------------
// Expert mode: same interaction as the daily puzzle (type the word from the
// definition), but works through the entire deck instead of one card a day.
// Uses the same big card as the Daily Card.
// ---------------------------------------------------------------------------
function ExpertMode({ deck, deckId, roster, onExit }) {
  const [order] = useState(() => shuffle(deck.cards));
  const [index, setIndex] = useState(0);
  const [guess, setGuess] = useState("");
  const [wrong, setWrong] = useState(false);
  // The clock starts when the student presses "Okay" on the instructions (or
  // right away if they chose not to see them). null = not started yet.
  const storageKey = instructionsKey(roster.email, "expert");
  const [startedAt, setStartedAt] = useState(() => (instructionsSuppressed(storageKey) ? Date.now() : null));
  const [totalSecs, setTotalSecs] = useState(null);
  const [done, setDone] = useState(false);
  const inputRef = useRef(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, [index]);

  const card = order[index];

  function submit(e) {
    e.preventDefault();
    const correct = guess.trim().toLowerCase() === card.word.toLowerCase();
    if (!correct) {
      setWrong(true);
      return;
    }
    setWrong(false);
    setGuess("");
    if (index + 1 >= order.length) {
      logPractice(deckId);
      setTotalSecs(((Date.now() - (startedAt ?? Date.now())) / 1000).toFixed(1));
      setDone(true);
    } else {
      setIndex(index + 1);
    }
  }

  if (startedAt === null) {
    return (
      <InstructionsModal
        storageKey={storageKey}
        title="Expert mode"
        onOkay={() => setStartedAt(Date.now())}
      >
        <p>You will see a definition on a card. Type the word it describes, then press Submit.</p>
        <p>A wrong answer lets you try again. You work through every card in the deck once, in a random order.</p>
        <p>Your clock starts when you press Okay. Your total time is shown at the end, and finishing the deck counts toward your streak.</p>
      </InstructionsModal>
    );
  }

  if (done) {
    return (
      <div className="flex flex-col items-center gap-4 text-center">
        <p className="text-sm text-off-white">Deck complete</p>
        <h2 className="text-2xl font-medium text-off-white">{totalSecs}s total</h2>
        <button onClick={onExit} className={`${LINK_BUTTON} mt-2`}>Change mode</button>
      </div>
    );
  }

  const shown = displayText(card.definition);

  return (
    <div className="flex flex-col items-center gap-6">
      <p className="text-sm text-off-white">Card {index + 1} of {order.length}</p>

      <FlashCard style={EXPERT_SIZES.card} className="px-6">
        <p className={bigTextClass(shown)}>{shown}</p>
      </FlashCard>

      <form onSubmit={submit} style={EXPERT_SIZES.input} className="flex flex-col items-center gap-3 max-w-full">
        <input
          ref={inputRef}
          value={guess}
          onChange={(e) => setGuess(e.target.value)}
          placeholder="Your answer"
          className="w-full border border-blue bg-off-white rounded-lg px-3 py-3 text-lg text-center text-blue"
        />
        <button type="submit" className="px-5 py-2 rounded-lg bg-green-light text-green-dark text-sm">
          Submit
        </button>
        {wrong && <p className="text-sm text-red">Not quite — try again</p>}
      </form>

      <button onClick={onExit} className={LINK_BUTTON}>Change mode</button>
    </div>
  );
}
