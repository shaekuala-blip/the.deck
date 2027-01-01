"use client";

import { useState } from "react";
import { parseTable, dropHeaderRow, parseDate, parseKind, parseColor } from "@/lib/parseTable";
import { addCards } from "@/lib/decks";
import { COLORS, KINDS, KIND_COLORS, defaultColor, kindLabel } from "@/lib/cardColors";
import CardText from "@/components/CardText";

// Add many cards at once from a spreadsheet. Columns, left to right:
//   Word | Definition | Type (optional) | Debut date (optional) | Color (optional)
// A card with no color gets the first color of its type (red / blue).
function parseCards(text, defaultKind) {
  const rows = dropHeaderRow(parseTable(text));
  const cards = [];
  const errors = [];
  rows.forEach((r, i) => {
    const line = i + 1;
    const [word = "", definition = "", typeText = "", dateText = "", colorText = ""] = r;
    if (!word || !definition) {
      errors.push(`Row ${line}: needs both a word and a definition.`);
      return;
    }
    const kind = parseKind(typeText);
    if (kind === undefined) {
      errors.push(`Row ${line}: type "${typeText}" isn't recognized. Use vocabulary or multiplication, or leave it blank.`);
      return;
    }
    const debutDate = parseDate(dateText);
    if (dateText && !debutDate) {
      errors.push(`Row ${line}: debut date "${dateText}" isn't a date. Use 2026-01-15 or 1/15/2026.`);
      return;
    }
    const cardKind = kind ?? defaultKind;
    const color = parseColor(colorText, KIND_COLORS[cardKind]);
    if (color === undefined) {
      const options = KIND_COLORS[cardKind].map((k) => COLORS[k].name).join(", ");
      errors.push(`Row ${line}: color "${colorText}" isn't one of the ${kindLabel(cardKind).toLowerCase()} colors (${options}).`);
      return;
    }
    cards.push({ word, definition, kind: cardKind, debutDate, color: color ?? defaultColor(cardKind) });
  });
  return { cards, errors };
}

export default function BulkCards({ deckId, onAdded }) {
  const [text, setText] = useState("");
  const [defaultKind, setDefaultKind] = useState("vocabulary");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(null); // { ok, text }

  const { cards, errors } = parseCards(text, defaultKind);

  async function readFile(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setText(await file.text());
    e.target.value = "";
  }

  async function submit() {
    setBusy(true);
    setMessage(null);
    try {
      await addCards(deckId, cards);
      setMessage({ ok: true, text: `Added ${cards.length} card${cards.length === 1 ? "" : "s"}.` });
      setText("");
      onAdded();
    } catch (err) {
      setMessage({ ok: false, text: `Couldn't add the cards: ${err.message}` });
    }
    setBusy(false);
  }

  return (
    <div className="w-full bg-off-white rounded-xl p-5 flex flex-col gap-3">
      <p className="text-sm font-medium text-blue">Add many cards from a spreadsheet</p>
      <ol className="text-xs text-blue/80 list-decimal pl-4 flex flex-col gap-1">
        <li>
          Put your cards in columns: <strong>Word</strong>, <strong>Definition</strong>, then (optional){" "}
          <strong>Type</strong>, <strong>Debut date</strong> and <strong>Color</strong>. A card with no color starts
          red (vocabulary) or blue (multiplication facts); you can drag it to another color afterward.
        </li>
        <li>Select the cells, copy them, and paste them below. (Or choose a saved .csv file.)</li>
        <li>
          For multiplication facts, the word is the product and the definition is the problem, like{" "}
          <code>42</code> and <code>6 * 7</code>.
        </li>
        <li>
          Subscripts: type <code>x_1</code> to show x with a small 1 below the line (use <code>x_{"{10}"}</code> for
          longer ones). Math: put LaTeX between dollar signs, like <code>{"$\\frac{1}{2}x^2$"}</code>.
        </li>
      </ol>

      <div className="flex items-center gap-2 text-xs text-blue">
        <label htmlFor="bulk-kind">Cards with no Type are:</label>
        <select
          id="bulk-kind"
          value={defaultKind}
          onChange={(e) => setDefaultKind(e.target.value)}
          className="border border-blue rounded-md px-2 py-1 bg-off-white"
        >
          {KINDS.map((k) => (
            <option key={k.id} value={k.id}>{k.label}</option>
          ))}
        </select>
      </div>

      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={6}
        placeholder="Paste your spreadsheet cells here"
        className="border border-blue rounded-lg px-3 py-2 text-sm text-blue bg-off-white font-mono"
      />
      <input type="file" accept=".csv,.tsv,.txt,text/csv,text/plain" onChange={readFile} className="text-xs text-blue" />

      {errors.length > 0 && (
        <ul className="text-xs text-red flex flex-col gap-1">
          {errors.slice(0, 6).map((er) => <li key={er}>{er}</li>)}
          {errors.length > 6 && <li>…and {errors.length - 6} more.</li>}
        </ul>
      )}

      {cards.length > 0 && (
        <div className="text-xs text-blue">
          <p className="mb-1">
            {cards.length} card{cards.length === 1 ? "" : "s"} ready. Preview of the first {Math.min(cards.length, 5)}:
          </p>
          <ul className="flex flex-col gap-1">
            {cards.slice(0, 5).map((c, i) => (
              <li key={i} className="flex gap-2 border-b border-blue/15 pb-1">
                <span className="font-medium shrink-0"><CardText text={c.word} /></span>
                <span className="truncate"><CardText text={c.definition} /></span>
                <span className="ml-auto shrink-0 text-blue/60 flex items-center gap-1">
                  <span className="inline-block w-3 h-3 rounded-full" style={{ backgroundColor: COLORS[c.color].hex }} />
                  {kindLabel(c.kind)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <button
        onClick={submit}
        disabled={busy || cards.length === 0 || errors.length > 0}
        className="px-4 py-2 rounded-lg bg-green-light text-green-dark text-sm disabled:opacity-50"
      >
        {cards.length > 0 ? `Add ${cards.length} card${cards.length === 1 ? "" : "s"}` : "Add cards"}
      </button>
      {errors.length > 0 && <p className="text-xs text-blue/70">Fix the rows above and nothing is added until they are fixed.</p>}
      {message && <p className={`text-xs ${message.ok ? "text-green-dark" : "text-red"}`}>{message.text}</p>}
    </div>
  );
}
