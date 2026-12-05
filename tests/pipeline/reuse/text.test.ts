import { describe, expect, it } from "vitest";
import { alignWords, fiveGrams, isCloseSentenceMatch, maskContactDetails, normalizedWords, splitSentences, tokenize } from "@/pipeline/reuse/text";

describe("reuse text normalization", () => {
  it("masks e-mail and phone formats before reuse publication", () => {
    expect(maskContactDetails("Write to school.office@example.org or call (415) 555-0134; 415.555.0199, +1 212-555-0110, and 8005550123."))
      .toBe("Write to [e-mail] or call [phone]; [phone], [phone], and [phone].");
    expect(maskContactDetails("Springfield: (217)\n785-5100."))
      .toBe("Springfield: [phone].");
    expect(normalizedWords(maskContactDetails("Contact school.office@example.org or (415) 555-0134.")))
      .toBe("contact e mail or phone");
  });
  it("normalizes case, quote entities, spacing and line-break hyphens", () => {
    expect(normalizedWords("A TEACHER may re-\nstrict ‘student&rsquo;s’ recess."))
      .toBe("a teacher may restrict student's recess");
  });

  it("splits sentences while preserving the wording", () => {
    expect(splitSentences("Keep recess. Do not use it as punishment!"))
      .toEqual(["Keep recess.", "Do not use it as punishment!"]);
  });

  it("creates five-word runs from the normalized word sequence", () => {
    expect(fiveGrams(tokenize("A teacher may restrict recess for discipline.")))
      .toEqual(["a\u001fteacher\u001fmay\u001frestrict\u001frecess", "teacher\u001fmay\u001frestrict\u001frecess\u001ffor", "may\u001frestrict\u001frecess\u001ffor\u001fdiscipline"]);
  });
});

describe("reuse sentence alignment", () => {
  it("scores close word-level variants and keeps the alignment span", () => {
    const a = tokenize("Teachers may restrict recess when a student is an immediate threat to their own or another pupil's safety.");
    const b = tokenize("Staff may restrict recess when a student is an immediate threat to their own or another student's safety.");
    const result = alignWords(a, b);
    expect(result.longestExactRun).toBeGreaterThanOrEqual(5);
    expect(isCloseSentenceMatch(result)).toBe(true);
  });

  it("rejects a five-word fragment that covers too little of a sentence", () => {
    const result = alignWords(
      tokenize("A student may not be excluded from participating in classroom activities for minor behavior."),
      tokenize("A student may not be excluded from participating in an assembly because of unrelated attendance concerns."),
    );
    expect(result.longestExactRun).toBeGreaterThanOrEqual(5);
    expect(isCloseSentenceMatch(result)).toBe(false);
  });

  it("keeps a long truncated sentence match when the shorter side is nearly fully aligned", () => {
    const result = alignWords(
      tokenize("The student handbook outlines the school discipline policy and explains that a teacher may restrict recess for repeated unsafe conduct during the school day when other steps have failed."),
      tokenize("A teacher may restrict recess for repeated unsafe conduct during the school day."),
    );
    expect(result.normalizedScore).toBeLessThan(0.72);
    expect(result.matchedWords).toBeGreaterThanOrEqual(8);
    expect(result.shorterCoverage).toBe(1);
    expect(isCloseSentenceMatch(result)).toBe(true);
  });
});
