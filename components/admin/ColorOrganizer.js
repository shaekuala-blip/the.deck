"use client";

import { useEffect, useRef, useState } from "react";
import { COLORS, KINDS, KIND_COLORS } from "@/lib/cardColors";
import CardText from "@/components/CardText";

const TITLES = { vocabulary: "Vocabulary", multiplication: "Multiplication Facts" };

const INFO = {
  vocabulary:
    "Every vocabulary card lives in one of four warm colors. Cards with the same color are played together in the matching game, so put terms that are easy to mix up in the same color and students practice telling them apart. Drag a card into another box to change its color.",
  multiplication:
    "Every multiplication fact lives in one of four cool colors. Cards with the same color are played together in the matching game, so you could group facts by family (all the 6s together, say) or by difficulty. Drag a card into another box to change its color.",
};

// The deck, laid out as eight color boxes: four warm boxes for vocabulary and
// four cool boxes for multiplication facts. Each box is an empty-looking
// rounded rectangle (page-green fill, colored outline) holding the cards of
// that color, drawn as small playing cards. Vocabulary cards show their word;
// multiplication cards show their factors (the definition).
//
// Drag a card into another box of the same type to change its color. Tapping
// works too (for touch screens): tap a card, then tap a box.
//
// cards: the deck's cards. onSetColor(cardId, colorKey) saves a change.
export default function ColorOrganizer({ cards, onSetColor }) {
  const [selectedId, setSelectedId] = useState(null);
  const [ghost, setGhost] = useState(null); // { card, x, y } while a card is being dragged
  const [overKey, setOverKey] = useState(null); // "vocabulary:red" etc. under the pointer
  const dragRef = useRef(null);
  const onSetColorRef = useRef(onSetColor);

  useEffect(() => {
    onSetColorRef.current = onSetColor;
  });

  function zoneUnder(x, y, kind) {
    const el = document.elementFromPoint(x, y)?.closest("[data-drop]");
    if (!el) return null;
    const [zoneKind, color] = el.dataset.drop.split(":");
    return zoneKind === kind ? { key: el.dataset.drop, color } : null;
  }

  useEffect(() => {
    function onMove(e) {
      const d = dragRef.current;
      if (!d) return;
      if (!d.active) {
        if (Math.hypot(e.clientX - d.startX, e.clientY - d.startY) < 6) return;
        d.active = true;
      }
      setGhost({ card: d.card, x: e.clientX, y: e.clientY });
      setOverKey(zoneUnder(e.clientX, e.clientY, d.card.kind)?.key ?? null);
    }
    function onUp(e) {
      const d = dragRef.current;
      if (!d) return;
      dragRef.current = null;
      if (d.active) {
        const zone = zoneUnder(e.clientX, e.clientY, d.card.kind);
        if (zone && zone.color !== d.card.color) onSetColorRef.current(d.card.id, zone.color);
      } else {
        // It was a tap, not a drag: select (or unselect) the card.
        setSelectedId((id) => (id === d.card.id ? null : d.card.id));
      }
      setGhost(null);
      setOverKey(null);
    }
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
  }, []);

  function startDrag(e, card) {
    if (e.button !== undefined && e.button !== 0) return;
    dragRef.current = { card, startX: e.clientX, startY: e.clientY, active: false };
  }

  const selected = cards.find((c) => c.id === selectedId);

  function tapZone(kind, color) {
    if (!selected || selected.kind !== kind) return;
    setSelectedId(null);
    if (selected.color !== color) onSetColor(selected.id, color);
  }

  return (
    <div className="w-full grid grid-cols-1 lg:grid-cols-2 gap-x-10 gap-y-8">
      {KINDS.map((kind) => (
        <section key={kind.id} className="flex flex-col gap-3">
          <div className="flex items-center justify-center gap-2">
            <InfoTip text={INFO[kind.id]} />
            <ColorTitle text={TITLES[kind.id]} colors={KIND_COLORS[kind.id].map((k) => COLORS[k].hex)} />
          </div>
          <div className="grid grid-cols-2 gap-4">
            {KIND_COLORS[kind.id].map((key) => (
              <Zone
                key={key}
                kind={kind.id}
                color={COLORS[key]}
                cards={cards.filter((c) => c.kind === kind.id && c.color === key)}
                over={overKey === `${kind.id}:${key}`}
                canDrop={!!selected && selected.kind === kind.id}
                selectedId={selectedId}
                draggingId={ghost?.card.id}
                onStartDrag={startDrag}
                onTap={() => tapZone(kind.id, key)}
              />
            ))}
          </div>
        </section>
      ))}

      {ghost && (
        <div
          style={{ position: "fixed", left: ghost.x, top: ghost.y, transform: "translate(-50%, -50%)" }}
          className="pointer-events-none z-[3000] px-3 py-2 rounded-lg text-sm font-medium shadow-lg bg-off-white text-blue"
        >
          <CardText text={ghost.card.kind === "multiplication" ? ghost.card.definition : ghost.card.word} />
        </div>
      )}
    </div>
  );
}

// "Vocabulary" with each letter in the next color of the group.
function ColorTitle({ text, colors }) {
  const letters = [...text];
  return (
    <h2 className="text-2xl font-medium">
      {letters.map((ch, i) => (
        <span key={i} style={{ color: colors[Math.floor((i * colors.length) / letters.length)] }}>
          {ch}
        </span>
      ))}
    </h2>
  );
}

// An "i" in a circle. Hover it (or tap it) to read what the colors are for.
function InfoTip({ text }) {
  const [open, setOpen] = useState(false);
  return (
    <span className="relative inline-flex" onMouseEnter={() => setOpen(true)} onMouseLeave={() => setOpen(false)}>
      <button
        type="button"
        aria-label="How colors work"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        className="w-6 h-6 rounded-full border border-off-white/80 text-off-white/90 text-xs italic font-serif flex items-center justify-center"
      >
        i
      </button>
      {open && (
        <span
          role="tooltip"
          className="absolute left-0 top-8 z-[60] w-72 rounded-lg bg-off-white text-blue text-xs leading-relaxed p-3 shadow-lg"
        >
          {text}
        </span>
      )}
    </span>
  );
}

// One color box. The fill is the page's green, so only the rounded outline
// shows the color, and the cards inside are filled with it.
function Zone({ kind, color, cards, over, canDrop, selectedId, draggingId, onStartDrag, onTap }) {
  return (
    <div
      data-drop={`${kind}:${color.key}`}
      onClick={onTap}
      style={{
        border: `3px solid ${color.hex}`,
        backgroundColor: over ? `${color.hex}33` : undefined,
      }}
      aria-label={`${color.name} cards`}
      className={`rounded-3xl bg-green-dark aspect-square overflow-y-auto p-3 transition-colors
        ${canDrop ? "cursor-pointer" : ""}`}
    >
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 content-start">
        {cards.map((card) => {
          const text = kind === "multiplication" ? card.definition : card.word;
          return (
            <div
              key={card.id}
              onPointerDown={(e) => onStartDrag(e, card)}
              onClick={(e) => e.stopPropagation()}
              title={kind === "multiplication" ? card.word : card.definition}
              style={{
                touchAction: "none",
                userSelect: "none",
                opacity: draggingId === card.id ? 0.35 : 1,
                backgroundColor: color.hex,
                color: color.ink,
                outline: selectedId === card.id ? "3px solid #FFFCE3" : "none",
                outlineOffset: 2,
              }}
              className="aspect-[5/7] rounded-md flex items-center justify-center text-center p-1 text-[11px] leading-tight break-words cursor-grab overflow-hidden"
            >
              <span><CardText text={text} /></span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
