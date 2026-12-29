"use client";

import { useEffect, useRef, useState } from "react";
import { COLORS, KINDS, KIND_COLORS } from "@/lib/cardColors";
import CardText from "@/components/CardText";

// Color-coding a deck. Each card type has four color spaces (warm colors for
// vocabulary, cool colors for multiplication facts) plus a "No color" space.
// Drag a card into a space to give it that color. Cards with the same color
// are played together in the matching game.
//
// Tapping works too (for touch screens): tap a card, then tap a space.
//
// cards: the deck's cards. onSetColor(cardId, color|null) saves a change.
export default function ColorOrganizer({ cards, onSetColor }) {
  const [selectedId, setSelectedId] = useState(null);
  const [ghost, setGhost] = useState(null); // { card, x, y } while a card is being dragged
  const [overKey, setOverKey] = useState(null); // "vocabulary:red" etc. under the pointer
  const dragRef = useRef(null);
  const cardsRef = useRef(cards);
  const onSetColorRef = useRef(onSetColor);

  useEffect(() => {
    cardsRef.current = cards;
    onSetColorRef.current = onSetColor;
  });

  function zoneUnder(x, y, kind) {
    const el = document.elementFromPoint(x, y)?.closest("[data-drop]");
    if (!el) return null;
    const [zoneKind, color] = el.dataset.drop.split(":");
    return zoneKind === kind ? { key: el.dataset.drop, color: color === "none" ? null : color } : null;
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

  function tapZone(kind, color) {
    const card = cards.find((c) => c.id === selectedId);
    if (!card || card.kind !== kind) return;
    setSelectedId(null);
    if (card.color !== color) onSetColor(card.id, color);
  }

  const selected = cards.find((c) => c.id === selectedId);

  return (
    <div className="w-full flex flex-col gap-10">
      {KINDS.map((kind) => {
        const ofKind = cards.filter((c) => c.kind === kind.id);
        const uncolored = ofKind.filter((c) => !c.color);
        const warm = kind.id === "vocabulary";
        return (
          <section key={kind.id} className="flex flex-col gap-3">
            <div>
              <h3 className="text-lg font-medium text-off-white">{kind.label}</h3>
              <p className="text-xs text-off-white/70">
                {warm ? "Warm colors" : "Cool colors"} · {ofKind.length} card{ofKind.length === 1 ? "" : "s"}
              </p>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              {KIND_COLORS[kind.id].map((key) => (
                <Zone
                  key={key}
                  kind={kind.id}
                  color={COLORS[key]}
                  cards={ofKind.filter((c) => c.color === key)}
                  over={overKey === `${kind.id}:${key}`}
                  canDrop={!!selected && selected.kind === kind.id}
                  selectedId={selectedId}
                  draggingId={ghost?.card.id}
                  onStartDrag={startDrag}
                  onTap={() => tapZone(kind.id, key)}
                />
              ))}
            </div>

            <Zone
              kind={kind.id}
              color={null}
              cards={uncolored}
              over={overKey === `${kind.id}:none`}
              canDrop={!!selected && selected.kind === kind.id}
              selectedId={selectedId}
              draggingId={ghost?.card.id}
              onStartDrag={startDrag}
              onTap={() => tapZone(kind.id, null)}
            />
          </section>
        );
      })}

      {ghost && (
        <div
          style={{ position: "fixed", left: ghost.x, top: ghost.y, transform: "translate(-50%, -50%)" }}
          className="pointer-events-none z-[3000] px-3 py-2 rounded-lg text-sm font-medium shadow-lg bg-off-white text-blue"
        >
          <CardText text={ghost.card.word} />
        </div>
      )}
    </div>
  );
}

// One space. `color` is null for the "No color yet" space. The fill is the
// page's green so only the rounded outline shows the color.
function Zone({ kind, color, cards, over, canDrop, selectedId, draggingId, onStartDrag, onTap }) {
  const outline = color ? color.hex : "rgba(255,252,227,0.45)";
  return (
    <div
      data-drop={`${kind}:${color ? color.key : "none"}`}
      onClick={onTap}
      style={{
        border: `4px ${color ? "solid" : "dashed"} ${outline}`,
        backgroundColor: over ? (color ? `${color.hex}33` : "rgba(255,252,227,0.10)") : undefined,
      }}
      className={`rounded-2xl bg-green-dark p-3 flex flex-col gap-2 min-h-28 transition-colors
        ${canDrop ? "cursor-pointer" : ""}`}
    >
      <p className="text-xs font-medium uppercase tracking-wide" style={{ color: "#FFFCE3" }}>
        {color ? color.name : "No color yet"}
      </p>
      {cards.length === 0 && <p className="text-xs text-off-white/40">Drag cards here</p>}
      <div className={color ? "flex flex-col gap-2" : "flex flex-wrap gap-2"}>
        {cards.map((card) => (
          <div
            key={card.id}
            onPointerDown={(e) => onStartDrag(e, card)}
            onClick={(e) => e.stopPropagation()}
            title={card.definition}
            style={{
              touchAction: "none",
              userSelect: "none",
              opacity: draggingId === card.id ? 0.35 : 1,
              backgroundColor: color ? color.hex : "#FFFCE3",
              color: color ? color.ink : "#022994",
              outline: selectedId === card.id ? "3px solid #FFFCE3" : "none",
              outlineOffset: 2,
            }}
            className="px-3 py-2 rounded-lg text-sm cursor-grab truncate max-w-full"
          >
            <CardText text={card.word} />
          </div>
        ))}
      </div>
    </div>
  );
}
