// The row under the answer field: choose between keyboard and letter tiles.
// With the keyboard it offers the letters many keyboards lack (ä, š …); with
// tiles it deals the letters of the next word, so nobody has to type.
import { getCorrectPrefixLength, isExactTypedMatch } from "./answer-analysis.js";
import { createTiles, getWordAt, nextTile, takeTile } from "./letter-tiles.js";
import { prefersReducedEffects } from "../ui/effects-preference.js";
import { buzz } from "../ui/haptics.js";

const SPECIAL_LETTERS = { de: ["ä", "ö", "ü", "ß"], en: [], hr: ["č", "ć", "đ", "š", "ž"] };
const HELP_AFTER = 3;

export function createAnswerTray({
  root, input, translate, getLanguage, getDifficulty, getMode, setMode, insertText, setAnswer, onStuck,
}) {
  const modes = root.querySelector(".tray-modes");
  const letters = root.querySelector(".tray-letters");
  const tilesEl = root.querySelector(".tray-tiles");
  let dealtFor = "";
  let tiles = [];
  let target = "";
  let typed = "";
  let misses = 0;

  function renderMode() {
    const mode = getMode();
    root.dataset.mode = mode;
    // No on-screen keyboard for tiles; a real keyboard still works.
    input.inputMode = mode === "tiles" ? "none" : "text";
    modes.setAttribute("aria-label", translate("messages.tray.aria"));
    modes.querySelectorAll("button").forEach((button) => {
      button.setAttribute("aria-pressed", String(button.dataset.mode === mode));
      button.querySelector(".tray-mode-label").textContent = translate(`messages.tray.${button.dataset.mode}`);
    });
    const special = SPECIAL_LETTERS[getLanguage()] || [];
    root.classList.toggle("has-letters", mode === "keys" && special.length > 0);
    if (letters.dataset.language !== getLanguage()) {
      letters.dataset.language = getLanguage();
      letters.replaceChildren(...special.map((letter) => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "tray-letter";
        button.textContent = letter;
        return button;
      }));
    }
    letters.hidden = mode !== "keys" || !special.length;
    tilesEl.hidden = mode !== "tiles";
  }

  function renderTiles() {
    if (getMode() !== "tiles" || !target) return;
    const prefix = getCorrectPrefixLength(target, typed);
    const done = isExactTypedMatch(target, typed);
    const word = getWordAt(target, Math.min(prefix, target.length - 1));
    const deal = [target, word.start, getDifficulty(), getLanguage()].join("|");
    if (deal !== dealtFor) {
      dealtFor = deal;
      tiles = createTiles(target, word.start, { language: getLanguage(), difficulty: getDifficulty() });
      tilesEl.classList.toggle("is-words", tiles.every((tile) => tile.text.length > 2) && tiles.length <= 3);
      tilesEl.replaceChildren(...tiles.map((tile, index) => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "tray-tile";
        button.style.setProperty("--i", index);
        button.textContent = tile.text;
        return button;
      }));
    }
    const wanted = nextTile(tiles, prefix);
    tiles.forEach((tile, index) => {
      const button = tilesEl.children[index];
      const used = done || (tile.end !== null && tile.end <= prefix);
      button.disabled = used;
      button.classList.toggle("is-used", used);
      button.classList.toggle("is-next", misses >= HELP_AFTER && tile === wanted);
    });
  }

  function tap(button) {
    const index = [...tilesEl.children].indexOf(button);
    const prefix = getCorrectPrefixLength(target, typed);
    const next = takeTile(tiles, tiles[index], target, prefix);
    if (next !== null) {
      buzz("tap");
      setAnswer(next);
      return;
    }
    misses += 1;
    buzz("wrong");
    if (!prefersReducedEffects()) {
      button.animate(
        [{ translate: "0" }, { translate: "-5px" }, { translate: "5px" }, { translate: "-3px" }, { translate: "0" }],
        { duration: 280, easing: "ease-out" },
      );
    }
    button.classList.add("is-wrong");
    window.setTimeout(() => button.classList.remove("is-wrong"), 420);
    // The third miss counts as a mistake and shows the way.
    if (misses === HELP_AFTER) onStuck();
    renderTiles();
  }

  // Keep the caret where it is: a press must not take the focus off the field.
  root.addEventListener("pointerdown", (event) => {
    if (event.target.closest(".tray-letter, .tray-tile")) event.preventDefault();
  });
  root.addEventListener("click", (event) => {
    const button = event.target.closest("button");
    if (!button) return;
    if (button.matches(".tray-letter")) {
      buzz("tap");
      insertText(button.textContent);
    } else if (button.matches(".tray-tile")) {
      tap(button);
    } else if (button.dataset.mode && button.dataset.mode !== getMode()) {
      buzz("tap");
      setMode(button.dataset.mode);
      renderMode();
      renderTiles();
      // The keyboard only comes and goes with the focus.
      input.blur();
      input.focus({ preventScroll: true });
    }
  });

  return {
    renderMode,
    refresh() { renderMode(); renderTiles(); },
    // Called with every redraw of the answer guide.
    update(nextTarget, nextTyped) {
      if (nextTarget !== target) {
        misses = 0;
        dealtFor = "";
      }
      target = nextTarget;
      typed = nextTyped;
      renderTiles();
    },
  };
}
