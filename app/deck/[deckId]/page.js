"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { getDeck } from "@/lib/decks";
import { setActiveDeckId } from "@/lib/activeDeck";
import Header from "@/components/Header";
import AuthGate from "@/components/AuthGate";
import { useAuth } from "@/components/AuthProvider";
import ActiveUsersList from "@/components/ActiveUsersList";
import CardText from "@/components/CardText";
import { LINK_BUTTON } from "@/lib/styles";
import { bigCardSizes } from "@/lib/bigCard";

const ENTRANCES = [
  { href: "/daily", label: "The Daily Card" },
  { href: "/duel", label: "Duel" },
  { href: "/practice", label: "Mastery" },
];

const cardShadow = "5px 0 2px 0 var(--color-green-dark)";

// The one card shown at a time on a phone: as big as the screen allows, same
// 5:7 playing-card ratio as everywhere else.
const MOBILE_CARD = bigCardSizes(62).card;

// Builds one ordered list: the 3 entrances first, then the deck's cards.
// Both the desktop fan and the mobile swipe-through use this same order.
function buildSequence(deck) {
  const leftCount = Math.floor(deck.cards.length / 2);
  const left = deck.cards.slice(0, leftCount).map((c) => ({ type: "card", key: c.id, card: c }));
  const right = deck.cards.slice(leftCount).map((c) => ({ type: "card", key: c.id, card: c }));
  const entrances = ENTRANCES.map((e) => ({ type: "entrance", key: e.href, entrance: e }));
  return [...entrances, ...left, ...right];
}

// The deck's cards and the three entrance cards swing around two different
// pivot points, so the entrances spread out much more than the deck does.
//
// Deck cards: DECK_GAP_DEG apart, centered on DECK_CENTER_DEG, around a
// pivot DECK_PIVOT px below the top of the card (smaller = tighter fan).
// Entrance cards: at the fixed ENTRANCE_ANGLES, around a far-away pivot
// (ENTRANCE_PIVOT). The farther the pivot, the wider the cards spread
// sideways for the same angle, and the gentler their curve. With these
// numbers the entrances just barely overlap.
// FAN_SHIFT_X moves both pivots to the right of the page's center.
const DECK_GAP_DEG = 4.5;
const DECK_CENTER_DEG = 28;
const DECK_PIVOT = 360;
const ENTRANCE_ANGLES = [-17, -8.5, 0];
const ENTRANCE_PIVOT = 1600;
const FAN_SHIFT_X = 110;
const FAN_DESIGN_WIDTH = 1100; // the fan is drawn for this width, then scaled down on narrower screens

// Returns { theta, pivot } for every item in the sequence, in order.
function computeLayout(sequence) {
  const deckCount = sequence.filter((item) => item.type === "card").length;
  let entranceIndex = 0;
  let deckIndex = 0;
  return sequence.map((item) => {
    if (item.type === "entrance") {
      return { theta: ENTRANCE_ANGLES[entranceIndex++] ?? 0, pivot: ENTRANCE_PIVOT };
    }
    const theta = DECK_CENTER_DEG + (deckIndex++ - (deckCount - 1) / 2) * DECK_GAP_DEG;
    return { theta, pivot: DECK_PIVOT };
  });
}

export default function DeckPage() {
  return (
    <AuthGate>
      <DeckPageContent />
    </AuthGate>
  );
}

