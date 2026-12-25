"""Builds docs/genhacks-paste.txt (+ public copy) from docs/DEVPOST-genhacks.md.
Run from the repo root after any write-up change: python3 docs/gallery/genhacks-cover/make-paste.py"""
import re, shutil

TAGLINE = ("120 school documents print a rule that appears to conflict with state law. AI finds them for parents but "
           "can't publish alone: code checks every quote, then drafts a note to the school.")
assert len(TAGLINE) <= 200, len(TAGLINE)

GALLERY = [
    ("card-00-genhacks-cover.png", "I pulled the text from 2,082 school documents, most of them handbooks. 120 print a rule that appears to conflict with state law."),
    ("card-01.png", "Charles F. Brown Elementary, page 19, read from the school's own file, beside the exact words of California Education Code § 49056."),
    ("card-15-result.png", "Plain AI found 40 of 44 conflicts, By the Book 28. Flags right: 45 of 74 vs. 28 of 28, but By the Book's had already passed two AI readers."),
    ("card-16-bar.png", "Oklahoma: 7 of 7 right, not passed. The hidden test needs 10 calls both AI keys decided. Minnesota passed, just at the minimum."),
    ("card-13.png", "A Chrome extension checks the handbook open in your tab, shows the passage, page and law, and drafts the note."),
    ("card-03.png", "By the Book fills in a short note you can send, with the quote, the page, the law and a link. I don't send anything."),
    ("card-05.png", "Paste any handbook link and it gets checked live in about a minute."),
    ("card-07.png", "Search picks passages, Claude Haiku fills a form, and code checks every answer. Can't tell is never a clear finding."),
    ("card-14.png", "How the AI works: every passage it decided is counted. CA and IL shown. Defiance got 8 of 8, below its 10-call minimum. See /judges."),
    ("card-04.png", "Search about 2,000 school documents by school, district or city."),
    ("card-06.png", "Ask in plain words, and the answer only quotes handbook text that was actually read."),
    ("card-09.png", "Written vs. real: of 45 CA schools whose handbook lists defiance suspension, 9 reported one. That doesn't prove the handbook caused it."),
    ("card-10.png", "Look through every finding or download the rows (872 findings at 572 schools, CSV)."),
    ("card-11.png", "Text pulled from 2,082 documents in four states (CA 1,291 / 76, IL 388 / 30, MN 296 / 9, OK 107 / 5). Map shown: California."),
    ("card-12.png", "Cassie Creswell, Illinois Families for Public Schools, quoted with her written permission (Nov 30, 2026)."),
]
for _, cap in GALLERY:
    assert len(cap) <= 140, cap

src = open("docs/DEVPOST-genhacks.md", encoding="utf-8").read()
story = re.sub(r"<!--.*?-->\n?", "", src, flags=re.S)
story = re.sub(r"^# By the Book — GenHacks\n+", "", story.lstrip("\n"))
story = re.sub(r"\n{3,}", "\n\n", story).strip() + "\n"

gallery = "\n".join(f"{i}. {f} — {c}" for i, (f, c) in enumerate(GALLERY, 1))
out = f"""GenHacks — By the Book — project text (built by docs/gallery/genhacks-cover/make-paste.py)
Source of the story: docs/DEVPOST-genhacks.md (HTML comments and the title removed).

===== PROJECT NAME =====
By the Book

===== TAGLINE / ELEVATOR PITCH ({len(TAGLINE)} of 200 characters) =====
{TAGLINE}

===== TRACK (Additional info -> "Sponsor / Special Prizes" dropdown) =====
AI, Agentic Systems, Cybersecurity, and Dev Tools   (the one prize the write-up names in line 1)

===== BUILT WITH (one tag each) =====
typescript, next.js, react, tailwindcss, shadcn-ui, zod, anthropic, claude, z3, pdf.js, vitest, playwright, vercel, upstash, redis

===== TRY IT OUT LINKS =====
https://getbythebook.vercel.app/
https://getbythebook.vercel.app/judges
https://github.com/Vedu-2011/by-the-book-public

===== VIDEO (YouTube or Vimeo, 3:00 max, embedding ON) =====
https://youtu.be/6a_2_iqjd9c

===== GALLERY (15 images; caption after the dash) =====
{gallery}
Cover / thumbnail (if asked): card-00-genhacks-cover.png

===== ABOUT THE PROJECT =====
{story}"""
open("docs/genhacks-paste.txt", "w", encoding="utf-8").write(out)
shutil.copy("docs/genhacks-paste.txt", "public/devpost-gallery/genhacks-paste.txt")
print("tagline", len(TAGLINE), "chars · story", len(story), "chars · gallery", len(GALLERY))
