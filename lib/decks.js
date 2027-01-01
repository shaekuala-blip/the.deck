// Deck storage, backed by Supabase -- every logged-in person reads the same
// data, and only admins can write, enforced by the RLS policies in
// supabase/decks_seed.sql (not just by hiding buttons in the UI).
//
// Every function here is now async, since it's a real network request
// instead of an instant localStorage read. Callers need to await these and
// handle a loading state -- see any page that imports from this file for
// the pattern (useState + useEffect).

import { createClient } from "@/lib/supabase/client";
import { centralDateString } from "@/lib/centralTime";
import { KINDS, KIND_COLORS, defaultColor } from "@/lib/cardColors";

// Debut dates are compared against today's date in Central time.
function todayStr() {
  return centralDateString();
}

const CARD_COLUMNS = "id, word, definition, debut_date, kind, color";

// Normalizes Supabase's snake_case columns (debut_date) into the camelCase
// shape the rest of the app expects (debutDate).
//
// Every card is one of two kinds -- "vocabulary" or "multiplication" -- and
// may have a color the teacher gave it (see lib/cardColors.js).
function cardColor(c) {
  const kind = c.kind === "multiplication" ? "multiplication" : "vocabulary";
  return KIND_COLORS[kind].includes(c.color) ? c.color : defaultColor(kind);
}

function normalizeDeck(row) {
  return {
    id: row.id,
    name: row.name,
    cards: (row.cards || []).map((c) => ({
      id: c.id,
      word: c.word,
      definition: c.definition,
      debutDate: c.debut_date,
      kind: c.kind === "multiplication" ? "multiplication" : "vocabulary",
      // Every card has a color. Older cards that never got one count as the
      // first color of their type.
      color: cardColor(c),
    })),
  };
}

export async function getDecks() {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("decks")
    .select(`id, name, cards(${CARD_COLUMNS})`)
    .order("name");
  if (error) throw error;
  return (data || []).map(normalizeDeck);
}

export async function getDeck(deckId) {
  if (!deckId) return null;
  const supabase = createClient();
  const { data, error } = await supabase
    .from("decks")
    .select(`id, name, cards(${CARD_COLUMNS})`)
    .eq("id", deckId)
    .maybeSingle();
  if (error) throw error;
  return data ? normalizeDeck(data) : null;
}

// Just a deck's name (the subject shown under the burger menu). Remembered,
// so moving between pages doesn't ask the database again.
const deckNames = new Map();

export async function getDeckName(deckId) {
  if (!deckId) return null;
  if (deckNames.has(deckId)) return deckNames.get(deckId);
  const supabase = createClient();
  const { data } = await supabase.from("decks").select("name").eq("id", deckId).maybeSingle();
  if (data?.name) deckNames.set(deckId, data.name);
  return data?.name ?? null;
}

export async function addDeck(name) {
  const supabase = createClient();
  const id = name.toLowerCase().trim().replace(/\s+/g, "-") + "-" + Date.now().toString(36);
  const { error } = await supabase.from("decks").insert({ id, name });
  if (error) throw error;
  return { id, name, cards: [] };
}

function newCardId() {
  return "c-" + crypto.randomUUID();
}

export async function addCard(deckId, { word, definition, debutDate, kind, color }) {
  const supabase = createClient();
  const cardKind = kind === "multiplication" ? "multiplication" : "vocabulary";
  const { error } = await supabase.from("cards").insert({
    id: newCardId(),
    deck_id: deckId,
    word,
    definition,
    kind: cardKind,
    color: KIND_COLORS[cardKind].includes(color) ? color : defaultColor(cardKind),
    debut_date: debutDate || null,
  });
  if (error) throw error;
}

// cards: [{ word, definition, kind, debutDate }]. All added in one request,
// so either every card is added or none is.
export async function addCards(deckId, cards) {
  if (cards.length === 0) return;
  const supabase = createClient();
  const { error } = await supabase.from("cards").insert(
    cards.map((c) => {
      const cardKind = c.kind === "multiplication" ? "multiplication" : "vocabulary";
      return {
        id: newCardId(),
        deck_id: deckId,
        word: c.word,
        definition: c.definition,
        kind: cardKind,
        color: KIND_COLORS[cardKind].includes(c.color) ? c.color : defaultColor(cardKind),
        debut_date: c.debutDate || null,
      };
    })
  );
  if (error) throw error;
}

export async function setCardColor(deckId, cardId, color) {
  const supabase = createClient();
  const { error } = await supabase
    .from("cards")
    .update({ color: color || null })
    .eq("id", cardId)
    .eq("deck_id", deckId);
  if (error) throw error;
}

// Changing a card's type gives it the first color of its new type: the
// colors belong to a type (warm for vocabulary, cool for multiplication facts).
export async function setCardKind(deckId, cardId, kind) {
  const supabase = createClient();
  const cardKind = kind === "multiplication" ? "multiplication" : "vocabulary";
  const { error } = await supabase
    .from("cards")
    .update({ kind: cardKind, color: defaultColor(cardKind) })
    .eq("id", cardId)
    .eq("deck_id", deckId);
  if (error) throw error;
}

export async function deleteCard(deckId, cardId) {
  const supabase = createClient();
  const { error } = await supabase.from("cards").delete().eq("id", cardId).eq("deck_id", deckId);
  if (error) throw error;
}

export function isDebutToday(card) {
  return !!card.debutDate && card.debutDate === todayStr();
}

function shuffle(arr) {
  return [...arr].sort(() => Math.random() - 0.5);
}

// Which cards of one kind can be played, and in what pool.
export function cardsOfKind(deck, kind) {
  return deck.cards.filter((c) => c.kind === kind);
}

// The kinds that have enough cards (at least 2) to make a round.
export function playableKinds(deck) {
  return KINDS.filter((k) => cardsOfKind(deck, k.id).length >= 2);
}

// Picks up to `size` cards of one kind for a matching round. Cards the
// teacher gave the same color are kept together: the round comes from one
// color (cards with no color count as one more group). A color with fewer
// than `size` cards is only used if no color has enough.
export function pickRoundCards(deck, kind, size = 4) {
  const pool = cardsOfKind(deck, kind);
  const buckets = new Map();
  pool.forEach((c) => {
    const key = c.color;
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push(c);
  });
  const all = [...buckets.values()];
  let candidates = all.filter((b) => b.length >= size);
  if (candidates.length === 0) candidates = all.filter((b) => b.length >= 2);

  let chosen = pool;
  if (candidates.length > 0) {
    // Bigger groups are picked more often, so every card is equally likely.
    const total = candidates.reduce((n, b) => n + b.length, 0);
    let roll = Math.random() * total;
    chosen = candidates.find((b) => (roll -= b.length) < 0) || candidates[0];
  }
  return shuffle(chosen).slice(0, Math.min(size, chosen.length));
}

// Used by Duel's challenge flow: the challenger picks the type.
export function pickRoundCardIds(deck, kind) {
  return pickRoundCards(deck, kind).map((c) => c.id);
}
