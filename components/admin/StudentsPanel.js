"use client";

import { useCallback, useEffect, useState } from "react";
import { listStudents, addStudents, removeStudent } from "@/lib/students";
import { parseTable, dropHeaderRow } from "@/lib/parseTable";

const EMAIL_OK = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

// Parses pasted cells: Email in the first column, Name in the second.
function parseStudents(text) {
  const rows = dropHeaderRow(parseTable(text));
  const students = [];
  const errors = [];
  rows.forEach((r, i) => {
    const email = (r[0] || "").trim().toLowerCase();
    const name = (r[1] || "").trim();
    if (!EMAIL_OK.test(email)) errors.push(`Row ${i + 1}: "${r[0] || ""}" isn't an email address.`);
    else if (!name) errors.push(`Row ${i + 1}: ${email} needs a name in the second column.`);
    else students.push({ email, name });
  });
  return { students, errors };
}

function summary(r) {
  const parts = [];
  if (r.added) parts.push(`${r.added} added`);
  if (r.moved) parts.push(`${r.moved} moved from another deck`);
  if (r.skipped) parts.push(`${r.skipped} skipped (already on this deck, an admin, or not valid)`);
  return parts.length ? parts.join(", ") + "." : "Nothing changed.";
}

// Who can sign in to this deck. Add one student, paste a whole class from a
// spreadsheet, or remove someone.
export default function StudentsPanel({ deckId }) {
  const [students, setStudents] = useState(null);
  const [error, setError] = useState(null);
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [bulkText, setBulkText] = useState("");
  const [message, setMessage] = useState(null);
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);

  const refresh = useCallback(() => {
    listStudents(deckId)
      .then((rows) => {
        setStudents(rows);
        setError(null);
      })
      .catch((e) => setError(e.message));
  }, [deckId]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const bulk = parseStudents(bulkText);

  async function run(list) {
    setBusy(true);
    setMessage(null);
    try {
      const result = await addStudents(deckId, list);
      setMessage({ ok: true, text: summary(result) });
      refresh();
      return true;
    } catch (e) {
      setMessage({ ok: false, text: `Couldn't add: ${e.message}` });
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function addOne(e) {
    e.preventDefault();
    if (!EMAIL_OK.test(email.trim()) || !name.trim()) {
      setMessage({ ok: false, text: "Enter a full email address and a name." });
      return;
    }
    if (await run([{ email: email.trim(), name: name.trim() }])) {
      setEmail("");
      setName("");
    }
  }

  async function addMany() {
    if (await run(bulk.students)) setBulkText("");
  }

  async function remove(student) {
    const ok = window.confirm(
      `Remove ${student.name} (${student.email})?\n\nThis also deletes their streak, daily results and duel history. It can't be undone.`
    );
    if (!ok) return;
    try {
      await removeStudent(student.email);
      refresh();
    } catch (e) {
      setMessage({ ok: false, text: `Couldn't remove: ${e.message}` });
    }
  }

  return (
    <div className="w-full bg-off-white rounded-xl p-5 flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-medium text-blue">
          Students {students ? `(${students.length})` : ""}
        </p>
        <button onClick={() => setOpen((o) => !o)} className="text-xs text-blue underline">
          {open ? "Hide list" : "Show list"}
        </button>
      </div>

      {error && <p className="text-xs text-red">Couldn&apos;t load the student list: {error}</p>}

      {open && students && (
        <ul className="flex flex-col max-h-60 overflow-y-auto">
          {students.length === 0 && <li className="text-xs text-blue/70">No students on this deck yet.</li>}
          {students.map((s) => (
            <li key={s.email} className="flex items-center justify-between gap-3 py-1.5 border-b border-blue/15">
              <span className="min-w-0">
                <span className="block text-sm text-blue truncate">{s.name}</span>
                <span className="block text-xs text-blue/60 truncate">{s.email}</span>
              </span>
              <button onClick={() => remove(s)} className="text-xs text-red shrink-0">Remove</button>
            </li>
          ))}
        </ul>
      )}

      <form onSubmit={addOne} className="flex flex-col gap-2">
        <p className="text-xs text-blue/70">Add one student</p>
        <input
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Google account email"
          type="email"
          className="border border-blue rounded-lg px-3 py-2 text-sm text-blue bg-off-white"
        />
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Full name"
          className="border border-blue rounded-lg px-3 py-2 text-sm text-blue bg-off-white"
        />
        <button type="submit" disabled={busy} className="px-4 py-2 rounded-lg bg-green-light text-green-dark text-sm disabled:opacity-50">
          Add student
        </button>
      </form>

      <div className="flex flex-col gap-2">
        <p className="text-xs text-blue/70">Add many students from a spreadsheet</p>
        <p className="text-xs text-blue/80">
          Two columns: <strong>Email</strong>, then <strong>Name</strong>. Select the cells, copy, and paste here. A
          header row is fine. If an email is already a student on another deck, they are moved to this one.
        </p>
        <textarea
          value={bulkText}
          onChange={(e) => setBulkText(e.target.value)}
          rows={5}
          placeholder="Paste your spreadsheet cells here"
          className="border border-blue rounded-lg px-3 py-2 text-sm text-blue bg-off-white font-mono"
        />
        {bulk.errors.length > 0 && (
          <ul className="text-xs text-red flex flex-col gap-1">
            {bulk.errors.slice(0, 6).map((er) => <li key={er}>{er}</li>)}
            {bulk.errors.length > 6 && <li>…and {bulk.errors.length - 6} more.</li>}
          </ul>
        )}
        <button
          onClick={addMany}
          disabled={busy || bulk.students.length === 0 || bulk.errors.length > 0}
          className="px-4 py-2 rounded-lg bg-green-light text-green-dark text-sm disabled:opacity-50"
        >
          {bulk.students.length > 0 ? `Add ${bulk.students.length} student${bulk.students.length === 1 ? "" : "s"}` : "Add students"}
        </button>
      </div>

      {message && <p className={`text-xs ${message.ok ? "text-green-dark" : "text-red"}`}>{message.text}</p>}
    </div>
  );
}