// On screens narrower than the fan, shrink the whole fan to fit.
function useFanScale() {
  const [scale, setScale] = useState(1);
  useEffect(() => {
    function update() {
      setScale(Math.min(1, window.innerWidth / FAN_DESIGN_WIDTH));
    }
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);
  return scale;
}

function DeckPageContent() {
  const { deckId } = useParams();
  const { roster } = useAuth();
  const [hoveredKey, setHoveredKey] = useState(null);
  const [flipped, setFlipped] = useState(() => new Set());
  const [deck, setDeck] = useState(null);
  const [loading, setLoading] = useState(true);
  const fanScale = useFanScale();

  useEffect(() => {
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

  // Remember this as "the deck I'm currently in" -- matters for admins,
  // since Daily/Mastery/Duel need to know which deck to use when an admin
  // manages more than one. Harmless no-op for students.
  useEffect(() => {
    setActiveDeckId(deckId);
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
        <p className="text-off-white text-sm">
          That deck doesn't exist.
        </p>
        <Link href="/" className={LINK_BUTTON}>Go back</Link>
      </main>
    );
  }

  const sequence = buildSequence(deck);
  const layout = computeLayout(sequence);

  function toggleFlip(cardId) {
    setFlipped((prev) => {
      const next = new Set(prev);
      next.has(cardId) ? next.delete(cardId) : next.add(cardId);
      return next;
    });
  }

  return (
    <main className="min-h-dvh bg-green-dark flex flex-col items-center justify-center gap-6 sm:gap-10 px-6 py-12 sm:py-24 relative overflow-hidden">
      <Header />

      <ActiveUsersList deckId={deckId} deckName={deck.name} me={roster} />

      <div className="hidden sm:block w-full">
        <div
          className="relative mx-auto"
          style={{
            width: "100%",
            maxWidth: FAN_DESIGN_WIDTH,
            height: 200,
            transform: `scale(${fanScale})`,
            transformOrigin: "50% 100%",
          }}
        >
          {sequence.map((item, i) => {
            const { theta, pivot } = layout[i];
            const isHovered = hoveredKey === item.key;
            // Entrances always sit on top of the deck, first entrance highest.
            // Within the deck, cards further left (smaller theta) sit on top.
            const baseZ = item.type === "entrance" ? 700 - i : Math.round(500 - theta);
            const sharedStyle = {
              position: "absolute",
              left: `calc(50% + ${FAN_SHIFT_X}px)`,
              bottom: 0,
              transformOrigin: `50% ${pivot}px`,
              transform: `translateX(-50%) rotate(${theta}deg) ${isHovered ? "translateY(-24px)" : ""}`,
              zIndex: isHovered ? 999 : baseZ,
              boxShadow: cardShadow,
              transition: "transform 200ms ease-out",
            };

            if (item.type === "entrance") {
              return (
                <Link
                  key={item.key}
                  href={item.entrance.href}
                  onMouseEnter={() => setHoveredKey(item.key)}
                  onMouseLeave={() => setHoveredKey(null)}
                  style={sharedStyle}
                  className="w-60 h-[21rem] rounded-xl bg-off-white flex flex-col items-center justify-center gap-2 text-center"
                >
                  <span className="text-4xl font-medium text-red px-2">{item.entrance.label}</span>
                </Link>
              );
            }

            const card = item.card;
            const isFlipped = flipped.has(card.id);
            return (
              <div
                key={item.key}
                onMouseEnter={() => setHoveredKey(item.key)}
                onMouseLeave={() => setHoveredKey(null)}
                onClick={() => toggleFlip(card.id)}
                style={sharedStyle}
                className="w-60 h-[21rem] rounded-xl cursor-pointer"
              >
                <div
                  style={{
                    transform: isFlipped ? "rotateY(180deg)" : "rotateY(0deg)",
                    transformStyle: "preserve-3d",
                    transition: "transform 0.5s",
                  }}
                  className="relative w-full h-full"
                >
                  <div
                    style={{ backfaceVisibility: "hidden" }}
                    className="absolute inset-0 rounded-xl bg-off-white flex items-center justify-center text-center px-3"
                  >
                    <span className="text-4xl font-medium text-blue"><CardText text={card.word} /></span>
                  </div>
                  <div
                    style={{ backfaceVisibility: "hidden", transform: "rotateY(180deg)" }}
                    className="absolute inset-0 rounded-xl bg-off-white flex items-center justify-center text-center px-3"
                  >
                    <span className="text-xl text-blue"><CardText text={card.definition} /></span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <MobileDeck sequence={sequence} flipped={flipped} onToggleFlip={toggleFlip} />
    </main>
  );
}

function MobileDeck({ sequence, flipped, onToggleFlip }) {
  const [index, setIndex] = useState(0);
  const touchX = useRef(0);

  function onTouchStart(e) {
    touchX.current = e.touches[0].clientX;
  }
  function onTouchEnd(e) {
    const dx = e.changedTouches[0].clientX - touchX.current;
    if (dx < -40) setIndex((i) => Math.min(i + 1, sequence.length - 1));
    else if (dx > 40) setIndex((i) => Math.max(i - 1, 0));
  }

  const item = sequence[index];
  const isFlipped = item.type === "card" && flipped.has(item.card.id);

  return (
    <div
      className="flex sm:hidden flex-col items-center gap-4 w-full mt-28"
      style={{ perspective: 1200 }}
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
    >
      {item.type === "entrance" ? (
        <Link
          href={item.entrance.href}
          style={{ boxShadow: cardShadow, ...MOBILE_CARD }}
          className="relative rounded-xl bg-off-white flex items-center justify-center text-center px-3"
        >
          <span className="text-4xl font-medium text-red px-2">{item.entrance.label}</span>
        </Link>
      ) : (
        <div
          onClick={() => onToggleFlip(item.card.id)}
          style={{ boxShadow: cardShadow, ...MOBILE_CARD }}
          className="relative rounded-xl cursor-pointer"
        >
          <div
            style={{
              transform: isFlipped ? "rotateY(180deg)" : "rotateY(0deg)",
              transformStyle: "preserve-3d",
              transition: "transform 0.5s",
            }}
            className="absolute inset-0"
          >
            <div
              style={{ backfaceVisibility: "hidden" }}
              className="absolute inset-0 rounded-xl bg-off-white flex items-center justify-center text-center px-3"
            >
              <span className="text-4xl font-medium text-blue"><CardText text={item.card.word} /></span>
            </div>
            <div
              style={{ backfaceVisibility: "hidden", transform: "rotateY(180deg)" }}
              className="absolute inset-0 rounded-xl bg-off-white flex items-center justify-center text-center px-3"
            >
              <span className="text-2xl text-blue"><CardText text={item.card.definition} /></span>
            </div>
          </div>
        </div>
      )}
      <p className="text-sm text-off-white">Swipe left</p>
    </div>
  );
}
