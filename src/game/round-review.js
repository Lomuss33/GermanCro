// After a round: the words that were in it. Missed ones come first, each can
// be heard again, and the missed ones can be practised at once.
import { createStar, markStar } from "../ui/star-button.js";

export function orderReview(cards, missed) {
  return [...cards.filter((card) => missed.has(card)), ...cards.filter((card) => !missed.has(card))];
}

const SHOWN = 6;

export function renderRoundReview(root, { cards, missed, language, languages, getValue, canSpeak, speak, isSaved, toggleSaved, translate }) {
  const title = root.querySelector(".round-review-title");
  const list = root.querySelector(".round-review-list");
  const more = root.querySelector(".round-review-more");
  const ordered = orderReview(cards, missed);
  // Every missed word is shown; the rest waits behind a button if it is long.
  const visible = Math.max(SHOWN, missed.size);
  root.hidden = !ordered.length;
  title.textContent = translate("messages.review.title");
  list.replaceChildren(...ordered.map((card, index) => {
    const isMissed = missed.has(card);
    const word = getValue(card, language);
    const item = document.createElement("li");
    item.className = `round-review-item ${isMissed ? "is-missed" : "is-right"}`;
    item.hidden = index >= visible;
    const mark = document.createElement("span");
    mark.className = "round-review-mark";
    mark.setAttribute("role", "img");
    mark.setAttribute("aria-label", translate(isMissed ? "messages.review.missed" : "messages.legend.correct"));
    mark.textContent = isMissed ? "✕" : "✓";
    const text = document.createElement("span");
    text.className = "round-review-text";
    const main = document.createElement("strong");
    main.lang = language;
    main.textContent = word;
    const meaning = document.createElement("span");
    languages.forEach((code, place) => {
      const part = document.createElement("span");
      part.lang = code;
      part.textContent = getValue(card, code);
      meaning.append(place ? " · " : "", part);
    });
    text.append(main, meaning);
    item.append(mark, text);
    if (canSpeak) {
      const listen = document.createElement("button");
      listen.type = "button";
      listen.className = "listen-btn";
      listen.setAttribute("aria-label", translate("messages.actions.listenTo", { word }));
      listen.append(speakerIcon());
      listen.addEventListener("click", () => speak(word));
      item.append(listen);
    }
    const star = createStar();
    const showStar = () => markStar(star, isSaved(card), `${translate(`messages.saved.${isSaved(card) ? "remove" : "add"}`)}: ${word}`);
    star.addEventListener("click", () => { toggleSaved(card); showStar(); });
    showStar();
    item.append(star);
    return item;
  }));
  const rest = ordered.length - visible;
  more.hidden = rest <= 0;
  more.textContent = translate("messages.review.more", { count: rest });
  more.onclick = () => {
    list.querySelectorAll("[hidden]").forEach((item) => { item.hidden = false; });
    more.hidden = true;
  };
}

export function speakerIcon() {
  const template = document.createElement("template");
  template.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="square"><path d="M4 9.5v5h3.6L12.5 19V5L7.6 9.5z" fill="currentColor" stroke-linejoin="miter"/><path class="speaker-wave" d="M16 9a4.2 4.2 0 0 1 0 6"/><path class="speaker-wave" d="M18.7 6.2a8.2 8.2 0 0 1 0 11.6"/></svg>';
  return template.content.firstChild;
}
