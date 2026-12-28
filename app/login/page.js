"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/components/AuthProvider";
import Link from "next/link";
import Image from "next/image";
import GoogleSignInButton from "@/components/GoogleSignInButton";
import { LINK_BUTTON } from "@/lib/styles";

export default function Login() {
  const { user, roster, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && user && roster) router.replace("/");
  }, [loading, user, roster, router]);

  return (
    <main className="min-h-dvh bg-green-dark flex flex-col items-center justify-center gap-8 px-6 text-center">
      <Image src="/logo.png" alt="The Deck" width={200} height={58} priority />

      {!loading && user && !roster ? (
        <p className="text-off-white text-sm max-w-xs">
          Signed in as {user.email}, but this account isn't on the class
          roster yet. Ask your teacher to add it.
        </p>
      ) : (
        <GoogleSignInButton />
      )}

      <Link href="/privacy" className={LINK_BUTTON}>
        Privacy Information
      </Link>
    </main>
  );
}
