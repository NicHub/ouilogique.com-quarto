(() => {
  const diagram = document.getElementById("unicode-repr");
  const modes = {
    schema: "Schématique",
    log: "Logarithmique",
    lin: "Linéaire",
  };
  const selected = new URLSearchParams(location.search).get("echelle");
  const initialMode = Object.hasOwn(modes, selected) ? selected : "schema";
  const limit = 0x110000;
  const colors = ["#c52232", "#a5d8ff", "#9ae6bf", "#ffd392", "#d8b4fe"];
  const thresholds = [
    [0, "0", "0"],
    [0x80, "127", "2⁷ − 1"],
    [0x100, "255", "2⁸ − 1"],
    [0x800, "2’047", "2¹¹ − 1"],
    [0x10000, "65’535", "2¹⁶ − 1"],
    [limit, "1’114’111", "2²⁰ + 2¹⁶ − 1"],
  ];
  const excluded = [0xd800, 0xe000, 0];
  const rows = [
    ["Nombre d’octets", [[0, 0x100, 1], [0x100, 0x10000, 2], [0x10000, limit, 3]]],
    ["CPython · 1 octet", [[0, 0x100, 1]]],
    ["CPython · 2 octets", [[0, 0x10000, 2]]],
    ["CPython · 4 octets", [[0, limit, 4]]],
    ["UTF-8", [[0, 0x80, 1], [0x80, 0x800, 2], [0x800, 0xd800, 3],
      excluded, [0xe000, 0x10000, 3], [0x10000, limit, 4]]],
    ["UTF-16", [[0, 0xd800, 2], excluded, [0xe000, 0x10000, 2], [0x10000, limit, 4]]],
    ["UTF-32", [[0, 0xd800, 4], excluded, [0xe000, limit, 4]]],
  ];

  function scaledDiagram(mode) {
    // log₂(1 + n) permet de représenter aussi la borne zéro.
    const scale = mode === "log" ? n => Math.log2(1 + n) : n => n;
    const x = n => 140 + 732 * scale(n) / scale(limit);
    const ticks = thresholds.map(([boundary, decimal, power], index) => {
      // Les libellés restent espacés même si les graduations sont très proches.
      const label = 140 + 146.4 * index;
      return `<text x="${label}" y="89">${power}</text>
        <text x="${label}" y="111">${decimal}</text>
        <path d="M${label} 117v7 L${x(boundary)} 152v7" fill="none" stroke="#b9c8da"/>`;
    }).join("");
    const rowHeight = 47;
    const firstRow = 170;
    const frames = [[0, 1], [1, 3], [4, 1], [5, 1], [6, 1]].map(([start, count]) =>
      `<rect x="-18" y="${firstRow + start * rowHeight - 3}" width="900"
        height="${(count - 1) * rowHeight + 40}" rx="10"/>`
    ).join("");
    const renderedRows = rows.map(([name, ranges], index) => {
      const y = firstRow + index * rowHeight;
      const barHeight = name.startsWith("CPython") ? 22 : 34;
      const barY = y + (34 - barHeight) / 2;
      const label = index === 0
        ? `<text x="-8" y="${y + 14}">${name}<tspan x="-8" dy="16">des points de code</tspan></text>`
        : `<text x="-8" y="${y + 22}">${name}</text>`;
      const bands = ranges.map(([start, end, bytes]) =>
        `<rect x="${x(start)}" y="${barY}" width="${x(end) - x(start)}" height="${barHeight}"
          fill="${colors[bytes]}"><title>${bytes ? `${bytes} octet(s)` : "Substituts exclus"} :
          ${start} à ${end - 1}</title></rect>`
      ).join("");
      return label + bands;
    }).join("");
    const legendY = firstRow + rows.length * rowHeight + 9;
    const height = legendY + 30;
    const legend = colors.slice(1).map((color, index) => {
      const left = 140 + 120 * index;
      const bytes = index + 1;
      return `<rect x="${left}" y="${legendY}" width="12" height="12" rx="2" fill="${color}"/>
        <text x="${left + 18}" y="${legendY + 11}">${bytes} ${bytes === 1 ? "octet" : "octets"}</text>`;
    }).join("");
    const wrapper = document.createElement("div");
    wrapper.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="982" height="${height}"
      viewBox="-32 0 982 ${height}" role="img" aria-label="Octets par point de code : échelle ${modes[mode].toLowerCase()}">
      <rect x="-32" width="982" height="${height}" rx="18" fill="#101827"/>
      <g font-family="system-ui, sans-serif" font-size="15" font-weight="500" fill="#f1f5f9">
        <text x="24" y="36">Octets par point de code</text>
        <text x="24" y="60" fill="#b9c8da">Échelle ${modes[mode].toLowerCase()}${mode === "log" ? " : log₂(1 + n)" : ""}</text>
        <text x="-8" y="111">Points de code</text>
        <g fill="#d1deed" text-anchor="middle">${ticks}</g>
        <g fill="none" stroke="#52637a" aria-hidden="true">${frames}</g>
        ${renderedRows}
        ${legend}
        <rect x="620" y="${legendY}" width="12" height="12" rx="2" fill="${colors[0]}"/>
        <text x="638" y="${legendY + 11}">Substituts exclus (U+D800 à U+DFFF)</text>
      </g>
    </svg>`;
    const svg = wrapper.firstElementChild;
    svg.style.maxWidth = "100%";
    svg.style.height = "auto";
    return wrapper;
  }

  const variants = {
    schema: diagram.firstElementChild,
    log: scaledDiagram("log"),
    lin: scaledDiagram("lin"),
  };
  const controls = document.createElement("div");
  controls.className = "d-flex flex-wrap align-items-center gap-3 mt-2";
  controls.setAttribute("role", "radiogroup");
  controls.setAttribute("aria-labelledby", "unicode-repr-scale-label");
  const scaleLabel = document.createElement("span");
  scaleLabel.id = "unicode-repr-scale-label";
  scaleLabel.textContent = "Échelle horizontale :";
  controls.append(scaleLabel);
  diagram.append(variants.log, variants.lin, controls);

  function showMode(mode) {
    for (const [key, variant] of Object.entries(variants)) {
      variant.hidden = key !== mode;
    }
  }

  for (const [mode, title] of Object.entries(modes)) {
    const label = document.createElement("label");
    const radio = document.createElement("input");
    radio.type = "radio";
    radio.name = "unicode-repr-scale";
    radio.value = mode;
    radio.checked = mode === initialMode;
    radio.addEventListener("change", () => {
      showMode(mode);
      const url = new URL(location.href);
      url.searchParams.set("echelle", mode);
      history.replaceState(history.state, "", url);
    });
    label.append(radio, ` ${title}`);
    controls.append(label);
  }
  showMode(initialMode);
})();
