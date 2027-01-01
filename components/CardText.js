import katex from "katex";
import { textPieces } from "@/lib/displayText";

// Card text with math drawn properly ($\frac{1}{2}$ shows as a fraction),
// subscripts (x_1 shows as x with a small 1 below the line) and "*" shown as
// "times". Use this anywhere card text is shown to a person. The KaTeX
// stylesheet is loaded once in app/layout.js.
export default function CardText({ text }) {
  return (
    <>
      {textPieces(text).map((p, i) => {
        if (p.math !== undefined) {
          const html = katex.renderToString(p.math, { throwOnError: false, strict: "ignore" });
          return <span key={i} dangerouslySetInnerHTML={{ __html: html }} />;
        }
        return p.sub !== undefined ? <sub key={i}>{p.sub}</sub> : <span key={i}>{p.text}</span>;
      })}
    </>
  );
}
