/* Reads every visible text on paper and reports contrast under 4.5:1 (3:1 for large text), and buttons nobody can name.
   Runs in the page. Gradients count with the stop that gives the least contrast. */
export function auditText() {
  const canvas = new OffscreenCanvas(1, 1).getContext("2d", { willReadFrequently: true });
  const rgba = (css) => {
    canvas.clearRect(0, 0, 1, 1);
    canvas.fillStyle = css;
    canvas.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = canvas.getImageData(0, 0, 1, 1).data;
    return [r, g, b, a / 255];
  };
  const over = (top, under) => [0, 1, 2].map((i) => top[i] * top[3] + under[i] * (1 - top[3])).concat(1);
  const light = (c) => {
    const [r, g, b] = c.slice(0, 3).map((v) => {
      v /= 255;
      return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const contrast = (a, b) => {
    const [hi, lo] = [light(a), light(b)].sort((x, y) => y - x);
    return (hi + 0.05) / (lo + 0.05);
  };
  const PAPER = [228, 207, 162, 1];
  // every colour the ground under an element can take
  const grounds = (el, root) => {
    const chain = [];
    for (let p = el; p && p !== root.parentElement; p = p.parentElement) chain.unshift(p);
    let list = [PAPER];
    for (const p of chain) {
      if (p === root && !p.matches(".card")) continue;
      const st = getComputedStyle(p),
        color = rgba(st.backgroundColor);
      if (color[3]) list = list.map((g) => over(color, g));
      const stops = st.backgroundImage.includes("gradient")
        ? st.backgroundImage.match(/(?:rgba?|oklab|oklch|color)\([^()]*\)/g) || []
        : [];
      if (stops.length) list = list.flatMap((g) => stops.map((s) => over(rgba(s), g)));
      list = list.slice(0, 24);
    }
    return list;
  };
  const findings = new Set();
  for (const root of document.querySelectorAll(
    ".screen:not([hidden]) .paper, .screen.paper:not([hidden]), .dialog.paper",
  )) {
    if (!root.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) continue;
    const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    while (walk.nextNode()) {
      const text = walk.currentNode.data.trim(),
        el = walk.currentNode.parentElement;
      if (!text || el.closest("[disabled],[aria-disabled=true],svg,option")) continue;
      if (!el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) continue;
      const st = getComputedStyle(el),
        size = parseFloat(st.fontSize),
        large = size >= 24 || (size >= 18.6 && +st.fontWeight >= 700);
      let alpha = 1;
      for (let p = el; p && p !== root; p = p.parentElement) alpha *= +getComputedStyle(p).opacity;
      const ink = rgba(st.color);
      ink[3] *= alpha;
      const worst = Math.min(...grounds(el, root).map((g) => contrast(over(ink, g), g)));
      if (worst < (large ? 3 : 4.5) - 0.05)
        findings.add(`contrast ${worst.toFixed(1)} on "${text.slice(0, 28)}" (${el.className || el.tagName})`);
    }
  }
  for (const b of document.querySelectorAll(".screen:not([hidden]) button, #hud button")) {
    if (!b.checkVisibility()) continue;
    if (!(b.getAttribute("aria-label") || b.getAttribute("title") || b.textContent.trim()))
      findings.add(`button without a name: #${b.id || b.className}`);
  }
  return [...findings];
}
