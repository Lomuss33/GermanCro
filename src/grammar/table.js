// A grammar table: a real table in a box that scrolls sideways when the
// columns do not fit. The first column (the person, the case …) stays put.
function row(cells, headerCount) {
  const tr = document.createElement("tr");
  cells.forEach((text, index) => {
    const cell = document.createElement(index < headerCount ? "th" : "td");
    if (index < headerCount) cell.scope = headerCount > 1 ? "col" : "row";
    cell.textContent = String(text ?? "");
    tr.append(cell);
  });
  return tr;
}

export function createGrammarTable({ title = "", columns = [], rows = [] }) {
  const wrap = document.createElement("div");
  wrap.className = "grammar-table-wrap";
  const table = document.createElement("table");
  table.className = `grammar-table${columns.length <= 3 ? " is-narrow" : ""}`;
  table.setAttribute("aria-label", title);
  const head = document.createElement("thead");
  head.append(row(columns, Math.max(2, columns.length)));
  const body = document.createElement("tbody");
  body.append(...rows.map((cells) => row(cells, 1)));
  table.append(head, body);
  wrap.append(table);
  return wrap;
}
