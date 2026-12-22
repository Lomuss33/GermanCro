// Shrink texts step by step until each fits its box. All texts of a call take
// their steps together: every round first measures everything and then writes
// everything, so the browser lays the page out once per step instead of once
// per step and text.
export function fitTexts(items) {
  let open = items;
  while (open.length) {
    open = open.filter((item) => item.size > item.min && item.overflows());
    open.forEach((item) => {
      item.size -= item.step;
      item.element.style.fontSize = `${item.size}px`;
    });
  }
}
