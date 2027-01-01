"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { getDeck, pickRoundCards, playableKinds } from "@/lib/decks";
import { logPractice } from "@/lib/streak";
import { effectiveDeckId } from "@/lib/activeDeck";
import { answerKey, plainText } from "@/lib/displayText";
import { LINK_BUTTON } from "@/lib/styles";
import { BIG_CARD_STYLE, bigTextClass } from "@/lib/bigCard";
import Header from "@/components/Header";
import FlashCard from "@/components/FlashCard";
import CardText from "@/components/CardText";
import MatchingBoard from "@/components/MatchingBoard";
import InstructionsModal, { instructionsKey, instructionsSuppressed } from "@/components/InstructionsModal";
import AuthGate from "@/components/AuthGate";
import { useAuth } from "@/components/AuthProvider";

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
          <h1 className="text-2xl font-medium text-off-white">Choose a mode</h1>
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

      {mode === "matching" && <MatchingMode deck={deck} deckId={deckId} roster={roster} onExit={() => setMode(null)} />}
      {mode === "expert" && <ExpertMode deck={deck} deckId={deckId} roster={roster} onExit={() => setMode(null)} />}
    </main>
  );
}

// ---------------------------------------------------------------------------
// Matching mode ("Mastery"): 4 cards at a time of the same type (vocabulary or
// multiplication facts, and the same color if the teacher color-coded the deck), scattered
// randomly (no overlap) as term tiles and definition tiles. The actual
// drag/pair/grade mechanic now lives in the shared <MatchingBoard>, used by
// both this and the live duel match -- see components/MatchingBoard.js.
// ---------------------------------------------------------------------------
function shuffle(arr) {
  return [...arr].sort(() => Math.random() - 0.5);
}

function MatchingMode({ deck, deckId, roster, onExit }) {
  const kinds = playableKinds(deck);
  const [kindId, setKindId] = useState(null);
  const [round, setRound] = useState([]);
  const [won, setWon] = useState(false);
  // Directions are shown first, unless the student chose "Don't show me again".
  const storageKey = instructionsKey(roster.email, "matching");
  const [seenInstructions, setSeenInstructions] = useState(() => instructionsSuppressed(storageKey));

  function startCategory(kind) {
    setKindId(kind);
    setRound(pickRoundCards(deck, kind));
    setWon(false);
  }

  function newRound() {
    setRound(pickRoundCards(deck, kindId));
    setWon(false);
  }

  function handleResult(allCorrect) {
    if (allCorrect) {
      logPractice(deckId);
      setWon(true);
    }
  }

  if (!seenInstructions) {
    return (
      <InstructionsModal
        storageKey={storageKey}
        title="Matching mode"
        onOkay={() => setSeenInstructions(true)}
      >
        <p>Drag two tiles together to make a pair: each term with its definition.</p>
        <p>When every tile is paired, press Submit to check your answers. Tap a pair to pull it apart.</p>
        <p>On a phone, the board is turned sideways. Lock your screen&apos;s rotation, then turn your phone to play.</p>
      </InstructionsModal>
    );
  }

  // The category is chosen in a pop-up, like choosing a category for a duel.
  if (!kindId) {
    return (
      <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/50 px-6">
        <div role="dialog" aria-modal="true" className="bg-off-white rounded-xl p-6 max-w-xs w-full text-center">
          <p className="text-blue font-medium mb-3">Choose a category:</p>
          {kinds.length === 0 ? (
            <p className="text-blue text-sm mb-4">
              There aren&apos;t enough cards yet. Ask your teacher to add a few more.
            </p>
          ) : (
            <div className="flex gap-2 flex-wrap justify-center mb-4">
              {kinds.map((k) => (
                <button
                  key={k.id}
                  onClick={() => startCategory(k.id)}
                  className="px-3 py-2 rounded-lg text-sm border border-blue bg-white text-blue"
                >
                  {k.label}
                </button>
              ))}
            </div>
          )}
          <button onClick={onExit} className="w-full px-4 py-2 rounded-lg text-sm border border-blue text-blue">
            Change mode
          </button>
        </div>
      </div>
    );
  }

  return (
    <MatchingBoard
      cards={round}
      onResult={handleResult}
      disabled={won}
      instruction="Drag any two tiles together to pair them"
      controls={[
        { label: "Change category", onClick: () => setKindId(null) },
        { label: "Change mode", onClick: onExit },
      ]}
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
    const correct = answerKey(guess) === answerKey(card.word);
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
        <p>Type in the term which is defined on the card.</p>
        <p>For a multiplication fact, type the product.</p>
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

  const shown = plainText(card.definition);

  // The card and the answer box are exactly the Daily Card's. "Change mode"
  // and the card count sit off to the right, out of the way.
  return (
    <>
      <div className="fixed top-6 right-6 z-[850] flex flex-col items-end gap-2">
        <button onClick={onExit} className={LINK_BUTTON}>Change mode</button>
        <p className="text-sm text-off-white">Card {index + 1} of {order.length}</p>
      </div>

      <div className="flex flex-col items-center gap-6 text-center">
        <FlashCard style={BIG_CARD_STYLE} className="px-6">
          <p className={bigTextClass(shown)}><CardText text={card.definition} /></p>
        </FlashCard>

        <form onSubmit={submit} className="flex flex-col items-center gap-3 w-72">
          <input
            ref={inputRef}
            value={guess}
            onChange={(e) => setGuess(e.target.value)}
            placeholder="Your answer"
            className="w-full border border-blue bg-off-white rounded-lg px-3 py-2 text-center text-blue"
          />
          <button type="submit" className="px-5 py-2 rounded-lg bg-green-light text-green-dark text-sm">
            Submit
          </button>
          {wrong && <p className="text-sm text-red">Not quite — try again</p>}
        </form>
      </div>
    </>
  );
}
