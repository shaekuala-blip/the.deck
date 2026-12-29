// How card text is shown to students. Cards are stored exactly as the teacher
// typed them, and two things get translated on screen:
//
//   * A multiplication sign: "6 * 7" is shown as "6 times 7".
//   * Subscripts: "x_1" is shown as x with a small 1 below the line.
//     Type x_1 for one character, or x_{10} (curly braces) for longer ones.
//     Several digits in a row also work: x_12 shows a subscript of 12.
//
// displayText() only does the first. <CardText> (components/CardText.js)
// does both and is what pages should render. plainText() is the same text
// without any markup, for measuring how long it is.

export function displayText(text) {
  return String(text ?? "")
    .replace(/\s*\*\s*/g, " times ")
    .trim();
}

// _{...}  or  _ followed by digits or one letter.
const SUBSCRIPT = /_(?:\{([^}]*)\}|(\d+|[A-Za-z]))/g;

// Splits text into pieces: { text } for normal text, { sub } for subscripts.
export function textPieces(text) {
  const s = displayText(text);
  const pieces = [];
  let last = 0;
  for (const m of s.matchAll(SUBSCRIPT)) {
    if (m.index > last) pieces.push({ text: s.slice(last, m.index) });
    pieces.push({ sub: m[1] ?? m[2] });
    last = m.index + m[0].length;
  }
  if (last < s.length) pieces.push({ text: s.slice(last) });
  return pieces;
}

export function plainText(text) {
  return textPieces(text)
    .map((p) => (p.sub !== undefined ? p.sub : p.text))
    .join("");
}

// What a typed answer is compared against. Lower-case, trimmed, and the
// subscript markup is ignored, so "x1" and "x_1" both match a card whose
// answer is x_1.
export function answerKey(text) {
  return String(text ?? "")
    .trim()
    .toLowerCase()
    .replace(SUBSCRIPT, (_m, braced, plain) => braced ?? plain);
}
