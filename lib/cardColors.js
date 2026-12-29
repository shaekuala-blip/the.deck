// The color-coding used when organizing a deck. Vocabulary cards use four
// warm colors, multiplication facts use four cool ones. Cards that share a
// color are drawn together in the matching game.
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
  red: { key: "red", name: "Red", hex: "#D1002F", ink: "#FFFCE3" },
  orange: { key: "orange", name: "Orange", hex: "#FF8A1F", ink: "#243E3C" },
  yellow: { key: "yellow", name: "Yellow", hex: "#FED10A", ink: "#243E3C" },
  pink: { key: "pink", name: "Pink", hex: "#FF8BA5", ink: "#243E3C" },
  blue: { key: "blue", name: "Blue", hex: "#7EA0FF", ink: "#243E3C" },
  teal: { key: "teal", name: "Teal", hex: "#2EC4B6", ink: "#243E3C" },
  green: { key: "green", name: "Green", hex: "#8AFF87", ink: "#243E3C" },
  purple: { key: "purple", name: "Purple", hex: "#B388FF", ink: "#243E3C" },
};

export const KIND_COLORS = {
  vocabulary: ["red", "orange", "yellow", "pink"], // warm
  multiplication: ["blue", "teal", "green", "purple"], // cool
};
