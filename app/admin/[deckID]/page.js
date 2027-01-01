"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { getDeck, addCard, deleteCard, isDebutToday, setCardColor, setCardKind } from "@/lib/decks";
import { deleteDeck } from "@/lib/students";
import { COLORS, KINDS, KIND_COLORS, defaultColor } from "@/lib/cardColors";
import { LINK_BUTTON } from "@/lib/styles";
import Header from "@/components/Header";
import AuthGate from "@/components/AuthGate";
import CardText from "@/components/CardText";
import StudentsPanel from "@/components/admin/StudentsPanel";
import BulkCards from "@/components/admin/BulkCards";
import ColorOrganizer from "@/components/admin/ColorOrganizer";

const BIG_BUTTON = "px-6 py-3 rounded-lg bg-off-white text-green-dark text-lg";

export default function DeckAdmin() {
  return (
    <AuthGate adminOnly>
      <DeckAdminContent />
    </AuthGate>
  );
}

function DeckAdminContent() {
  // NOTE: this key must match the folder name exactly -- a folder named
  // [deckID] gives you params.deckID, not params.deckId. Keep this in sync
  // if the folder is ever renamed.
  const { deckID } = useParams();
  const [deck, setDeck] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [studentsOpen, setStudentsOpen] = useState(false);
  const [cardsOpen, setCardsOpen] = useState(false);

  function refresh() {
    getDeck(deckID).then(setDeck);
  }

  useEffect(() => {
    getDeck(deckID).then((d) => {
      setDeck(d);
      setLoading(false);
    });
  }, [deckID]);

  async function attempt(action) {
    setError(null);
    try {
      await action();
    } catch (e) {
      setError(e.message);
    }
    refresh();
  }

  // The card changes color on screen right away; the save happens behind it.
  function handleSetColor(cardId, color) {
    setDeck((d) => ({ ...d, cards: d.cards.map((c) => (c.id === cardId ? { ...c, color } : c)) }));
    attempt(() => setCardColor(deckID, cardId, color));
  }

  function handleDelete(card) {
    if (!window.confirm(`Delete the card "${card.word}"?`)) return;
    attempt(() => deleteCard(deckID, card.id));
  }

  function handleSetKind(cardId, newKind) {
    attempt(() => setCardKind(deckID, cardId, newKind));
  }

  if (loading) {
    return (
      <main className="min-h-dvh bg-green-dark flex items-center justify-center">
        <Header />
      </main>
    );
  }

  if (!deck) {
    return (
      <main className="min-h-dvh bg-green-dark flex flex-col items-center justify-center gap-4">
        <Header />
        <p className="text-sm text-off-white">Deck not found.</p>
        <Link href="/admin" className={LINK_BUTTON}>Back to all decks</Link>
      </main>
    );
  }

  return (
    <main className="min-h-dvh bg-green-dark flex flex-col items-center gap-8 px-6 pt-24 pb-16">
      <Header />

      {error && <p className="text-sm text-pink max-w-md text-center">Something went wrong: {error}</p>}

      <div className="w-full max-w-[1700px]">
        <ColorOrganizer cards={deck.cards} onSetColor={handleSetColor} />
      </div>

      <div className="w-full max-w-[1700px] grid grid-cols-1 lg:grid-cols-2 gap-x-10 gap-y-6 items-start">
        <div className="flex flex-col gap-4 items-start">
          <button onClick={() => setStudentsOpen((o) => !o)} aria-expanded={studentsOpen} className={BIG_BUTTON}>
            Manage Students
          </button>
          {studentsOpen && (
            <div className="w-full max-w-md">
              <StudentsPanel deckId={deckID} />
            </div>
          )}
        </div>

        <div className="flex flex-col gap-4 items-start">
          <button onClick={() => setCardsOpen((o) => !o)} aria-expanded={cardsOpen} className={BIG_BUTTON}>
            Add Cards
          </button>
          {cardsOpen && (
            <div className="w-full max-w-md flex flex-col gap-8">
              <NewCardForm deckId={deckID} attempt={attempt} />
              <BulkCards deckId={deckID} onAdded={refresh} />
              <div className="flex flex-col gap-3">
                <h2 className="text-xl font-medium text-off-white">All cards ({deck.cards.length})</h2>
                {deck.cards.length === 0 && <p className="text-sm text-off-white/70">No cards yet.</p>}
                {deck.cards.map((card) => (
                  <CardRow key={card.id} card={card} onDelete={handleDelete} onSetKind={handleSetKind} />
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      <DeleteDeck deck={deck} />
    </main>
  );
}

// Adding one card. The type comes first -- it decides which colors are on
// offer. The card starts with the first color of its type (red for
// vocabulary, blue for multiplication facts); change it here or drag the card
// to another box later.
function NewCardForm({ deckId, attempt }) {
  const [kind, setKind] = useState("");
  const [color, setColor] = useState("");
  const [word, setWord] = useState("");
  const [definition, setDefinition] = useState("");
  const [debutDate, setDebutDate] = useState("");

  function chooseKind(value) {
    setKind(value);
    setColor(value ? defaultColor(value) : "");
  }

  function handleAdd(e) {
    e.preventDefault();
    if (!kind || !word.trim() || !definition.trim()) return;
    attempt(async () => {
      await addCard(deckId, {
        word: word.trim(),
        definition: definition.trim(),
        kind,
        color,
        debutDate: debutDate || null,
      });
      setWord("");
      setDefinition("");
      setDebutDate("");
    });
  }

  return (
    <form onSubmit={handleAdd} className="flex flex-col gap-3 bg-off-white rounded-xl p-5">
      <p className="text-sm font-medium text-blue">Add a new card</p>

      <div className="flex flex-col gap-1">
        <label className="text-xs text-blue/70">First, choose the type of card</label>
        <select
          value={kind}
          onChange={(e) => chooseKind(e.target.value)}
          className="border border-blue rounded-lg px-3 py-2 text-sm text-blue bg-off-white"
        >
          <option value="" disabled>Choose a type…</option>
          {KINDS.map((k) => (
            <option key={k.id} value={k.id}>{k.label}</option>
          ))}
        </select>
      </div>

      {kind && (
        <>
          <div className="flex flex-col gap-1">
            <label className="text-xs text-blue/70">Color (you can change it later by dragging the card)</label>
            <div className="flex items-center gap-2">
              <span
                className="inline-block w-5 h-5 rounded-full shrink-0 border border-blue/30"
                style={{ backgroundColor: COLORS[color]?.hex }}
              />
              <select
                value={color}
                onChange={(e) => setColor(e.target.value)}
                className="flex-1 border border-blue rounded-lg px-3 py-2 text-sm text-blue bg-off-white"
              >
                {KIND_COLORS[kind].map((key) => (
                  <option key={key} value={key}>{COLORS[key].name}</option>
                ))}
              </select>
            </div>
          </div>

          <input
            value={word}
            onChange={(e) => setWord(e.target.value)}
            placeholder={kind === "multiplication" ? "Product, like 42" : "Vocabulary word"}
            className="border border-blue rounded-lg px-3 py-2 text-sm text-blue bg-off-white"
          />
          <textarea
            value={definition}
            onChange={(e) => setDefinition(e.target.value)}
            placeholder={kind === "multiplication" ? "Factors, like 6 * 7" : "Definition"}
            rows={2}
            className="border border-blue rounded-lg px-3 py-2 text-sm text-blue bg-off-white"
          />
          <p className="text-xs text-blue/70">
            Subscripts: type <code>y_1</code> for y with a small 1 below the line (<code>x_{"{10}"}</code> for longer
            ones). Math: put LaTeX between dollar signs, like <code>{"$\\frac{1}{2}x^2$"}</code>.
          </p>

          {(word.trim() || definition.trim()) && (
            <div className="rounded-lg border border-blue/20 p-3 text-sm text-blue">
              <p className="text-xs text-blue/60 mb-1">Preview</p>
              <p className="font-medium"><CardText text={word} /></p>
              <p><CardText text={definition} /></p>
            </div>
          )}

          <div className="flex flex-col gap-1">
            <label className="text-xs text-blue/70">
              Debut date (optional) — the day this card gets the gold treatment
            </label>
            <input
              type="date"
              value={debutDate}
              onChange={(e) => setDebutDate(e.target.value)}
              className="border border-blue rounded-lg px-3 py-2 text-sm text-blue bg-off-white"
            />
          </div>
        </>
      )}

      <button
        type="submit"
        disabled={!kind}
        className="px-4 py-2 rounded-lg bg-green-light text-green-dark text-sm disabled:opacity-50"
      >
        Add card
      </button>
    </form>
  );
}

function CardRow({ card, onDelete, onSetKind }) {
  const debut = isDebutToday(card);
  return (
    <div
      className={`flex items-center justify-between rounded-lg px-4 py-3 gap-3 ${debut ? "bg-gold-med" : "bg-off-white"}`}
      style={{ boxShadow: `0 4px 0 0 ${debut ? "var(--color-gold-dark)" : COLORS[card.color].hex}` }}
    >
      <div className="min-w-0">
        <p className={`text-sm font-medium truncate ${debut ? "text-gold-dark" : "text-blue"}`}>
          <CardText text={card.word} />
        </p>
        <p className={`text-xs truncate ${debut ? "text-gold-dark/80" : "text-blue/70"}`}>
          <CardText text={card.definition} />
        </p>
        {card.debutDate && (
          <p className="text-xs text-gold-dark mt-1">Debuts {card.debutDate}</p>
        )}
      </div>
      <div className="flex items-center gap-2 shrink-0">
        <select
          value={card.kind}
          onChange={(e) => onSetKind(card.id, e.target.value)}
          aria-label={`Type of ${card.word}`}
          className="text-xs border border-blue rounded-md px-2 py-1 bg-off-white text-blue"
        >
          {KINDS.map((k) => (
            <option key={k.id} value={k.id}>{k.label}</option>
          ))}
        </select>
        <button
          onClick={() => onDelete(card)}
          aria-label={`Delete ${card.word}`}
          className="text-xs text-red"
        >
          Delete
        </button>
      </div>
    </div>
  );
}

// Deleting a deck removes its cards, streaks and leaderboards for good, so
// the deck's name has to be typed to confirm.
function DeleteDeck({ deck }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  async function confirmDelete() {
    setBusy(true);
    setError(null);
    try {
      await deleteDeck(deck.id);
      router.replace("/admin");
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  }

  if (!open) {
    return (
      <button onClick={() => setOpen(true)} className="text-xs text-pink underline">
        Delete this deck
      </button>
    );
  }

  const matches = typed.trim() === deck.name;
  return (
    <div className="w-full max-w-md rounded-xl border-2 border-red p-5 flex flex-col gap-3 bg-green-dark">
      <p className="text-sm text-off-white font-medium">Delete &quot;{deck.name}&quot;?</p>
      <p className="text-xs text-off-white/80">
        This permanently deletes the deck&apos;s {deck.cards.length} card{deck.cards.length === 1 ? "" : "s"}, its
        streaks, and its leaderboards. It can&apos;t be undone. You can only delete a deck that has no students on it
        — remove them or move them first.
      </p>
      <label className="text-xs text-off-white/80">Type the deck name to confirm</label>
      <input
        value={typed}
        onChange={(e) => setTyped(e.target.value)}
        placeholder={deck.name}
        className="border border-blue rounded-lg px-3 py-2 text-sm text-blue bg-off-white"
      />
      {error && <p className="text-xs text-pink">{error}</p>}
      <div className="flex gap-2">
        <button
          onClick={confirmDelete}
          disabled={!matches || busy}
          className="px-4 py-2 rounded-lg bg-red text-off-white text-sm disabled:opacity-40"
        >
          Delete deck
        </button>
        <button
          onClick={() => {
            setOpen(false);
            setTyped("");
            setError(null);
          }}
          className="px-4 py-2 rounded-lg border border-off-white text-off-white text-sm"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}
