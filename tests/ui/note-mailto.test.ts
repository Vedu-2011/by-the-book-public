import { describe, expect, it } from "vitest";
import { buildMailto, noteAnchorId } from "@/lib/ui/note-mailto";
import en from "@/messages/en.json";
import es from "@/messages/es.json";

function parse(link: string) {
  const [, query] = link.split("mailto:?");
  const p = new URLSearchParams(query);
  return { subject: p.get("subject") ?? "", body: p.get("body") ?? "" };
}

describe("buildMailto", () => {
  it("fills no address and round-trips accents, quotes and ampersands", () => {
    const body = "Hola:\n\n«Los niños & niñas — 50% “sí”»\n\nGracias.";
    const link = buildMailto("Pregunta: ¿ñ?", body);
    expect(link.startsWith("mailto:?subject=")).toBe(true);
    const out = parse(link);
    expect(out.subject).toBe("Pregunta: ¿ñ?");
    expect(out.body).toBe(body.replace(/\n/g, "\r\n"));
  });

  it("keeps links short enough for mail apps and says when it cut the text", () => {
    const link = buildMailto("s", "word ".repeat(2000));
    expect(link.length).toBeLessThanOrEqual(1900);
    expect(parse(link).body.endsWith("…")).toBe(true);
  });

  it("has English and Spanish button words and a subject with the title", () => {
    for (const m of [en, es]) {
      expect(m.note.draft.length).toBeGreaterThan(3);
      expect(m.note.email.length).toBeGreaterThan(3);
      expect(m.note.subject).toContain("{title}");
    }
  });

  it("makes safe anchors", () => {
    expect(noteAnchorId("a b/c:1")).toBe("note-a-b-c-1");
  });

  it("note bodies say 'appears to conflict' style wording, never 'illegal'", () => {
    expect(en.note.body).toContain("appears to conflict");
    expect(es.note.body).toContain("parece estar en conflicto");
    expect(en.note.body + es.note.body).not.toMatch(/illegal|violat|ilegal|viola/i);
  });
});
