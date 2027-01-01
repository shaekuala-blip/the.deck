import Leaderboard from "@/components/Leaderboard";

// The duel ladder with its one line of explanation above it. The page decides
// where it goes (see SIDE_COLUMN in lib/styles.js). The list scrolls if the
// ladder is longer than the screen.
export default function DuelLadderPanel({ rows, emptyMessage }) {
  return (
    <div className="flex flex-col gap-3 w-full">
      <p className="text-lg text-off-white leading-snug">Beat someone above you to take their spot</p>
      <div className="max-h-[45dvh] overflow-y-auto">
        <Leaderboard rows={rows} emptyMessage={emptyMessage} />
      </div>
    </div>
  );
}
