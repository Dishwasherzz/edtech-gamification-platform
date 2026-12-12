// Рендер учебного Markdown и формул TeX без внешних библиотек.
// Лекции приходят с сервера как Markdown с формулами `$…$` и `$$…$$`.

export function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
}

// Plain-text questions use short subscripts and exponents, not full Markdown.
export function trialText(value) {
  return escapeHtml(value)
    .replace(/([A-Za-zА-Яа-яΩρφψωΣ])_([A-Za-zА-Яа-я0-9]+)/gu, "$1<sub>$2</sub>")
    .replace(/\^\(([-+−jJ0-9.,°]+)\)/gu, "<sup>$1</sup>")
    .replace(/\^([-−]?\d+)/gu, "<sup>$1</sup>");
}

/* ----------------------------- Формулы TeX ----------------------------- */

const TEX_SYMBOLS = {
  cdot: "·", times: "×", div: "÷", pm: "±", mp: "∓", ast: "∗", star: "⋆", circ: "∘",
  le: "≤", leq: "≤", ge: "≥", geq: "≥", ne: "≠", neq: "≠", approx: "≈", sim: "∼", simeq: "≃", cong: "≅",
  equiv: "≡", propto: "∝", ll: "≪", gg: "≫", parallel: "∥", perp: "⊥", angle: "∠", triangle: "△",
  ldots: "…", dots: "…", cdots: "⋯", vdots: "⋮",
  sum: "∑", prod: "∏", int: "∫", iint: "∬", oint: "∮", partial: "∂", nabla: "∇",
  infty: "∞", to: "→", rightarrow: "→", Rightarrow: "⇒", leftarrow: "←", Leftarrow: "⇐",
  leftrightarrow: "↔", Leftrightarrow: "⇔", longrightarrow: "⟶", longleftarrow: "⟵",
  longleftrightarrow: "⟷", Longrightarrow: "⟹", Longleftarrow: "⇐", Longleftrightarrow: "⟺",
  implies: "⟹", iff: "⟺", mapsto: "↦",
  in: "∈", notin: "∉", subset: "⊂", subseteq: "⊆", supset: "⊃", cup: "∪", cap: "∩",
  setminus: "∖", emptyset: "∅", varnothing: "∅",
  lbrace: "{", rbrace: "}", lbrack: "[", rbrack: "]", langle: "⟨", rangle: "⟩", lvert: "|", rvert: "|",
  alpha: "α", beta: "β", gamma: "γ", delta: "δ", Delta: "Δ", epsilon: "ε", varepsilon: "ε",
  zeta: "ζ", eta: "η", theta: "θ", vartheta: "ϑ", lambda: "λ", mu: "μ", nu: "ν",
  xi: "ξ", pi: "π", varpi: "ϖ", rho: "ρ", varrho: "ϱ", sigma: "σ", varsigma: "ς",
  tau: "τ", upsilon: "υ", phi: "ϕ", varphi: "φ", chi: "χ", psi: "ψ", Psi: "Ψ",
  omega: "ω", Omega: "Ω", Gamma: "Γ", Lambda: "Λ", Theta: "Θ", Xi: "Ξ", Pi: "Π",
  Phi: "Φ", Sigma: "Σ", Upsilon: "Υ",
  sin: "sin", cos: "cos", tan: "tan", tg: "tg", cot: "cot", ctg: "ctg", sec: "sec", csc: "csc",
  log: "log", ln: "ln", lg: "lg", exp: "exp", lim: "lim", arcsin: "arcsin", arccos: "arccos",
  arctan: "arctan", arctg: "arctg", min: "min", max: "max", arg: "arg", deg: "deg", dim: "dim",
  ker: "ker", mod: "mod", sgn: "sgn",
  prime: "′", percent: "%", dollar: "$", hash: "#", and: "∧", or: "∨", neg: "¬",
  lceil: "⌈", rceil: "⌉", lfloor: "⌊", rfloor: "⌋"
};

const TEX_LITERAL_TEXT_COMMANDS = new Set(["text", "textrm", "mbox", "operatorname"]);
const TEX_BOLD_COMMANDS = new Set(["mathbf", "textbf", "boldsymbol", "bm"]);
const TEX_ACCENT_CLASSES = {
  dot: "mdot",
  ddot: "mddot",
  tilde: "mtilde",
  widetilde: "mtilde",
  hat: "mhat",
  widehat: "mhat",
  vec: "mvec",
  overrightarrow: "mvec"
};

