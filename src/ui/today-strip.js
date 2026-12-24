// One quiet line above the round settings: right answers today, the days of
// this week, and the days in a row.
export function createTodayStrip({ root, translate, getLocaleTag }) {
  const count = root.querySelector(".today-count");
  const goal = root.querySelector(".today-goal");
  const label = root.querySelector(".today-label");
  const bar = root.querySelector(".today-bar");
  const week = root.querySelector(".today-week");
  const row = root.querySelector(".today-row-count");
  const rowLabel = root.querySelector(".today-row-label");

  return {
    render(state) {
      const locale = getLocaleTag();
      const share = Math.min(1, state.count / state.goal);
      const isDone = state.count >= state.goal;
      count.textContent = String(state.count);
      goal.textContent = isDone ? "✓" : `/${state.goal}`;
      label.textContent = translate("messages.today.label");
      bar.style.setProperty("--share", share.toFixed(3));
      root.classList.toggle("is-done", isDone);
      root.classList.toggle("is-on", state.row > 0);
      row.textContent = String(state.row);
      const form = new Intl.PluralRules(locale).select(state.row);
      const days = translate(`messages.today.days.${form === "one" || form === "few" ? form : "other"}`);
      rowLabel.textContent = days;
      root.setAttribute("aria-label", translate("messages.today.aria", { count: state.count, goal: state.goal, row: state.row, days }) + ` ${translate("messages.progress.open")}`);
      const short = new Intl.DateTimeFormat(locale, { weekday: "narrow" });
      week.replaceChildren(...state.week.map((day) => {
        const cell = document.createElement("span");
        cell.className = "today-day";
        cell.classList.toggle("is-today", day.isToday);
        cell.classList.toggle("is-future", day.isFuture);
        cell.classList.toggle("is-active", day.count > 0);
        cell.classList.toggle("is-full", day.count >= state.goal);
        cell.textContent = short.format(day.date).toUpperCase();
        return cell;
      }));
    },
  };
}
