# By the Book Chrome extension (new, Dec 20, 2026)

Open a school handbook (a PDF or the school's handbook page), click the By the Book button in Chrome, and press
**Check this handbook**. The extension sends that tab's link to the same live check the site uses
(`POST https://getbythebook.vercel.app/api/check`) and shows any sentence that appears to conflict with a California law
we check: the exact quote, its page, a link to that page of the school's file, the day it was read, and the law with its
link. Each finding has the site's **Draft a note to the school** with **Copy the note** and **Open in email**, word for word
the note on the site's school pages. The extension never sends anything to a school.

![A handbook with one clear match](screenshots/extension/1-match.png)

## Install (4 steps)

1. Download [`extension/by-the-book-extension.zip`](../extension/by-the-book-extension.zip) and unzip it
   (or use the `extension/dist` folder from this repo).
2. In Chrome, open `chrome://extensions` and turn on **Developer mode** (top right).
3. Click **Load unpacked** and pick the unzipped folder (the one with `manifest.json` in it).
4. Pin **By the Book** from the puzzle-piece menu, open a handbook, and click it.

Not on the Chrome Web Store yet: publishing needs Vedhanth's developer account.

## Privacy (3 lines)

- Only the open tab's link is sent, once, and only when you press the button. Nothing is sent before that.
- Permissions: `activeTab` (the tab you clicked on, at that moment) and one host, `getbythebook.vercel.app`. No content
  scripts, no background worker, no access to other sites.
- The extension stores nothing: no history, no storage, no cookies, no tracking. The site's check does not keep the link
  either; for its daily limit it keeps a scrambled code of the visitor's internet address for up to 2 days. The whole
  policy is at https://getbythebook.vercel.app/privacy.

## What it checks

- The same rules as `/check`: California law only (the popup says so). A handbook from another state gets
  "Nothing found for the laws we check", which is not a clean bill of health.
- A handbook already in the statewide read is answered from the published results at once (no AI, no daily limit).
  Any other link is read live, like `/check`: the first 80 pages, 3 checks per person per day, 100 per day in total,
  and the site's spending cap.
- Answers:
  - **"1 passage appears to conflict with California law"** with the quote, page and law (and "might conflict" for a
    possible match only).
  - **"Nothing found for the laws we check"** with "That doesn't prove the handbook follows every law".
  - **"Can't tell"**: the tab is not a web page, the file is on your computer, the link is not a handbook (an image, a
    login page), the PDF is a scan with no text, the site blocked the visit, or the daily limit was reached. The popup
    shows the site's own explanation for each.

## Limits

- It checks the tab's **link**, not what is on your screen. A handbook behind a login, or a file opened from your
  computer (`file://`), can't be checked from the extension: upload the PDF on [/check](https://getbythebook.vercel.app/check).
- Word files and Google Docs app pages are not read (same as `/check`).
- English only for now (the site has Spanish).
- The popup does not know the school's name, so the note says "I was reading the handbook, "<title>"" with the tab's
  title; the rest of the note is the site's text.

## How it is built

- `extension/src/check-client.ts`: the logic with no Chrome calls (which tabs can be sent, reading the check's stream of
  JSON lines, turning it into the popup's words). All wording comes from `messages/en.json` (`check.*`, `note.*`), and
  "Open in email" uses the site's `lib/ui/note-mailto.ts`, so the popup and the site never drift apart.
- `extension/src/popup.ts`, `popup.html`, `popup.css`: the popup, in the site's colors and fonts (Archivo, Literata).
- `extension/manifest.json`: Manifest V3. The content security policy lets the popup connect only to the site.
- `node extension/build.mjs` bundles it with esbuild into `extension/dist/` and makes the zip.
- No server change: an extension with host permission for the site is allowed to call it directly, so `/api/check`
  keeps its rate limit and spending cap exactly as they were.

## Tests

- `tests/extension/check-client.test.ts` (vitest, no network): tab links, the stream reader (split chunks, errors before
  and inside the stream, network failure), every answer, the note matching the site's `note.body` word for word, no
  banned words, and the manifest asking only for `activeTab` + the one host with no content scripts or storage.
- `node extension/e2e.mjs --shots docs/screenshots/extension` loads the built extension unpacked in Chromium and checks,
  against production: the sample "clear match" handbook (finding, page 19, law link, not-legal-advice line, note,
  Copy → "Copied."), the sample "nothing found" handbook, a non-handbook link ("Can't tell"), and a browser page
  (never sent). It opens the popup page as `popup.html?url=<link>` because a test can't click Chrome's toolbar; after
  the link is read, the code path is the same. The screenshots place the real popup over a plain stand-in for a PDF
  tab (blank bars, no school content).

![The note, copied](screenshots/extension/2-note.png)
![Can't tell](screenshots/extension/3-cant-tell.png)