// Имена функций в TeX набираются прямым шрифтом, остальные буквы — курсивом.
const TEX_FUNCTIONS = new Set([
  "sin", "cos", "tan", "tg", "cot", "ctg", "sec", "csc",
  "log", "ln", "lg", "exp", "lim", "arcsin", "arccos", "arctan", "arctg",
  "min", "max", "arg", "deg", "dim", "ker", "mod", "sgn"
]);

// Читает аргумент команды или степени/индекса: `{…}`, `\команда` либо один символ.
function readGroup(source, index) {
  while (index < source.length && source[index] === " ") index++;
  if (source[index] === "{") {
    let depth = 0;
    let j = index;
    for (; j < source.length; j++) {
      const char = source[j];
      if (char === "\\") { j++; continue; }
      if (char === "{") depth++;
      else if (char === "}") { depth--; if (depth === 0) break; }
    }
    return { content: source.slice(index + 1, j), next: Math.min(source.length, j + 1) };
  }
  if (source[index] === "\\") {
    const match = /^\\([A-Za-z]+|.)/.exec(source.slice(index));
    if (match) return { content: match[0], next: index + match[0].length };
  }
  return { content: source[index] ?? "", next: Math.min(source.length, index + 1) };
}

// Находит тело окружения `\begin{env} ... \end{env}` с учётом вложенности.
function readEnvironment(source, index, envName) {
  const beginTag = `\\begin{${envName}}`;
  const endTag = `\\end{${envName}}`;
  let depth = 1;
  let j = index;
  while (j < source.length) {
    if (source.startsWith(beginTag, j)) {
      depth++;
      j += beginTag.length;
      continue;
    }
    if (source.startsWith(endTag, j)) {
      depth--;
      if (depth === 0) {
        return { content: source.slice(index, j), next: j + endTag.length };
      }
      j += endTag.length;
      continue;
    }
    j++;
  }
  return { content: source.slice(index), next: source.length };
}

function splitTexRows(source) {
  const rows = [];
  let current = "";
  let depth = 0;
  for (let i = 0; i < source.length; i++) {
    if (source[i] === "\\" && source[i + 1] === "\\" && depth === 0) {
      rows.push(current);
      current = "";
      i++;
      continue;
    }
    if (source[i] === "\\" && i + 1 < source.length) {
      current += source[i] + source[i + 1];
      i++;
      continue;
    }
    if (source[i] === "{") depth++;
    else if (source[i] === "}" && depth > 0) depth--;
    current += source[i];
  }
  if (current.trim()) rows.push(current);
  return rows;
}

function splitTexCells(row) {
  const cells = [];
  let current = "";
  let depth = 0;
  for (let i = 0; i < row.length; i++) {
    if (row[i] === "\\" && i + 1 < row.length) {
      current += row[i] + row[i + 1];
      i++;
      continue;
    }
    if (row[i] === "{") depth++;
    else if (row[i] === "}" && depth > 0) depth--;
    if (row[i] === "&" && depth === 0) {
      cells.push(current);
      current = "";
      continue;
    }
    current += row[i];
  }
  cells.push(current);
  return cells;
}

