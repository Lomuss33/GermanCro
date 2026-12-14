// The answer guide's Tip (left) and Skip (right) tabs sit in its top corners. Their widths
// change with the UI language and the skip counter, so measure them and hand
// the gap between them to CSS, where the answer note ("Red marks the first
// mistake.") is centred instead of reserving its own line in the foot.
export function initGuideTabGap(guide) {
  const leftTab = guide?.querySelector(".hint-btn");
  const rightTab = guide?.querySelector(".skip-action");
  if (!guide || !leftTab || !rightTab || typeof ResizeObserver === "undefined") {
    return;
  }

  let frame = 0;
  const measure = () => {
    frame = 0;
    const guideRect = guide.getBoundingClientRect();
    const leftRect = leftTab.getBoundingClientRect();
    const rightRect = rightTab.getBoundingClientRect();
    if (!guideRect.width || !leftRect.width || !rightRect.width) {
      return;
    }
    guide.style.setProperty("--guide-tab-left", `${Math.round(leftRect.right - guideRect.left)}px`);
    guide.style.setProperty("--guide-tab-right", `${Math.round(guideRect.right - rightRect.left)}px`);
    guide.style.setProperty("--guide-tab-height", `${Math.round(Math.max(leftRect.height, rightRect.height))}px`);
  };
  const schedule = () => {
    if (!frame) {
      frame = requestAnimationFrame(measure);
    }
  };

  const observer = new ResizeObserver(schedule);
  [guide, leftTab, rightTab].forEach((element) => observer.observe(element));
  measure();
}
