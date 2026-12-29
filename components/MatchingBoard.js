"use client";

import { useEffect, useRef, useState } from "react";
import FlashCard from "@/components/FlashCard";
import { fitTextSizeClass } from "@/lib/textFit";
import CardText from "@/components/CardText";
import { plainText } from "@/lib/displayText";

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
//   "phone"  A phone. The board is ALREADY turned sideways (rotated 90 degrees
//            with CSS) while the phone stays upright, so the browser's address
//            bar doesn't eat into the playing space. Players who lock their
//            screen's rotation can then turn the phone and play with the board
//            upright. The logo and burger menu stay where they are. Cards are
//            drawn sideways (7:5) too. If the phone auto-rotates into landscape
//            instead, a prompt asks them to lock the screen first (or "Play
//            anyway", which uses a normal landscape layout).
// ---------------------------------------------------------------------------

const SIDE_COLUMNS_MIN_WIDTH = 1120; // 720 board + two side columns + gaps
const PHONE_BOTTOM_STRIP = 40; // room for the buttons along the bottom edge
const PHONE_EDGE = 8;
// Phone held upright (board turned sideways): the burger menu and logo sit in
// a band along the phone's top edge, which is the left edge of the turned board.
const PHONE_SIDE_BAND = 68;
const PHONE_TOP_STRIP = 44; // room for Submit
// Phone auto-rotated to real landscape ("Play anyway"): header band on top.
const PHONE_LANDSCAPE_HEADER = 68;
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
    const portrait = h > w;
    // Held upright, the board is drawn on a frame that is as wide as the
    // screen is tall, then turned 90 degrees to fit.
    const frameW = portrait ? h : w;
    const frameH = portrait ? w : h;
    const boardLeft = portrait ? PHONE_SIDE_BAND : PHONE_EDGE;
    const boardTop = portrait ? PHONE_TOP_STRIP : PHONE_LANDSCAPE_HEADER;
    const containerW = frameW - boardLeft - PHONE_EDGE;
    const containerH = frameH - boardTop - PHONE_BOTTOM_STRIP;
    let tileW = Math.floor((containerW - PHONE_GAP * 5) / 4);
    let tileH = Math.round((tileW * 5) / 7); // sideways card: 7 wide, 5 tall
    const maxTileH = Math.floor((containerH - PHONE_GAP * 3) / 2);
    if (tileH > maxTileH) {
      tileH = maxTileH;
      tileW = Math.round((tileH * 7) / 5);
    }
    return {
      mode: "phone",
      portrait,
      rotated: portrait,
      frameW,
      frameH,
      boardLeft,
      boardTop,
      submitTop: portrait ? 4 : 12,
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
    { id: `${c.id}-term`, cardId: c.id, kind: "term", label: c.word },
    { id: `${c.id}-def`, cardId: c.id, kind: "def", label: c.definition },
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

// Shown when a phone auto-rotates into landscape. The board is already turned
// for a phone held upright, so the better way to play is: turn the phone
// upright, lock its screen rotation, then turn it sideways.
function LockPrompt({ onPlayAnyway }) {
  return (
    <div className="fixed inset-0 z-[700] bg-green-dark flex flex-col items-center justify-center gap-3 px-16 text-center">
      <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="#8AFF87" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="5" y="11" width="14" height="10" rx="2" />
        <path d="M8 11V8a4 4 0 0 1 8 0v3" />
      </svg>
      <p className="text-lg text-off-white">Lock your screen first</p>
      <p className="text-sm text-off-white/80 max-w-md">
        Turn your phone upright, lock its screen rotation (Control Center on iPhone, Quick Settings on Android), then
        turn it sideways. The game is already turned for you.
      </p>
      <button onClick={onPlayAnyway} className="mt-1 px-4 py-2 rounded-lg bg-off-white text-blue text-sm">
        Play anyway
      </button>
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
  const [playAnyway, setPlayAnyway] = useState(false);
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

  // Where a pointer is on the board, in the board's own coordinates. When the
  // board is turned 90 degrees clockwise, the board's x axis runs down the
  // screen and its y axis runs toward the left.
  function localPoint(e) {
    const rect = containerRef.current.getBoundingClientRect();
    return layout.rotated
      ? { x: e.clientY - rect.top, y: rect.right - e.clientX }
      : { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  // Pointer Events unify mouse, touch, and pen into one code path -- this is
  // the actual fix for "can't drag on the phone." touch-action: none (set
  // below, on both the container and each tile) stops the browser from
  // hijacking the gesture as a scroll/zoom before it reaches our handler.
  function onPointerDown(tileId, e) {
    if (disabled) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    const point = localPoint(e);
    const pos = round.positions[tileId];
    draggingRef.current = { tileId, offsetX: point.x - pos.x, offsetY: point.y - pos.y };
  }

  useEffect(() => {
    function onMove(e) {
      const drag = draggingRef.current;
      if (!drag || !containerRef.current) return;
      const point = localPoint(e);
      const x = Math.min(Math.max(0, point.x - drag.offsetX), layout.containerW - layout.tileW);
      const y = Math.min(Math.max(0, point.y - drag.offsetY), layout.containerH - layout.tileH);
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
    const base = fitTextSizeClass(plainText(label));
    return phone ? BIGGER_TEXT[base] || base : base;
  };

  // A phone that auto-rotated to landscape: ask them to lock the screen.
  if (phone && !layout.portrait && !playAnyway) return <LockPrompt onPlayAnyway={() => setPlayAnyway(true)} />;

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
        ...(phone ? { position: "absolute", left: layout.boardLeft, top: layout.boardTop } : {}),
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
              <CardText text={tile.label} />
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
          <p className={`${textClass(pair.label)} font-medium`}><CardText text={pair.label} /></p>
        </div>
      ))}

    </div>
  );

  if (phone) {
    // The frame is drawn like a landscape screen. Held upright, it is turned
    // 90 degrees clockwise and pushed back onto the screen.
    return (
      <div className="fixed inset-0 z-[700] bg-green-dark overflow-hidden">
        <div
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            width: layout.frameW,
            height: layout.frameH,
            ...(layout.rotated
              ? { transformOrigin: "top left", transform: `translateX(${layout.frameH}px) rotate(90deg)` }
              : {}),
          }}
        >
          <div style={{ top: layout.submitTop }} className="absolute right-3 flex items-center gap-3">
            {showSubmit ? submitButton : statusPanel}
          </div>
          {board}
          <div
            style={{ left: layout.boardLeft, right: PHONE_EDGE, height: PHONE_BOTTOM_STRIP }}
            className="absolute bottom-0 flex items-center justify-between gap-3"
          >
            <div className="flex gap-2">{controls}</div>
            {wrongFlash && <p className="text-sm text-pink">Not all correct yet -- fix and resubmit</p>}
          </div>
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