// Основной разбор TeX в подмножество HTML со span-ами.
export function tex(source) {
  let out = "";
  let i = 0;
  const text = String(source ?? "");

  while (i < text.length) {
    const char = text[i];

    if (char === "\\") {
      const match = /^\\([A-Za-z]+|[\s\S])/.exec(text.slice(i));
      if (!match) { i++; continue; }
      const name = match[1];
      i += match[0].length;

      if (name === "\\") {
        out += "<br>";
        continue;
      }
      if (name === "%" || name === "$" || name === "#" || name === "&" || name === "_" || name === "{" || name === "}") {
        out += escapeHtml(name);
        continue;
      }
      if (name === "|") {
        out += '<span class="sym">‖</span>';
        continue;
      }
      if (name === "!") {
        continue;
      }
      if (/^\s$/.test(name)) {
        out += " ";
        continue;
      }
      if (name === "begin") {
        const envGroup = readGroup(text, i); i = envGroup.next;
        const envName = envGroup.content.trim();
        const body = readEnvironment(text, i, envName); i = body.next;
        const rows = splitTexRows(body.content);
        const cls = envName === "cases" ? "maligned mcases" : "maligned";
        out += `<span class="${cls}">${rows.map(row => `<span class="mrow">${splitTexCells(row).map(cell => `<span class="mcell">${tex(cell.trim())}</span>`).join("")}</span>`).join("")}</span>`;
        continue;
      }
      if (name === "end") {
        const envGroup = readGroup(text, i); i = envGroup.next;
        continue;
      }
      if (name === "frac" || name === "dfrac" || name === "tfrac") {
        const numerator = readGroup(text, i); i = numerator.next;
        const denominator = readGroup(text, i); i = denominator.next;
        const extra = name === "frac" ? "" : ` ${name}`;
        out += `<span class="frac${extra}"><span class="num">${tex(numerator.content)}</span><span class="den">${tex(denominator.content)}</span></span>`;
        continue;
      }
      if (TEX_LITERAL_TEXT_COMMANDS.has(name)) {
        const group = readGroup(text, i); i = group.next;
        out += `<span class="mtext">${escapeHtml(group.content)}</span>`;
        continue;
      }
      if (TEX_BOLD_COMMANDS.has(name)) {
        const group = readGroup(text, i); i = group.next;
        out += `<strong class="mbold">${tex(group.content)}</strong>`;
        continue;
      }
      if (name === "mathrm") {
        const group = readGroup(text, i); i = group.next;
        out += `<span class="upright">${tex(group.content)}</span>`;
        continue;
      }
      if (name === "mathit") {
        const group = readGroup(text, i); i = group.next;
        out += `<span class="mitalic">${tex(group.content)}</span>`;
        continue;
      }
      if (TEX_ACCENT_CLASSES[name]) {
        const group = readGroup(text, i); i = group.next;
        out += `<span class="maccent ${TEX_ACCENT_CLASSES[name]}">${tex(group.content)}</span>`;
        continue;
      }
      if (name === "underline") {
        const group = readGroup(text, i); i = group.next;
        out += `<span class="munderline">${tex(group.content)}</span>`;
        continue;
      }
      if (name === "overline" || name === "bar") {
        const group = readGroup(text, i); i = group.next;
        out += `<span class="moverline">${tex(group.content)}</span>`;
        continue;
      }
      if (name === "sqrt") {
        let rootHtml = "";
        let probe = i;
        while (probe < text.length && text[probe] === " ") probe++;
        if (text[probe] === "[") {
          const close = text.indexOf("]", probe + 1);
          if (close > probe) {
            rootHtml = `<sup class="sqrt-index">${tex(text.slice(probe + 1, close))}</sup>`;
            i = close + 1;
          }
        }
        const group = readGroup(text, i); i = group.next;
        out += `<span class="sqrt">${rootHtml}<span class="sqrt-sign" aria-hidden="true">√</span><span class="radic">${tex(group.content)}</span></span>`;
        continue;
      }
      if (name === "quad" || name === "qquad" || name === "," || name === ";" || name === ":") {
        out += `<span class="mspace${name === "qquad" ? " wider" : name === "quad" ? " wide" : ""}"></span>`;
        continue;
      }
      if (name === "left" || name === "right") {
        while (i < text.length && text[i] === " ") i++;
        if (text[i] === "{" || text[i] === "}") {
          out += escapeHtml(text[i]);
          i++;
          continue;
        }
        const group = readGroup(text, i); i = group.next;
        if (group.content === ".") continue;
        out += group.content.startsWith("\\") ? tex(group.content) : escapeHtml(group.content);
        continue;
      }
      if (TEX_SYMBOLS[name] !== undefined) {
        const symbol = TEX_SYMBOLS[name];
        out += /^[A-Za-z]+$/.test(symbol) ? `<span class="upright">${symbol}</span>` : `<span class="sym">${symbol}</span>`;
        continue;
      }
      // Неизвестная команда: показываем её имя, чтобы формула не исчезла.
      out += `<span class="upright">${escapeHtml(name)}</span>`;
      continue;
    }

    if (char === "^" || char === "_") {
      const group = readGroup(text, i + 1);
      i = group.next;
      const tag = char === "^" ? "sup" : "sub";
      out += `<${tag}>${tex(group.content)}</${tag}>`;
      continue;
    }

    if (char === "{") {
      const group = readGroup(text, i); i = group.next;
      out += tex(group.content);
      continue;
    }

    if (char === "}") { i++; continue; }

    if (/\s/.test(char)) { out += " "; i++; continue; }

    if (/[0-9.]/.test(char)) { out += char; i++; continue; }

    if (/[A-Za-zА-Яа-яЁё]/.test(char)) {
      let j = i;
      while (j < text.length && /[A-Za-zА-Яа-яЁё]/.test(text[j])) j++;
      const word = text.slice(i, j);
      i = j;
      if (TEX_FUNCTIONS.has(word)) out += `<span class="upright">${word}</span>`;
      else out += [...word].map(letter => `<i>${letter}</i>`).join("");
      continue;
    }

    out += escapeHtml(char);
    i++;
  }

  return out;
}

