"use client";

import { useState } from "react";

// Instructions shown before a game starts. The student has to press "Okay",
// and can tick "Don't show me again" to skip them next time. The choice is
// remembered per person, per game, on that device (browser storage).

export function instructionsKey(email, game) {
  return `instructions:${email}:${game}`;
}

export function instructionsSuppressed(key) {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(key) === "hidden";
  } catch {
    return false;
  }
}

export default function InstructionsModal({ storageKey, title, children, onOkay }) {
  const [dontShow, setDontShow] = useState(false);

  function okay() {
    if (dontShow) {
      try {
        window.localStorage.setItem(storageKey, "hidden");
      } catch {
        // Storage blocked (private window, etc.) -- they'll just see this again.
      }
    }
    onOkay();
  }

  return (
    <div className="fixed inset-0 z-[800] flex items-center justify-center bg-green-dark px-6">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="instructions-title"
        className="bg-off-white rounded-xl p-6 max-w-sm w-full text-left flex flex-col gap-4 max-h-[85dvh] overflow-y-auto"
      >
        <h2 id="instructions-title" className="text-xl font-medium text-blue">{title}</h2>
        <div className="text-blue text-sm flex flex-col gap-2">{children}</div>
        <label className="flex items-center gap-2 text-sm text-blue">
          <input
            type="checkbox"
            checked={dontShow}
            onChange={(e) => setDontShow(e.target.checked)}
            className="w-4 h-4"
          />
          Don&apos;t show me again
        </label>
        <button onClick={okay} className="px-5 py-2 rounded-lg bg-green-light text-green-dark text-sm font-medium">
          Okay
        </button>
      </div>
    </div>
  );
}
