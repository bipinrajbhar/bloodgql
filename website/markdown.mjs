// The part of Markdown that our own pages use. Anything else is an error, so that a page never looks wrong unnoticed.
export const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
export const slug = (s) => s.toLowerCase().replace(/[^\w\- ]/g, "").trim().replace(/ /g, "-");

const WORDS = {
  blood: /\b(namespace|pub|priv|fn|let|mut|move|match|if|else|for|in|return|is|test|assert|provide|needs|fails|fail|struct|enum|const|true|false)\b/,
  graphql: /\b(query|mutation|fragment|on|type|input|enum|scalar)\b/,
  sh: /^(git|cd|blood|bloodgql)\b/, json: /\b(true|false|null)\b/, text: /(?!)/,
};
/** Colours code. Good enough for the examples on this site; it isn't a parser. */
export function highlight(code, lang) {
  // Parts of Blood code are marked as text on GitHub, because they don't compile alone.
  if (lang === "text" && /^(pub struct|match) /.test(code)) lang = "blood";
  const words = WORDS[lang] ?? WORDS.text;
  return code.split("\n").map((line) => {
    let out = "", rest = line;
    const comment = lang === "text" ? null : lang === "blood" ? "//" : "#";
    while (rest) {
      let m;
      if (comment && rest.startsWith(comment)) { out += `<i class="c">${esc(rest)}</i>`; break; }
      if (lang !== "text" && (m = rest.match(/^r#"[\s\S]*?"#|^"(?:[^"\\]|\\.)*"/))) out += `<i class="s">${esc(m[0])}</i>`;
      else if ((m = rest.match(/^[\w$@]+/))) out += (lang !== "sh" || !out) && words.test(m[0]) && m[0].match(words)[0] === m[0] ? `<i class="k">${m[0]}</i>` : /^[A-Z]/.test(m[0]) && lang !== "text" ? `<i class="t">${m[0]}</i>` : esc(m[0]);
      else { m = rest.match(/^\s+|^./); out += lang === "text" || /\s/.test(m[0]) ? esc(m[0]) : `<i class="p">${esc(m[0])}</i>`; }
      rest = rest.slice(m[0].length);
    }
    return out;
  }).join("\n");
}

export function inline(s, link) {
  const held = [];
  const hold = (h) => `\u0000${held.push(h) - 1}\u0000`;
  s = s.replace(/`([^`]+)`/g, (_, c) => hold(`<code>${esc(c)}</code>`));
  s = esc(s).replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, t, u) => `<a href="${link(u)}">${t}</a>`).replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  return s.replace(/\u0000(\d+)\u0000/g, (_, i) => held[i]);
}

export function markdown(text, link = (u) => u) {
  const lines = text.replace(/\r/g, "").split("\n"), out = [], heads = [];
  const go = (s) => inline(s, link);
  const special = /^(#{1,4} |```|- |\||> )/;
  for (let i = 0; i < lines.length;) {
    const l = lines[i];
    let m;
    if (!l.trim()) { i++; continue; }
    if ((m = l.match(/^(#{1,4}) (.*)$/))) {
      const id = slug(m[2]), n = m[1].length;
      heads.push({ n, id, text: m[2] });
      out.push(n === 1 ? `<h1>${go(m[2])}</h1>` : `<h${n} id="${id}"><a href="#${id}">${go(m[2])}</a></h${n}>`); i++;
    } else if ((m = l.match(/^```(\w*)$/))) {
      const code = []; i++;
      while (lines[i] !== "```") { if (i >= lines.length) throw new Error("a code block has no end"); code.push(lines[i++]); }
      i++;
      const c = code.join("\n"), lang = m[1] || "text";
      out.push(`<div class="code"><pre tabindex="0"><code>${highlight(c, lang)}</code></pre><button type="button" class="copy">Copy</button></div>`);
    } else if (l.startsWith("- ")) {
      const items = [];
      while (lines[i]?.startsWith("- ") || lines[i]?.startsWith("  ")) { if (lines[i].startsWith("- ")) items.push(lines[i].slice(2)); else items[items.length - 1] += " " + lines[i].trim(); i++; }
      out.push(`<ul>${items.map((x) => `<li>${go(x)}</li>`).join("")}</ul>`);
    } else if (l.startsWith("|")) {
      const rows = [];
      while (lines[i]?.startsWith("|")) rows.push(lines[i++].slice(1, -1).split("|").map((c) => c.trim()));
      const [head, , ...body] = rows;
      out.push(`<div class="table" tabindex="0"><table>${head.some(Boolean) ? `<thead><tr>${head.map((c) => `<th>${go(c)}</th>`).join("")}</tr></thead>` : ""}<tbody>${body.map((r) => `<tr>${r.map((c) => `<td>${go(c)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`);
    } else if (l.startsWith("> ") || /^\d+\. /.test(l)) throw new Error("not supported in these pages: " + l);
    else {
      const p = [];
      while (lines[i]?.trim() && !special.test(lines[i])) p.push(lines[i++]);
      out.push(`<p>${go(p.join(" "))}</p>`);
    }
  }
  return { html: out.join("\n"), heads };
}
