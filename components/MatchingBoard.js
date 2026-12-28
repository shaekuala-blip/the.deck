"use client";

import { useEffect, useRef, useState } from "react";
import FlashCard from "@/components/FlashCard";
import { fitTextSizeClass } from "@/lib/textFit";
import { displayText } from "@/lib/displayText";

// ---------------------------------------------------------------------------
// Layouts. The board looks different depending on the device:
//
//   "wide"   Laptop/desktop. Controls in a column on the left, the board in
//            the middle, instructions and Submit in a column on the right.
//            The side columns have fixed slots, so nothing jumps when the
//            Submit button or the "all matched" message appears.
//   "stack"  A smaller window or a tablet. Same board, with everything
//            stacked above and below it.
//   "narrow" A very narrow browser window. Everything shrinks to fit.
//   "phone"  A phone. Played sideways (landscape) with the board filling
//            almost the whole screen. Held upright, a "rotate your phone"
//            message is shown instead. Cards are turned sideways (7:5) too.
//            Submit sits in the top-right corner, in line with the burger
//            menu and logo; the other buttons sit in the bottom-left corner.
// ---------------------------------------------------------------------------

const SIDE_COLUMNS_MIN_WIDTH = 1120; // 720 board + two side columns + gaps
const PHONE_HEADER_SPACE = 68; // room for the burger menu and the logo (Submit goes at the right end)
const PHONE_BOTTOM_STRIP = 40; // room for the buttons along the bottom edge
const PHONE_EDGE = 8;
const PHONE_GAP = 8;

function readEnvironment() {
  if (typeof window === "undefined") return { w: 1280, h: 800, touch: false };
  return {
    w: window.innerWidth,
    h: window.innerHeight,
    touch: !!window.matchMedia?.("(pointer: coarse)").matches,
  };
}

function computeLayout() {
  const { w, h, touch } = readEnvironment();

  if (touch && Math.min(w, h) < 600) {
    // Always laid out as if the phone were sideways, even while it is held
    // upright (the board is hidden then), so rotating just works.
    const longSide = Math.max(w, h);
    const shortSide = Math.min(w, h);
    const containerW = longSide - PHONE_EDGE * 2;
    const containerH = shortSide - PHONE_HEADER_SPACE - PHONE_BOTTOM_STRIP;
    let tileW = Math.floor((containerW - PHONE_GAP * 5) / 4);
    let tileH = Math.round((tileW * 5) / 7); // sideways card: 7 wide, 5 tall
    const maxTileH = Math.floor((containerH - PHONE_GAP * 3) / 2);
    if (tileH > maxTileH) {
      tileH = maxTileH;
      tileW = Math.round((tileH * 7) / 5);
    }
    return {
      mode: "phone",
      portrait: h > w,
      containerW,
      containerH,
      tileW,
      tileH,
      pairSize: Math.round(Math.min(tileW, tileH) * 0.85),
    };
  }

  if (w >= SIDE_COLUMNS_MIN_WIDTH) {
    return { mode: "wide", portrait: false, containerW: 720, containerH: 560, tileW: 128, tileH: 179, pairSize: 96 };
  }

  if (w >= 640) {
    return {
      mode: "stack",
      portrait: false,
      containerW: Math.min(720, w - 32),
      containerH: 560,
      tileW: 128,
      tileH: 179,
      pairSize: 96,
    };
  }

  const containerW = Math.min(w - 32, 600);
  const tileW = Math.max(56, Math.min(96, Math.round(containerW / 4.4)));
  const tileH = Math.round(tileW * (179 / 128)); // keep the card aspect ratio
  const containerH = Math.max(260, Math.min(h - 230, 520)); // 230 ~= header + instructions + buttons
  return { mode: "narrow", portrait: false, containerW, containerH, tileW, tileH, pairSize: Math.round(tileW * 0.75) };
}

function shuffle(arr) {
  return [...arr].sort(() => Math.random() - 0.5);
}

