// The pick bar: one or two chosen places, always in reach.
// It sits between the picker and the facts and is sticky at both edges, so
// while you browse the flags it waits at the bottom of the screen, and while
// you read the facts it rides along at the top. Each slot shows the flag and
// name (tap to remove); the action button jumps to the facts or back to the
// flags, whichever is out of view.

const VIEW_GAP_PX = 12;

export function createFactsPickBar({ t, contentEl, pickerWrap, prefersReducedEffects }) {
  let barEl = null;
  let slotsEl = null;
  let actionBtn = null;
  let frame = 0;
  let mode = "down";
  let labels = { down: "", up: "" };

  function scrollToElement(element, gap = VIEW_GAP_PX) {
    if (!element) {
      return;
    }
    const barHeight = barEl && !barEl.hidden ? barEl.getBoundingClientRect().height : 0;
    const top = Math.max(0, window.scrollY + element.getBoundingClientRect().top - barHeight - gap);
    window.scrollTo({ top, behavior: prefersReducedEffects() ? "instant" : "smooth" });
  }

  function pickerIsAbove() {
    const rect = pickerWrap?.getBoundingClientRect();
    return Boolean(rect) && rect.bottom < 80;
  }

  function syncAction() {
    frame = 0;
    if (!barEl || barEl.hidden) {
      return;
    }
    mode = pickerIsAbove() ? "up" : "down";
    actionBtn.dataset.dir = mode;
    actionBtn.querySelector(".facts-pick-bar-action-label").textContent = labels[mode];
    actionBtn.querySelector(".facts-pick-bar-action-arrow").textContent = mode === "up" ? "↑" : "↓";
  }

  function ensure() {
    if (barEl || !contentEl?.parentElement) {
      return;
    }
    barEl = document.createElement("div");
    barEl.className = "facts-pick-bar";
    barEl.setAttribute("role", "region");
    barEl.hidden = true;

    slotsEl = document.createElement("div");
    slotsEl.className = "facts-pick-bar-slots";

    actionBtn = document.createElement("button");
    actionBtn.type = "button";
    actionBtn.className = "facts-pick-bar-action";
    actionBtn.innerHTML =
      '<span class="facts-pick-bar-action-label"></span><span class="facts-pick-bar-action-arrow" aria-hidden="true">↓</span>';
    actionBtn.addEventListener("click", () => {
      if (mode === "up") {
        scrollToElement(pickerWrap);
      } else {
        scrollToElement(contentEl);
      }
    });

    barEl.append(slotsEl, actionBtn);
    contentEl.parentElement.insertBefore(barEl, contentEl);

    const schedule = () => {
      if (!frame) {
        frame = requestAnimationFrame(syncAction);
      }
    };
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule, { passive: true });
  }

  function createSlot(pick, side) {
    if (!pick) {
      const empty = document.createElement("button");
      empty.type = "button";
      empty.className = `facts-pick-slot is-${side} is-empty`;
      empty.innerHTML = '<span class="facts-pick-slot-plus" aria-hidden="true">+</span>';
      const text = document.createElement("span");
      text.className = "facts-pick-slot-name";
      text.textContent = t("facts.picker.second");
      empty.appendChild(text);
      empty.addEventListener("click", () => scrollToElement(pickerWrap));
      return empty;
    }
    const slot = document.createElement("button");
    slot.type = "button";
    slot.className = `facts-pick-slot is-${side}`;
    slot.setAttribute("aria-label", t("facts.compare.remove", { name: pick.label }));
    slot.title = t("facts.compare.remove", { name: pick.label });
    if (pick.flag) {
      const flag = document.createElement("img");
      flag.className = "facts-pick-slot-flag";
      flag.src = pick.flag;
      flag.alt = "";
      flag.decoding = "async";
      slot.appendChild(flag);
    }
    const name = document.createElement("span");
    name.className = "facts-pick-slot-name";
    name.textContent = pick.label;
    const close = document.createElement("span");
    close.className = "facts-pick-slot-x";
    close.setAttribute("aria-hidden", "true");
    close.textContent = "×";
    slot.append(name, close);
    slot.addEventListener("click", pick.onRemove);
    return slot;
  }

  // picks: [{ label, flag, onRemove }] (0–2); hidden: e.g. in blind mode.
  function render({ picks, hidden = false, quiz = false }) {
    ensure();
    if (!barEl) {
      return;
    }
    barEl.hidden = hidden || !picks.length;
    if (barEl.hidden) {
      return;
    }
    barEl.setAttribute("aria-label", t("facts.compare.selection"));
    barEl.dataset.count = String(picks.length);
    const vs = document.createElement("span");
    vs.className = "facts-pick-bar-vs";
    vs.setAttribute("aria-hidden", "true");
    vs.textContent = t("facts.compare.vs");
    slotsEl.replaceChildren(createSlot(picks[0], "a"), vs, createSlot(picks[1], "b"));
    labels = {
      down: picks.length === 2
        ? (quiz ? t("facts.picker.toQuiz") : t("facts.picker.toCompare"))
        : t("facts.picker.toFacts"),
      up: t("facts.picker.toFlags"),
    };
    syncAction();
  }

  return { render, scrollToElement };
}
