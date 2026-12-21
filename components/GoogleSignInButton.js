"use client";

import { useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";

// Google's "Sign in with Google" button. Unlike the redirect flow, Google
// hands the signed-in result straight to this page, which passes it to
// Supabase. The student never gets sent through the supabase.co address.

const GSI_SRC = "https://accounts.google.com/gsi/client";

// Google wants a fingerprint (SHA-256, written in hex) of a secret one-time
// value. Supabase later checks the original against that fingerprint, which
// proves the sign-in result wasn't replayed from somewhere else.
async function sha256Hex(text) {
  const bytes = new TextEncoder().encode(text);
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(hash))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function loadGoogleScript() {
  return new Promise((resolve, reject) => {
    if (window.google?.accounts?.id) return resolve();
    let script = document.querySelector(`script[src="${GSI_SRC}"]`);
    if (!script) {
      script = document.createElement("script");
      script.src = GSI_SRC;
      script.async = true;
      document.head.appendChild(script);
    }
    script.addEventListener("load", () => resolve());
    script.addEventListener("error", () => reject(new Error("Google script failed to load")));
  });
}

const CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;

export default function GoogleSignInButton() {
  const holder = useRef(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    const clientId = CLIENT_ID;
    if (!clientId) return; // the message below explains this to the student

    (async () => {
      try {
        await loadGoogleScript();
        if (cancelled) return;

        const rawNonce = Array.from(crypto.getRandomValues(new Uint8Array(16)))
          .map((b) => b.toString(16).padStart(2, "0"))
          .join("");
        const hashedNonce = await sha256Hex(rawNonce);
        if (cancelled) return;

        window.google.accounts.id.initialize({
          client_id: clientId,
          nonce: hashedNonce,
          use_fedcm_for_prompt: true,
          callback: async (response) => {
            const supabase = createClient();
            const { error: signInError } = await supabase.auth.signInWithIdToken({
              provider: "google",
              token: response.credential,
              nonce: rawNonce,
            });
            if (signInError) {
              console.error("Sign-in failed:", signInError);
              setError("Sign-in didn't work. Please try again.");
            }
            // On success, AuthProvider notices the new session and the
            // login page sends the student on to the deck.
          },
        });

        if (holder.current) {
          holder.current.innerHTML = "";
          window.google.accounts.id.renderButton(holder.current, {
            theme: "outline",
            size: "large",
            text: "signin_with",
            shape: "rectangular",
          });
        }
      } catch (err) {
        console.error(err);
        if (!cancelled) setError("Couldn't load Google sign-in. Check your connection and try again.");
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="flex flex-col items-center gap-3">
      <div ref={holder} />
      {!CLIENT_ID && (
        <p className="text-pink text-sm max-w-xs">Google sign-in is not set up yet. Ask your teacher.</p>
      )}
      {error && <p className="text-pink text-sm max-w-xs">{error}</p>}
    </div>
  );
}