// Scatters tiles at random without ever overlapping: the board is cut into a
// grid of cells, each tile gets its own cell, and then sits at a random spot
// inside it.
function randomPositions(count, tileW, tileH, containerW, containerH) {
  let best = null;
  for (let cols = 1; cols <= count; cols++) {
    const rows = Math.ceil(count / cols);
    const cellW = containerW / cols;
    const cellH = containerH / rows;
    if (cellW < tileW || cellH < tileH) continue;
    const score = Math.min(cellW / tileW, cellH / tileH);
    if (!best || score > best.score) best = { cols, rows, cellW, cellH, score };
  }
  if (!best) {
    // Not enough room (tiny screen): squeeze them into the closest grid.
    const cols = Math.ceil(Math.sqrt(count));
    const rows = Math.ceil(count / cols);
    best = { cols, rows, cellW: containerW / cols, cellH: containerH / rows };
  }
  const cells = shuffle(Array.from({ length: best.cols * best.rows }, (_, i) => i)).slice(0, count);
  return cells.map((cell) => {
    const col = cell % best.cols;
    const row = Math.floor(cell / best.cols);
    const slackX = Math.max(0, best.cellW - tileW);
    const slackY = Math.max(0, best.cellH - tileH);
    const x = col * best.cellW + Math.random() * slackX;
    const y = row * best.cellH + Math.random() * slackY;
    return {
      x: Math.min(Math.max(0, x), Math.max(0, containerW - tileW)),
      y: Math.min(Math.max(0, y), Math.max(0, containerH - tileH)),
    };
  });
}

function buildRound(cards, layout) {
  const tiles = cards.flatMap((c) => [
    { id: `${c.id}-term`, cardId: c.id, kind: "term", label: displayText(c.word) },
    { id: `${c.id}-def`, cardId: c.id, kind: "def", label: displayText(c.definition) },
  ]);
  const positions = randomPositions(tiles.length, layout.tileW, layout.tileH, layout.containerW, layout.containerH);
  const posMap = {};
  tiles.forEach((t, i) => (posMap[t.id] = positions[i]));
  return { tiles, positions: posMap };
}

// Tiles are bigger on a phone held sideways, so the text can go up a size.
const BIGGER_TEXT = {
  "text-lg": "text-xl",
  "text-base": "text-lg",
  "text-sm": "text-base",
  "text-xs": "text-sm",
  "text-[10px]": "text-xs",
};

function RotatePrompt() {
  return (
    <div className="fixed inset-0 z-[700] bg-green-dark flex flex-col items-center justify-center gap-4 px-8 text-center">
      <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="#8AFF87" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="7" y="3" width="10" height="18" rx="2" />
        <path d="M2 12a5 5 0 0 1 3-4.5M2 7.5V12h4.5" />
        <path d="M22 12a5 5 0 0 1-3 4.5M22 16.5V12h-4.5" />
      </svg>
      <p className="text-xl text-off-white">Rotate your phone to play</p>
      <p className="text-sm text-off-white/80">Turn it sideways so the cards have room.</p>
    </div>
  );
}

