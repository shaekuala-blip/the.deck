// The big card used by the Daily Card and Mastery's Expert mode. Same 5:7
// ratio (width:height) as every other card. The height shrinks on short
// screens so the card and everything below it stay on screen.
//
// maxScreenPercent is how much of the screen height the card may use. Pages
// with more stuff under the card (like Expert mode) use a smaller number.
export function bigCardSizes(maxScreenPercent = 55) {
  const height = `min(32rem, ${maxScreenPercent}dvh)`;
  const width = `calc(${height} * 5 / 7)`;
  return {
    card: { height, width },
    // The answer box is as wide as the card above it.
    input: { width },
  };
}

export const BIG_CARD_STYLE = bigCardSizes(55).card;

// The big card has room for bigger text. Same idea as fitTextSizeClass,
// just a step up in size.
export function bigTextClass(text) {
  const len = (text || "").length;
  if (len <= 40) return "text-3xl";
  if (len <= 90) return "text-2xl";
  if (len <= 160) return "text-xl";
  return "text-lg";
}
