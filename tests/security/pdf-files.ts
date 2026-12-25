// Small made-up PDF files for the security tests. No real handbook, name or address in any of them.
import { deflateSync } from "node:zlib";

type Part = string | Buffer;

function pdf(objects: Part[]): Uint8Array {
  const chunks: Buffer[] = [Buffer.from("%PDF-1.7\n")];
  let length = chunks[0].length;
  const offsets = objects.map((body, index) => {
    const at = length;
    const chunk = Buffer.concat([Buffer.from(`${index + 1} 0 obj\n`), Buffer.from(body as string), Buffer.from("\nendobj\n")]);
    chunks.push(chunk);
    length += chunk.length;
    return at;
  });
  const rows = offsets.map((at) => `${String(at).padStart(10, "0")} 00000 n \n`).join("");
  chunks.push(Buffer.from(`xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${rows}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${length}\n%%EOF`));
  return new Uint8Array(Buffer.concat(chunks));
}

const stream = (dictionary: string, data: Buffer) =>
  Buffer.concat([Buffer.from(`<< ${dictionary} /Length ${data.length} >>\nstream\n`), data, Buffer.from("\nendstream")]);

const FONT = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>";
const FONTS = "/Font << /F1 5 0 R >>";
const onePage = (resources: string) => [
  "<< /Type /Catalog /Pages 2 0 R >>",
  "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
  `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 600 800] /Resources << ${resources} >> /Contents 4 0 R >>`,
];

/** An ordinary one-page handbook. */
export function plainPdf(lines: string[]): Uint8Array {
  const text = lines.map((line, i) => `BT /F1 12 Tf 40 ${760 - i * 20} Td (${line}) Tj ET`).join("\n");
  return pdf([...onePage(FONTS), stream("", Buffer.from(text)), FONT]);
}

/** Each form draws the next one twice, so a file of a few kilobytes asks for 2^depth pieces of text. */
export function nestedFormsPdf(depth: number): Uint8Array {
  const forms = Array.from({ length: depth }, (_, i) => {
    const last = i === depth - 1;
    const next = last ? "" : `/XObject << /X ${7 + i} 0 R >>`;
    return stream(`/Type /XObject /Subtype /Form /BBox [0 0 600 800] /Resources << ${FONTS} ${next} >>`, Buffer.from(last ? "BT /F1 12 Tf (recess) Tj ET" : "/X Do /X Do"));
  });
  return pdf([...onePage(`${FONTS} /XObject << /X 6 0 R >>`), stream("", Buffer.from("/X Do")), FONT, ...forms]);
}

/** A page whose data is `megabytes` long once it is unpacked. */
export function unpackingPdf(megabytes: number): Uint8Array {
  return pdf([...onePage(FONTS), stream("/Filter /FlateDecode", deflateSync(Buffer.alloc(megabytes * 1_000_000, " "), { level: 9 })), FONT]);
}
