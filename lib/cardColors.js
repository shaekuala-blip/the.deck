// The color-coding used when organizing a deck. Vocabulary cards use four
// warm colors, multiplication facts use four cool ones. Every card has a
// color; cards that share a color are drawn together in the matching game.
//
// `key` is what gets saved in the database (see supabase/second_update.sql),
// so do not rename a key without migrating the saved cards too.
export const KINDS = [
  { id: "vocabulary", label: "Vocabulary" },
  { id: "multiplication", label: "Multiplication facts" },
];

export function kindLabel(kind) {
  return KINDS.find((k) => k.id === kind)?.label ?? "Vocabulary";
}

// `ink` is the readable text color on top of that color.
export const COLORS = {
  red: { key: "red", name: "Red", hex: "#E0122F", ink: "#FFFCE3" },
  orange: { key: "orange", name: "Orange", hex: "#FF8A1F", ink: "#243E3C" },
  yellow: { key: "yellow", name: "Yellow", hex: "#FFE11A", ink: "#243E3C" },
  pink: { key: "pink", name: "Pink", hex: "#FFB3C7", ink: "#243E3C" },
  blue: { key: "blue", name: "Blue", hex: "#3F86C8", ink: "#FFFCE3" },
  teal: { key: "teal", name: "Teal", hex: "#2EC4B6", ink: "#243E3C" },
  green: { key: "green", name: "Green", hex: "#19E03B", ink: "#243E3C" },
  purple: { key: "purple", name: "Purple", hex: "#9B2FFF", ink: "#FFFCE3" },
};

export const KIND_COLORS = {
  vocabulary: ["red", "orange", "yellow", "pink"], // warm
  multiplication: ["blue", "teal", "green", "purple"], // cool
};

// The color a new card starts with: the first warm color for vocabulary, the
// first cool color for multiplication facts. Cards that have no color saved
// yet (older cards) count as this color too.
export function defaultColor(kind) {
  return KIND_COLORS[kind === "multiplication" ? "multiplication" : "vocabulary"][0];
}