/* ------------------------------ Markdown ------------------------------- */

const LIST_ITEM_MARK = /^(\s*)([-*+]|\d+[.)])\s+(.*)$/;
const HEADING_MARK = /^\s*(#{1,6})\s+(.*)$/;
const QUOTE_MARK = /^\s*>\s?/;
const RULE_MARK = /^\s*([-*_])\s*(\1\s*){2,}$/;
const FENCE_MARK = /^\s*```/;
const IMAGE_BLOCK_MARK = /^\s*!\[([^\]]*)\]\(([^)]+)\)\s*$/;
const TABLE_SEP_MARK = /^\s*\|?(\s*:?-{3,}:?\s*\|)+\s*:?-{3,}:?\s*\|?\s*$/;

function leadingSpaces(line) {
  let count = 0;
  for (let i = 0; i < line.length; i++) {
    if (line[i] === " ") count++;
    else if (line[i] === "\t") count += 2;
    else break;
  }
  return count;
}

function isSingleLineDisplayMath(line) {
  const trimmed = line.trim();
  return trimmed.startsWith("$$") && trimmed.endsWith("$$") &&
    trimmed.length > 4 && trimmed.indexOf("$$", 2) === trimmed.length - 2;
}

function isDisplayMathStart(line) {
  return line.trim().startsWith("$$");
}

function isTableRow(line) {
  return /^\s*\|.*\|\s*$/.test(line);
}

function isTableStart(lines, index) {
  return isTableRow(lines[index] ?? "") && TABLE_SEP_MARK.test(lines[index + 1] ?? "");
}

function splitTableCells(line) {
  let trimmed = line.trim();
  if (trimmed.startsWith("|")) trimmed = trimmed.slice(1);
  if (trimmed.endsWith("|") && !trimmed.endsWith("\\|")) trimmed = trimmed.slice(0, -1);
  const cells = [];
  let current = "";
  let inMath = false;
  let inCode = false;
  for (let i = 0; i < trimmed.length; i++) {
    const char = trimmed[i];
    if (char === "\\" && i + 1 < trimmed.length) {
      if (trimmed[i + 1] === "|") { current += "|"; i++; continue; }
      current += char + trimmed[i + 1];
      i++;
      continue;
    }
    if (char === "`" && !inMath) { inCode = !inCode; current += char; continue; }
    if (char === "$" && !inCode) { inMath = !inMath; current += char; continue; }
    if (char === "|" && !inMath && !inCode) {
      cells.push(current.trim());
      current = "";
      continue;
    }
    current += char;
  }
  cells.push(current.trim());
  return cells;
}

