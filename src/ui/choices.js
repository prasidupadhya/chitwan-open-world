// Settings you choose with a row of buttons. The <select> in the page stays what the game reads and writes; the buttons are how it looks.

/** Shows every setting as it is now. Call it after a value was changed by the game. */
export function showChoices(root = document) {
  for (const row of root.querySelectorAll(".seg")) {
    const { select, say } = row;
    [...row.children].forEach((b, i) => {
      b.setAttribute("aria-checked", i === select.selectedIndex);
      b.tabIndex = i === select.selectedIndex ? 0 : -1;
    });
    say.textContent = select.selectedOptions[0]?.dataset.say || "";
  }
  for (const input of root.querySelectorAll('input[type="range"]')) fill(input);
}

const fill = (input) =>
  input.style.setProperty("--full", `${((input.value - input.min) / (input.max - input.min)) * 100}%`);

/** Once: gives every <select> its buttons, and every group of tabs its pages. */
export function makeChoices(root) {
  for (const select of root.querySelectorAll("select")) {
    const row = document.createElement("div"),
      say = document.createElement("p");
    row.className = `seg ${select.className}`;
    row.setAttribute("role", "radiogroup");
    row.setAttribute("aria-label", root.querySelector(`label[for="${select.id}"]`).textContent);
    say.className = "says";
    Object.assign(row, { select, say });
    const choose = (i) => {
      const n = select.options.length;
      select.selectedIndex = (i + n) % n;
      select.dispatchEvent(new Event("change"));
      showChoices(root);
    };
    row.append(
      ...[...select.options].map((option, i) => {
        const b = document.createElement("button");
        b.type = "button";
        b.setAttribute("role", "radio");
        b.textContent = option.textContent.trim();
        b.onclick = () => choose(i);
        return b;
      }),
    );
    row.onkeydown = (e) => {
      const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      if (!d) return;
      e.preventDefault();
      choose(select.selectedIndex + d);
      row.children[select.selectedIndex].focus();
    };
    select.hidden = true;
    select.after(row, say);
  }
  for (const input of root.querySelectorAll('input[type="range"]')) input.addEventListener("input", () => fill(input));
  const tabs = [...root.querySelectorAll('[role="tab"]')],
    open = (tab) => {
      for (const t of tabs) {
        t.setAttribute("aria-selected", t === tab);
        document.getElementById(t.getAttribute("aria-controls")).hidden = t !== tab;
      }
    };
  for (const tab of tabs) tab.onclick = () => open(tab);
  showChoices(root);
}