// cards: up to 4 {id, word, definition}. onResult(allCorrect) fires every
// time Submit is pressed. disabled freezes the board (e.g. once an opponent
// has already won a duel).
//
// Optional extras, placed differently on each device:
//   instruction  a line of directions (hidden on phones)
//   controls     buttons like "Change category" (left column / bottom-left corner)
//   statusPanel  what to show once the round is won (left column / top-right corner)
export default function MatchingBoard({
  cards,
  onResult,
  disabled = false,
  instruction = null,
  controls = null,
  statusPanel = null,
}) {
  const [layout, setLayout] = useState(computeLayout);
  const [round, setRound] = useState(() => buildRound(cards, computeLayout()));
  const [pairs, setPairs] = useState([]);
  const [wrongFlash, setWrongFlash] = useState(false);
  const containerRef = useRef(null);
  const draggingRef = useRef(null);
  const pairsRef = useRef(pairs);
  const [, forceRender] = useState(0);

  useEffect(() => {
    pairsRef.current = pairs;
  }, [pairs]);

  // A genuinely new set of cards (new round, or a fresh duel) -- rebuild.
  useEffect(() => {
    setRound(buildRound(cards, computeLayout()));
    setPairs([]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cards]);

  // Recompute on resize/rotation. Mid-round with nothing paired yet, just
  // re-scatter for the new size; otherwise clamp existing positions so
  // nothing ends up stranded outside a newly-smaller area.
  useEffect(() => {
    function onResize() {
      const next = computeLayout();
      setLayout(next);
      setRound((r) => {
        if (pairsRef.current.length === 0 && r.tiles.length > 0) {
          return buildRound(cards, next);
        }
        const clamped = {};
        Object.entries(r.positions).forEach(([id, pos]) => {
          clamped[id] = {
            x: Math.min(Math.max(0, pos.x), Math.max(0, next.containerW - next.tileW)),
            y: Math.min(Math.max(0, pos.y), Math.max(0, next.containerH - next.tileH)),
          };
        });
        return { ...r, positions: clamped };
      });
    }
    window.addEventListener("resize", onResize);
    window.addEventListener("orientationchange", onResize);
    return () => {
      window.removeEventListener("resize", onResize);
      window.removeEventListener("orientationchange", onResize);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cards]);

  function rectsOverlap(pos1, pos2) {
    return (
      pos1.x < pos2.x + layout.tileW && pos1.x + layout.tileW > pos2.x &&
      pos1.y < pos2.y + layout.tileH && pos1.y + layout.tileH > pos2.y
    );
  }

  // Pointer Events unify mouse, touch, and pen into one code path -- this is
  // the actual fix for "can't drag on the phone." touch-action: none (set
  // below, on both the container and each tile) stops the browser from
  // hijacking the gesture as a scroll/zoom before it reaches our handler.
  function onPointerDown(tileId, e) {
    if (disabled) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    const rect = containerRef.current.getBoundingClientRect();
    const pos = round.positions[tileId];
    draggingRef.current = { tileId, offsetX: e.clientX - rect.left - pos.x, offsetY: e.clientY - rect.top - pos.y };
  }

  useEffect(() => {
    function onMove(e) {
      const drag = draggingRef.current;
      if (!drag || !containerRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      const x = Math.min(Math.max(0, e.clientX - rect.left - drag.offsetX), layout.containerW - layout.tileW);
      const y = Math.min(Math.max(0, e.clientY - rect.top - drag.offsetY), layout.containerH - layout.tileH);
      round.positions[drag.tileId] = { x, y };
      forceRender((n) => n + 1);
    }
    function onUp() {
      const drag = draggingRef.current;
      if (!drag) return;
      const myPos = round.positions[drag.tileId];
      const other = round.tiles.find(
        (t) => t.id !== drag.tileId && rectsOverlap(myPos, round.positions[t.id])
      );
      if (other) {
        const dropped = round.tiles.find((t) => t.id === drag.tileId);
        const dx = (myPos.x + round.positions[other.id].x) / 2 + layout.tileW / 2 - layout.pairSize / 2;
        const dy = (myPos.y + round.positions[other.id].y) / 2 + layout.tileH / 2 - layout.pairSize / 2;
        const label = dropped.kind === "term" ? dropped.label : other.kind === "term" ? other.label : `${dropped.label} / ${other.label}`;
        setPairs((p) => [
          ...p,
          {
            id: `${dropped.id}+${other.id}`,
            a: dropped,
            b: other,
            x: Math.max(0, Math.min(dx, layout.containerW - layout.pairSize)),
            y: Math.max(0, Math.min(dy, layout.containerH - layout.pairSize)),
            label,
            correct: null,
          },
        ]);
        setRound((r) => ({ ...r, tiles: r.tiles.filter((t) => t.id !== dropped.id && t.id !== other.id) }));
      }
      draggingRef.current = null;
      forceRender((n) => n + 1);
    }
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
  }, [round, layout]);

  function undoPair(pairId) {
    if (disabled) return;
    const pair = pairs.find((p) => p.id === pairId);
    if (!pair) return;
    setPairs((p) => p.filter((x) => x.id !== pairId));
    setRound((r) => ({
      ...r,
      tiles: [...r.tiles, pair.a, pair.b],
      positions: {
        ...r.positions,
        [pair.a.id]: { x: Math.max(0, pair.x - layout.tileW * 0.5), y: pair.y },
        [pair.b.id]: { x: Math.min(layout.containerW - layout.tileW, pair.x + layout.tileW * 0.5), y: pair.y },
      },
    }));
  }

  function handleSubmit() {
    const graded = pairs.map((p) => ({ ...p, correct: p.a.kind !== p.b.kind && p.a.cardId === p.b.cardId }));
    setPairs(graded);
    const allCorrect = graded.every((p) => p.correct);
    if (!allCorrect) {
      setWrongFlash(true);
      setTimeout(() => setWrongFlash(false), 1500);
    }
    onResult(allCorrect);
  }

  const allPaired = round.tiles.length === 0 && pairs.length === cards.length;
  const showSubmit = allPaired && !disabled;
  const phone = layout.mode === "phone";
  const textClass = (label) => {
    const base = fitTextSizeClass(label);
    return phone ? BIGGER_TEXT[base] || base : base;
  };

  // A phone held upright: no board, just a prompt to turn it sideways.
  if (phone && layout.portrait) return <RotatePrompt />;

  const submitButton = (
    <button onClick={handleSubmit} className="px-5 py-2 rounded-lg bg-green-light text-green-dark text-sm shadow">
      Submit
    </button>
  );
  const wrongMessage = <p className="text-sm text-red">Not all correct yet -- fix and resubmit</p>;

  const board = (
    <div
      ref={containerRef}
      style={{
        width: layout.containerW,
        height: layout.containerH,
        touchAction: "none",
        ...(phone ? { position: "absolute", left: PHONE_EDGE, top: PHONE_HEADER_SPACE } : {}),
      }}
      className="relative bg-green-dark/40 rounded-xl border border-green-light/30"
    >
      {round.tiles.map((tile) => {
        const pos = round.positions[tile.id];
        return (
          <FlashCard
            key={tile.id}
            onPointerDown={(e) => onPointerDown(tile.id, e)}
            style={{
              position: "absolute",
              left: pos.x,
              top: pos.y,
              width: layout.tileW,
              height: layout.tileH,
              cursor: disabled ? "default" : "grab",
              userSelect: "none",
              touchAction: "none",
            }}
          >
            <p className={`${textClass(tile.label)} ${tile.kind === "term" ? "font-medium" : ""}`}>
              {tile.label}
            </p>
          </FlashCard>
        );
      })}

      {pairs.map((pair) => (
        <div
          key={pair.id}
          onClick={() => undoPair(pair.id)}
          style={{
            position: "absolute",
            left: pair.x,
            top: pair.y,
            width: layout.pairSize,
            height: layout.pairSize,
            boxShadow:
              pair.correct === true
                ? "4px 0 2px 0 var(--color-green-light)"
                : pair.correct === false
                ? "4px 0 2px 0 var(--color-red)"
                : "4px 0 2px 0 var(--color-green-dark)",
          }}
          className={`rounded-lg flex items-center justify-center text-center px-2
            ${disabled ? "" : "cursor-pointer"}
            ${pair.correct === true ? "bg-green-light text-green-dark" : pair.correct === false ? "bg-pink text-red" : "bg-off-white text-blue"}`}
        >
          <p className={`${textClass(pair.label)} font-medium`}>{pair.label}</p>
        </div>
      ))}

    </div>
  );

  if (phone) {
    return (
      <div className="fixed inset-0 z-[700] bg-green-dark">
        <div className="absolute top-3 right-3 flex items-center gap-3">
          {showSubmit ? submitButton : statusPanel}
        </div>
        {board}
        <div
          style={{ left: PHONE_EDGE, right: PHONE_EDGE, height: PHONE_BOTTOM_STRIP }}
          className="absolute bottom-0 flex items-center justify-between gap-3"
        >
          <div className="flex gap-2">{controls}</div>
          {wrongFlash && <p className="text-sm text-pink">Not all correct yet -- fix and resubmit</p>}
        </div>
      </div>
    );
  }

  if (layout.mode === "wide") {
    return (
      <div className="flex items-start gap-6">
        {(controls || statusPanel) && (
          <div className="w-40 flex flex-col gap-3">
            <div className="flex flex-col gap-3">{controls}</div>
            <div className="min-h-[7rem] flex flex-col gap-3 pt-3">{statusPanel}</div>
          </div>
        )}
        {board}
        <div className="w-44 flex flex-col gap-4">
          {instruction && <p className="text-sm text-off-white">{instruction}</p>}
          <div className="min-h-10">{showSubmit && submitButton}</div>
          <div className="min-h-5">{wrongFlash && wrongMessage}</div>
        </div>
      </div>
    );
  }

  // "stack" and "narrow": directions above the board; buttons in one row
  // below it -- controls on the left, Submit / the "all matched" message on
  // the right -- so nothing jumps around when Submit appears.
  return (
    <div className="flex flex-col items-center gap-3">
      <div className="min-h-6 text-center">
        {wrongFlash ? wrongMessage : instruction && <p className="text-sm text-off-white">{instruction}</p>}
      </div>
      {board}
      <div
        style={{ width: layout.containerW }}
        className="min-h-10 flex flex-wrap items-center justify-between gap-3"
      >
        <div className="flex gap-3 flex-wrap">{controls}</div>
        <div className="flex items-center gap-3">{showSubmit ? submitButton : statusPanel}</div>
      </div>
    </div>
  );
}
