// The star that keeps a word in "My words". One look and one behaviour
// wherever a word is shown.
const ICON = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 2.6l2.9 6.1 6.6.9-4.8 4.6 1.2 6.7L12 17.7l-5.9 3.2 1.2-6.7L2.5 9.6l6.6-.9z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="miter"/></svg>';

export function markStar(button, isSaved, label) {
  button.setAttribute("aria-pressed", String(isSaved));
  button.setAttribute("aria-label", label);
  button.title = label;
}

export function createStar(className = "") {
  const button = document.createElement("button");
  button.type = "button";
  button.className = `star-btn ${className}`.trim();
  button.innerHTML = ICON;
  return button;
}
