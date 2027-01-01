// How card text is shown to students. Cards are stored exactly as the teacher
// typed them, and a few things get translated on screen:
//
//   * Math: anything between dollar signs is LaTeX, so $\frac{1}{2}x^2$ is
//     drawn as a real fraction and exponent.
//   * A multiplication sign: "6 * 7" is shown as "6 times 7".
//   * Subscripts: "x_1" is shown as x with a small 1 below the line.
//     Type x_1 for one character, or x_{10} (curly braces) for longer ones.
//     Several digits in a row also work: x_12 shows a subscript of 12.
//     (Inside dollar signs, LaTeX does its own subscripts: $x_{12}$.)
//
// <CardText> (components/CardText.js) draws all of this and is what pages
// should render. plainText() is the same text without any markup, for
// measuring how long it is.

// _{...}  or  _ followed by digits or one letter.
const SUBSCRIPT = /_(?:\{([^}]*)\}|(\d+|[A-Za-z]))/g;
const MATH = /\$([^$\n]+)\$/g;

// Text with no math in it: "*" becomes "times", then subscripts.
function plainPieces(segment) {
  const s = segment.replace(/\s*\*\s*/g, " times ");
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

// Splits text into pieces: { text } normal text, { sub } a subscript,
// { math } LaTeX to be drawn by KaTeX.
export function textPieces(text) {
  const s = String(text ?? "").trim();
  const pieces = [];
  let last = 0;
  for (const m of s.matchAll(MATH)) {
    if (m.index > last) pieces.push(...plainPieces(s.slice(last, m.index)));
    pieces.push({ math: m[1] });
    last = m.index + m[0].length;
  }
  if (last < s.length) pieces.push(...plainPieces(s.slice(last)));
  return pieces;
}

export function plainText(text) {
  return textPieces(text)
    .map((p) => (p.math !== undefined ? p.math : p.sub !== undefined ? p.sub : p.text))
    .join("");
}

// What a typed answer is compared against. Lower-case, trimmed, and the
// markup is ignored, so "x1" and "x_1" both match a card whose answer is
// x_1.
export function answerKey(text) {
  return String(text ?? "")
    .trim()
    .toLowerCase()
    .replace(/\$/g, "")
    .replace(SUBSCRIPT, (_m, braced, plain) => braced ?? plain);
}
