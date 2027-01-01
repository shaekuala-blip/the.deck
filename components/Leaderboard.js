// rows: [{ name, display, isYou, key }], already sorted best-to-worst.
// `key` is optional but worth passing (an email works well): two people can
// share a name, and React needs something unique per row to keep them apart.
//
// Each place is its own sharp-cornered rectangle floating on the page. First
// place is gold; every other place is off-white.
export default function Leaderboard({ title, rows, emptyMessage }) {
  return (
    <div className="w-full max-w-xs">
      {title && <p className="text-xs text-off-white/80 mb-2 px-1">{title}</p>}
      {rows.length === 0 ? (
        <p className="text-sm text-off-white/80 px-1 py-2 text-center">
          {emptyMessage || "Nothing here yet."}
        </p>
      ) : (
        <ol className="flex flex-col gap-2">
          {rows.map((r, i) => (
            <li
              key={r.key ?? `${r.name}-${i}`}
              className={`flex items-center justify-between px-3 py-2 text-sm
                ${i === 0 ? "bg-gold text-gold-dark" : "bg-off-white text-green-dark"}
                ${i === 0 || r.isYou ? "font-medium" : ""}`}
            >
              <span>{i + 1}. {r.name}</span>
              <span>{r.display}</span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
