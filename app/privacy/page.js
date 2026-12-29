import Link from "next/link";
import Image from "next/image";
import { LINK_BUTTON } from "@/lib/styles";

// Public page: no sign-in required, so parents and district reviewers can
// read it. Edit the values below, then redeploy.
const TEACHER_NAME = "Shae Fox";
const SCHOOL_NAME = "Corpus Christi ISD"; // e.g. "Example ISD". Leave "" to leave the school out.
const CONTACT_EMAIL = "shfox2@ccisd.us"; // e.g. "name@yourdistrict.org". Leave "" to say "ask your teacher".
const LAST_UPDATED = "December 22, 2026";

export const metadata = {
  title: "Privacy | The Deck",
  description: "What The Deck collects, who can see it, and how it is protected.",
};

function Section({ title, children }) {
  return (
    <section className="flex flex-col gap-2">
      <h2 className="text-xl font-medium text-off-white">{title}</h2>
      {children}
    </section>
  );
}

function Bullets({ items }) {
  return (
    <ul className="list-disc pl-5 flex flex-col gap-1">
      {items.map((t) => (
        <li key={t}>{t}</li>
      ))}
    </ul>
  );
}

export default function Privacy() {
  return (
    <main className="min-h-dvh bg-green-dark px-6 py-10">
      <div className="mx-auto max-w-2xl flex flex-col gap-8 text-off-white text-base leading-relaxed">
        <Link href="/" aria-label="The Deck home" className="self-center">
          <Image src="/logo.png" alt="The Deck" width={160} height={46} priority />
        </Link>

        <div>
          <h1 className="text-3xl font-medium">Privacy</h1>
          <p className="text-sm text-off-white/80 mt-1">Last updated {LAST_UPDATED}</p>
        </div>

        <p>
          The Deck is a flashcard and math-vocabulary practice site made by {TEACHER_NAME}, a
          teacher{SCHOOL_NAME ? ` at ${SCHOOL_NAME}` : ""}, for use by the students in their own classes. This page
          explains in plain language what the site collects and who can see it.
        </p>

        <Section title="Who can use it">
          <p>
            Only people whom the teacher has added to the class roster can sign in. Signing in
            uses Google. Anyone not on the roster sees a message and nothing else.
          </p>
        </Section>

        <Section title="What the site collects">
          <Bullets
            items={[
              "Your name and school email address, from the roster the teacher entered and from your Google sign-in.",
              "Which course (deck) you belong to.",
              "Your results: the daily puzzle time, duel wins and losses, and your place on the duel ladder.",
              "Whether you are using the site right now, so classmates can challenge you to a duel. This disappears when you close the page.",
              "Your practice streak. At the moment this is saved in your own browser on your own device.",
            ]}
          />
        </Section>

        <Section title="What the site does not collect">
          <Bullets
            items={[
              "No passwords. Google handles signing in, and the site never sees your Google password.",
              "No Google contacts, files, calendar, or photos.",
              "No location, no advertising, and no tracking of what you do on other websites.",
              "No payment information.",
            ]}
          />
        </Section>

        <Section title="Who can see it">
          <Bullets
            items={[
              "Your teacher can see your roster information and your results.",
              "Classmates in the same course can see your name on the leaderboards and your first name when you are active.",
              "No one else can see your information. It is never sold, rented, or used for advertising.",
            ]}
          />
        </Section>

        <Section title="Services that store or deliver the data">
          <p>The site relies on three outside services, each of which handles only what it needs to run:</p>
          <Bullets
            items={[
              "Supabase stores the roster, results, and sign-in records in a database.",
              "Vercel delivers the website to your browser.",
              "Google provides the sign-in.",
            ]}
          />
        </Section>

        <Section title="How long it is kept">
          <p>
            Roster entries and results are kept while a student is in the class using the site,
            and are removed at the end of the school year or sooner if you ask.
          </p>
        </Section>

        <Section title="Questions, corrections, or removal">
          <p>
            Students and parents can ask to see, correct, or remove their information at any time.
            {CONTACT_EMAIL ? (
              <>
                {" "}
                Email <a className="underline" href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
              </>
            ) : (
              " Ask your teacher."
            )}
          </p>
        </Section>

        <p className="text-sm text-off-white/80">
          This site is run by an individual teacher and is not an official product of the school
          district unless the district has approved it.
        </p>

        <Link href="/login" className={`${LINK_BUTTON} self-center`}>Back to sign in</Link>
      </div>
    </main>
  );
}
