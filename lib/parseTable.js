// Turns text pasted from a spreadsheet (or a saved .csv file) into rows of
// cells. Copying cells out of Excel or Google Sheets gives tab-separated
// text; a saved CSV file is comma-separated, with quotes around any cell that
// contains a comma. Both work here.
export function parseTable(text) {
  const input = String(text ?? "").replace(/^\uFEFF/, "");
  const firstLine = input.split(/\r?\n/).find((l) => l.trim() !== "") || "";
  const delimiter = firstLine.includes("\t") ? "\t" : ",";

  const rows = [];
  let row = [];
  let cell = "";
  let quoted = false;

  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (quoted) {
      if (ch === '"' && input[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        quoted = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"' && cell === "") {
      quoted = true;
    } else if (ch === delimiter) {
      row.push(cell);
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && input[i + 1] === "\n") i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += ch;
    }
  }
  row.push(cell);
  rows.push(row);

  return rows
    .map((r) => r.map((c) => c.trim()))
    .filter((r) => r.some((c) => c !== ""));
}

const HEADER_WORDS = new Set(["email", "e-mail", "word", "term", "vocabulary", "name", "student", "card"]);

// A first row like "Email, Name" or "Word, Definition" is a header, not data.
export function dropHeaderRow(rows) {
  if (rows.length === 0) return rows;
  const first = (rows[0][0] || "").toLowerCase();
  return HEADER_WORDS.has(first) ? rows.slice(1) : rows;
}

// Dates typed as 2026-01-15 or 1/15/2026. Returns "YYYY-MM-DD" or null.
export function parseDate(text) {
  const s = (text || "").trim();
  if (!s) return null;
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  let y, mo, d;
  if (m) {
    [, y, mo, d] = m;
  } else if ((m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/))) {
    [, mo, d, y] = m;
  } else {
    return null;
  }
  const date = new Date(Date.UTC(+y, +mo - 1, +d));
  if (date.getUTCFullYear() !== +y || date.getUTCMonth() !== +mo - 1 || date.getUTCDate() !== +d) return null;
  return `${y}-${String(mo).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

// "Red", "teal" -> "red", "teal"; blank -> null; anything else -> undefined.
export function parseColor(text, allowed) {
  const s = (text || "").trim().toLowerCase();
  if (!s) return null;
  return allowed.includes(s) ? s : undefined;
}

// "vocab", "Vocabulary" -> "vocabulary"; "mult", "Multiplication facts" -> "multiplication".
export function parseKind(text) {
  const s = (text || "").trim().toLowerCase();
  if (!s) return null;
  if (s.startsWith("v")) return "vocabulary";
  if (s.startsWith("m") || s.startsWith("f") || s.startsWith("x")) return "multiplication";
  return undefined; // something was typed but it isn't a known type
}