function isSafeWebUrl(url) {
  return /^(https?:\/\/|\/(?!\/)|#\/)/.test(String(url ?? "").trim());
}

function isRenderableImageUrl(url) {
  return /^(https?:\/\/|\/(?!\/))/.test(String(url ?? "").trim());
}

function isSpecialBlockStart(lines, index) {
  const line = lines[index];
  return HEADING_MARK.test(line) || RULE_MARK.test(line) || QUOTE_MARK.test(line) ||
    LIST_ITEM_MARK.test(line) || FENCE_MARK.test(line) || IMAGE_BLOCK_MARK.test(line) ||
    isDisplayMathStart(line) || isTableStart(lines, index);
}

function splitBlocks(source) {
  const lines = String(source ?? "").replace(/\r\n/g, "\n").split("\n");
  const blocks = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) { i++; continue; }

    if (FENCE_MARK.test(line)) {
      const buffer = [];
      i++;
      while (i < lines.length && !FENCE_MARK.test(lines[i])) {
        buffer.push(lines[i]);
        i++;
      }
      if (i < lines.length) i++;
      blocks.push({ type: "code", text: buffer.join("\n") });
      continue;
    }

    const heading = HEADING_MARK.exec(line);
    if (heading) {
      blocks.push({ type: "heading", level: heading[1].length, text: heading[2] });
      i++;
      continue;
    }

    if (RULE_MARK.test(line)) { blocks.push({ type: "rule" }); i++; continue; }

    const imageBlock = IMAGE_BLOCK_MARK.exec(line);
    if (imageBlock) {
      blocks.push({ type: "image", alt: imageBlock[1], url: imageBlock[2].trim() });
      i++;
      continue;
    }

    if (isSingleLineDisplayMath(line)) {
      blocks.push({ type: "math", text: line.trim().slice(2, -2) });
      i++;
      continue;
    }

    if (isDisplayMathStart(line)) {
      const buffer = [line.trim().slice(2)];
      i++;
      while (i < lines.length) {
        const current = lines[i];
        const closeIndex = current.indexOf("$$");
        if (closeIndex >= 0) {
          buffer.push(current.slice(0, closeIndex));
          i++;
          break;
        }
        buffer.push(current);
        i++;
      }
      blocks.push({ type: "math", text: buffer.join("\n") });
      continue;
    }

    if (isTableStart(lines, i)) {
      const header = splitTableCells(lines[i]);
      const aligns = splitTableCells(lines[i + 1]).map(cell => {
        const trimmed = cell.trim();
        if (trimmed.startsWith(":") && trimmed.endsWith(":")) return "center";
        if (trimmed.endsWith(":")) return "right";
        return "left";
      });
      i += 2;
      const rows = [];
      while (i < lines.length && isTableRow(lines[i])) {
        rows.push(splitTableCells(lines[i]));
        i++;
      }
      blocks.push({ type: "table", header, aligns, rows });
      continue;
    }

    if (QUOTE_MARK.test(line)) {
      const buffer = [];
      while (i < lines.length && QUOTE_MARK.test(lines[i])) {
        buffer.push(lines[i].replace(QUOTE_MARK, ""));
        i++;
      }
      blocks.push({ type: "quote", text: buffer.join("\n") });
      continue;
    }

    const listStart = LIST_ITEM_MARK.exec(line);
    if (listStart) {
      const baseIndent = leadingSpaces(line);
      const ordered = /^\d/.test(listStart[2]);
      const isSameLevelItem = candidate => {
        const match = LIST_ITEM_MARK.exec(candidate);
        return Boolean(match) && leadingSpaces(candidate) <= baseIndent && (/^\d/.test(match[2]) === ordered);
      };
      const items = [];

      while (i < lines.length && isSameLevelItem(lines[i])) {
        const match = LIST_ITEM_MARK.exec(lines[i]);
        const itemLines = [match[3]];
        const stripIndent = baseIndent + 2;
        i++;

        while (i < lines.length) {
          if (!lines[i].trim()) {
            let nextIndex = i + 1;
            while (nextIndex < lines.length && !lines[nextIndex].trim()) nextIndex++;
            if (nextIndex < lines.length && leadingSpaces(lines[nextIndex]) > baseIndent) {
              itemLines.push("");
              i++;
              continue;
            }
            if (nextIndex < lines.length && isSameLevelItem(lines[nextIndex])) {
              i = nextIndex;
            }
            break;
          }
          if (leadingSpaces(lines[i]) > baseIndent) {
            const spaces = Math.min(leadingSpaces(lines[i]), stripIndent);
            itemLines.push(lines[i].slice(spaces));
            i++;
            continue;
          }
          break;
        }
        items.push(itemLines);
      }
      blocks.push({ type: "list", ordered, items });
      continue;
    }

    const buffer = [];
    while (i < lines.length && lines[i].trim() && !isSpecialBlockStart(lines, i)) {
      buffer.push(lines[i]);
      i++;
    }
    if (buffer.length) blocks.push({ type: "paragraph", text: buffer.join("\n") });
    else i++;
  }

  return blocks;
}

