import { textPieces } from "@/lib/displayText";

// Card text with subscripts drawn properly (x_1 shows as x with a small 1
// below the line) and "*" shown as "times". Use this anywhere card text is
// shown to a person.
export default function CardText({ text }) {
  return (
    <>
      {textPieces(text).map((p, i) =>
        p.sub !== undefined ? <sub key={i}>{p.sub}</sub> : <span key={i}>{p.text}</span>
      )}
    </>
  );
}
