// How card text is shown to students. Cards are stored exactly as the teacher
// typed them, so a multiplication fact may contain a "*". On screen, that
// asterisk reads as the word "times": "6 * 7" is shown as "6 times 7".
export function displayText(text) {
  return String(text ?? "")
    .replace(/\s*\*\s*/g, " times ")
    .trim();
}