// Инлайновое оформление: код и формулы вынимаются до экранирования HTML.
function inline(text) {
  const store = [];
  const hold = html => `\u0000${store.push(html) - 1}\u0000`;

  let source = String(text ?? "");
  source = source.replace(/`([^`\n]+)`/g, (_, code) => hold(`<code>${escapeHtml(code)}</code>`));
  source = source.replace(/\$\$([\s\S]+?)\$\$/g, (_, math) => hold(`<span class="math math-block">${tex(math)}</span>`));
  source = source.replace(/\$([^$\n]+?)\$/g, (_, math) => hold(`<span class="math math-inline">${tex(math)}</span>`));
  source = source.replace(/!\[([^\]]*)\]\(([^)]+)\)/g, (_, alt, url) => {
    const cleanUrl = url.trim();
    if (isRenderableImageUrl(cleanUrl)) {
      return hold(`<img class="lesson-inline-img" src="${escapeHtml(cleanUrl)}" alt="${escapeHtml(alt)}" loading="lazy">`);
    }
    return alt ? hold(`<span class="lesson-figure-note">[${escapeHtml(alt)}]</span>`) : "";
  });
  source = source.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (full, label, url) => {
    const cleanUrl = url.trim();
    if (!isSafeWebUrl(cleanUrl)) return full;
    const external = /^https?:\/\//.test(cleanUrl) ? ' target="_blank" rel="noopener noreferrer"' : "";
    return hold(`<a class="link" href="${escapeHtml(cleanUrl)}"${external}>${inline(label)}</a>`);
  });
  source = escapeHtml(source);
  source = source.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
  source = source.replace(/(?<![\w*])\*(?!\s)([^*]+?)(?<!\s)\*(?![\w*])/g, "<em>$1</em>");
  source = source.replace(/\u0000(\d+)\u0000/g, (_, index) => store[Number(index)]);
  return source;
}

function renderImageBlock(alt, url) {
  if (isRenderableImageUrl(url)) {
    const caption = alt ? `<figcaption>${inline(alt)}</figcaption>` : "";
    return `<figure class="lesson-figure"><img src="${escapeHtml(url)}" alt="${escapeHtml(alt)}" loading="lazy">${caption}</figure>`;
  }
  if (!alt) return "";
  return `<figure class="lesson-figure lesson-figure--placeholder"><figcaption>${inline(alt)}</figcaption></figure>`;
}

function renderTableBlock(block) {
  const alignAttr = index => {
    const align = block.aligns[index];
    return align && align !== "left" ? ` style="text-align:${align}"` : "";
  };
  const headHtml = block.header.map((cell, index) => `<th${alignAttr(index)}>${inline(cell)}</th>`).join("");
  const bodyHtml = block.rows.map(row =>
    `<tr>${block.header.map((_, index) => `<td${alignAttr(index)}>${inline(row[index] ?? "")}</td>`).join("")}</tr>`
  ).join("");
  return `<div class="table-wrap"><table><thead><tr>${headHtml}</tr></thead><tbody>${bodyHtml}</tbody></table></div>`;
}

function renderListItem(itemLines) {
  if (itemLines.length === 1) return `<li>${inline(itemLines[0])}</li>`;
  const innerBlocks = splitBlocks(itemLines.join("\n"));
  const html = innerBlocks.map((sub, index) => {
    if (index === 0 && sub.type === "paragraph") return inline(sub.text).replace(/\r?\n/g, "<br>");
    return renderBlock(sub);
  }).join("");
  return `<li>${html}</li>`;
}

function renderBlock(block) {
  if (block.type === "rule") return "<hr>";
  if (block.type === "code") return `<pre><code>${escapeHtml(block.text)}</code></pre>`;
  if (block.type === "heading") {
    const level = Math.min(6, block.level + 1);
    return `<h${level}>${inline(block.text)}</h${level}>`;
  }
  if (block.type === "image") return renderImageBlock(block.alt, block.url);
  if (block.type === "math") return `<div class="math math-display">${tex(block.text)}</div>`;
  if (block.type === "table") return renderTableBlock(block);
  if (block.type === "quote") return `<blockquote>${markdown(block.text)}</blockquote>`;
  if (block.type === "list") {
    const tag = block.ordered ? "ol" : "ul";
    return `<${tag}>${block.items.map(renderListItem).join("")}</${tag}>`;
  }
  return `<p>${inline(block.text).replace(/\r?\n/g, "<br>")}</p>`;
}

export function markdown(source) {
  return splitBlocks(source).map(renderBlock).join("");
}
