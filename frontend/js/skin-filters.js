// Цвета ткани в тени, на свету и на бликах. Исходные PNG остаются общими
// для всех костюмов. Цвет не зависит от освещения всей страницы.
const palettes = {
  copper: ["#482337", "#bd6037", "#ffcb91"],
  neon:   ["#102457", "#008ac3", "#5affff"],
  mint:   ["#09363f", "#13936d", "#83ffd1"],
  polar:  ["#284264", "#81bce0", "#f2fbff"],
  plasma: ["#2b1551", "#8842c2", "#f2b1ff"],
  solar:  ["#64311a", "#e79a21", "#fff1a2"],
  master: ["#230f32", "#a41d49", "#ffc360"]
};

export function skinClass(skin) {
  const tone = skin?.assetKey?.split("/").at(-1);
  return Object.hasOwn(palettes, tone) ? "cv-tone-" + tone : "";
}

// Координаты области глаз в долях кадра. У героини вся одежда ниже лица.
// Селектор следует за src при смене эмоции, в том числе в миниатюре.
const frames = {
  male:              [0.41, 0.39, 0.29, 0.15],
  male_calm:         [0.40, 0.39, 0.36, 0.20],
  male_surprise:     [0.38, 0.34, 0.30, 0.17],
  female:            [0, 0, 1, 0.73],
  male_full_front:   [0.47, 0.11, 0.12, 0.05],
  female_full_front: [0, 0, 1, 0.30]
};

function clothingFilter(id, [x, y, width, height], colors) {
  // У синей ткани B превышает R. Плавный порог исключает серые пряди,
  // перчатки и тени на коже. Яркость ткани задаёт переход между цветами.
  const channels = ["R", "G", "B"].map((channel, i) => {
    const values = colors.map(hex => (parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16) / 255).toFixed(4));
    return `<feFunc${channel} type="table" tableValues="0 ${values.join(" ")} 1"/>`;
  }).join("");
  return `<filter id="${id}" primitiveUnits="objectBoundingBox" color-interpolation-filters="sRGB">
    <feColorMatrix in="SourceGraphic" result="blue" values="
      0 0 0 0 0   0 0 0 0 0   0 0 0 0 0   -5 0 5 0 -0.65"/>
    <feFlood x="${x}" y="${y}" width="${width}" height="${height}" result="face"/>
    <feComposite in="blue" in2="face" operator="out" result="fabric"/>
    <feColorMatrix in="SourceGraphic" values="
      0 .2 .8 0 0   0 .2 .8 0 0   0 .2 .8 0 0   0 0 0 0 1"/>
    <feComponentTransfer>${channels}</feComponentTransfer>
    <feComposite in2="fabric" operator="in"/>
    <feComposite in2="SourceGraphic" operator="atop"/>
  </filter>`;
}

// Один набор фильтров на весь документ, без дублирования при переходе между экранами.
export function skinFilters() {
  const rules = [];
  const filters = [];
  for (const [tone, colors] of Object.entries(palettes)) {
    for (const [frame, face] of Object.entries(frames)) {
      const id = `cv-${tone}-${frame}`;
      const prefix = frame.includes("_") ? frame : frame + "_";
      rules.push(`.public-design .cv-tone-${tone}[src*="/${prefix}"] {
        filter: url(#${id}) drop-shadow(0 0 2px ${colors[2]}55);
      }`);
      filters.push(clothingFilter(id, face, colors));
    }
  }
  return `<svg width="0" height="0" aria-hidden="true" focusable="false" class="cv-skin-filters">
    <style>${rules.join("\n")}</style><defs>${filters.join("")}</defs>
  </svg>`;
}
