"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useParams, usePathname } from "next/navigation";
import Image from "next/image";
import { useAuth } from "@/components/AuthProvider";
import { effectiveDeckId } from "@/lib/activeDeck";
import { getDeckName } from "@/lib/decks";

// The subject ("Algebra II") for the page you're on: the deck in the address
// (landing page, deck admin page) or else the person's own deck.
function useSubject(roster) {
  const params = useParams();
  const pathname = usePathname();
  const [name, setName] = useState(null);
  const skip = !roster || ["/", "/admin", "/login", "/privacy"].includes(pathname);
  const fromAddress = params?.deckID || params?.deckId || null;

  useEffect(() => {
    if (skip) return;
    let active = true;
    // effectiveDeckId reads the browser's session storage, so it runs here
    // (after the page has loaded) instead of during the first render.
    const deckId = fromAddress || effectiveDeckId(roster);
    getDeckName(deckId).then((n) => {
      if (active) setName(n);
    });
    return () => {
      active = false;
    };
  }, [skip, fromAddress, roster]);

  return skip ? null : name;
}

// Logo + burger menu, combined so every page gets both with one line.
export default function Header() {
  const [open, setOpen] = useState(false);
  const { roster, signOut } = useAuth();
  const isAdmin = roster?.role === "admin";
  const subject = useSubject(roster);

  return (
    <>
      <Link
        href="/"
        aria-label="The Deck home"
        className="fixed top-4 left-1/2 -translate-x-1/2 z-[900]"
      >
        <Image src="/logo.png" alt="The Deck" width={160} height={46} priority />
      </Link>

      <button
        aria-label="Open menu"
        onClick={() => setOpen(true)}
        className="fixed top-6 left-6 z-[900] w-10 h-10 rounded-lg border border-green-light bg-green-light
                   flex flex-col items-center justify-center gap-1"
      >
        <span className="block w-5 h-0.5 bg-green-dark" />
        <span className="block w-5 h-0.5 bg-green-dark" />
        <span className="block w-5 h-0.5 bg-green-dark" />
      </button>

      {subject && (
        // Under the burger menu on every page. z-[600] keeps it beneath the
        // full-screen phone matching board, which has no room for it.
        <p className="fixed top-24 left-6 z-[600] text-green-light text-lg font-medium max-w-[190px]">{subject}</p>
      )}

      {open && (
        <div className="fixed inset-0 z-[1000] flex">
          <div className="fixed inset-0" onClick={() => setOpen(false)} />
          <nav className="relative w-56 h-full bg-green-light border-r border-green-light p-6 flex flex-col gap-5">
            <button
              aria-label="Close menu"
              onClick={() => setOpen(false)}
              className="self-end text-green-dark text-lg"
            >
              Close
            </button>
            <Link href="/" className="text-green-dark text-xl font-medium" onClick={() => setOpen(false)}>
              The Deck
            </Link>
            <Link href="/daily" className="text-green-dark text-xl font-medium" onClick={() => setOpen(false)}>
              The Daily Card
            </Link>
            <Link href="/practice" className="text-green-dark text-xl font-medium" onClick={() => setOpen(false)}>
              Mastery
            </Link>
            <Link href="/duel" className="text-green-dark text-xl font-medium" onClick={() => setOpen(false)}>
              Duel
            </Link>
            <Link href="/profile" className="text-green-dark text-xl font-medium" onClick={() => setOpen(false)}>
              Profile
            </Link>
            {isAdmin && (
              <Link href="/admin" className="text-green-dark text-xl font-medium" onClick={() => setOpen(false)}>
                Manage decks
              </Link>
            )}
            <button
              onClick={() => {
                setOpen(false);
                signOut();
              }}
              className="text-green-dark text-xl font-medium text-left mt-auto"
            >
              Sign out
            </button>
          </nav>
        </div>
      )}
    </>
  );
}
