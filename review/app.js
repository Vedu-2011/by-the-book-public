const ANSWERS = ["conflict", "no conflict", "cannot tell"];
const elements = Object.fromEntries(["position", "answered", "progress", "state", "grade-year", "title", "question", "passage", "page", "source-link", "law-link", "law-text", "note", "saved-status", "error", "previous", "next"].map((id) => [id, document.getElementById(id)]));
let cards = [];
let labels = {};
let index = 0;
let saving = false;

async function request(path, options) {
  const response = await fetch(path, options);
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Could not load the review.");
  return data;
}
function current() { return cards[index]; }
function setText(id, value) { elements[id].textContent = value; }
function render() {
  const card = current();
  if (!card) return;
  setText("position", `${index + 1} of ${cards.length}`);
  setText("answered", `${Object.keys(labels).length} answered`);
  elements.progress.max = cards.length;
  elements.progress.value = Object.keys(labels).length;
  setText("state", card.state);
  setText("grade-year", [card.grades, card.schoolYear].filter(Boolean).join(" · "));
  setText("title", card.title); setText("question", card.question); setText("passage", card.passage); setText("page", String(card.page));
  elements["source-link"].href = card.sourcePageUrl; elements["law-link"].href = card.lawUrl;
  setText("law-link", card.lawCitation); setText("law-text", card.lawText);
  elements.note.value = labels[card.id]?.note || "";
  document.querySelectorAll("[data-answer]").forEach((button) => {
    const selected = labels[card.id]?.answer === button.dataset.answer;
    button.classList.toggle("selected", selected); button.setAttribute("aria-pressed", String(selected));
  });
  elements.previous.disabled = index === 0;
  elements.next.textContent = index === cards.length - 1 ? "Finish" : "Next →";
  localStorage.setItem("person-review-last-card", card.id);
}
async function save(answer, card = current()) {
  if (!answer) return false;
  saving = true; elements["saved-status"].textContent = "Saving…"; elements.error.textContent = "";
  document.querySelectorAll("[data-answer]").forEach((button) => { button.disabled = true; });
  try {
    const note = elements.note.value;
    await request("/api/labels", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: card.id, answer, note }) });
    labels[card.id] = { answer, note };
    elements["saved-status"].textContent = "Saved on this computer";
    setText("answered", `${Object.keys(labels).length} answered`); elements.progress.value = Object.keys(labels).length;
    return true;
  } catch (error) { elements.error.textContent = error.message; elements["saved-status"].textContent = "Not saved"; return false; }
  finally { saving = false; document.querySelectorAll("[data-answer]").forEach((button) => { button.disabled = false; }); }
}

async function answerCurrent(answer) {
  if (saving) return false;
  const card = current();
  const saved = await save(answer, card);
  if (saved && current().id === card.id && index < cards.length - 1) { index += 1; render(); }
  return saved;
}
document.querySelectorAll("[data-answer]").forEach((button) => button.addEventListener("click", () => answerCurrent(button.dataset.answer)));
async function saveCurrentNote() {
  if (saving) return false;
  const card = current();
  const saved = labels[card.id];
  if (saved && saved.note !== elements.note.value) return save(saved.answer, card);
  if (!saved && elements.note.value) setText("saved-status", "Your note saves with an answer.");
  return true;
}
elements.previous.addEventListener("click", async () => {
  if (index > 0 && await saveCurrentNote()) { index -= 1; render(); }
});
elements.next.addEventListener("click", async () => {
  if (!await saveCurrentNote()) return;
  if (index < cards.length - 1) { index += 1; render(); } else setText("saved-status", "Review complete — your answers are saved.");
});
document.addEventListener("keydown", (event) => {
  if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement || event.target instanceof HTMLSelectElement || event.metaKey || event.ctrlKey || event.altKey || saving) return;
  const answer = ANSWERS[Number(event.key) - 1];
  if (answer) answerCurrent(answer);
  else if (event.key === "ArrowLeft") elements.previous.click(); else if (event.key === "ArrowRight") elements.next.click();
});
(async () => {
  try {
    [cards, labels] = await Promise.all([request("/api/cards"), request("/api/labels")]);
    const last = localStorage.getItem("person-review-last-card");
    const savedIndex = cards.findIndex((card) => card.id === last);
    if (savedIndex >= 0) index = savedIndex;
    else { const firstUnanswered = cards.findIndex((card) => !labels[card.id]); index = firstUnanswered >= 0 ? firstUnanswered : 0; }
    render(); setText("saved-status", "Ready · each answer saves right away");
  } catch (error) { elements.error.textContent = error.message; setText("saved-status", "Could not load cards"); }
})();
