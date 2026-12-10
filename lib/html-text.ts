// Konversi teks biasa <-> HTML yang disimpan editor Tiptap (`JobApplication.notes`).

const ESCAPE: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

/** Plain text -> satu `<p>` per baris, sudah di-escape. */
export function textToHtml(text: string) {
  return text
    .split(/\r?\n/)
    .map((line) => `<p>${line.replace(/[&<>"']/g, (c) => ESCAPE[c])}</p>`)
    .join("");
}

export function htmlToText(html: string) {
  const entities: Record<string, string> = {
    amp: "&",
    lt: "<",
    gt: ">",
    quot: '"',
    apos: "'",
    nbsp: " ",
  };
  return html
    .replace(/<li[^>]*>\s*(<p[^>]*>)?/gi, "- ")
    .replace(/<\/p>\s*<\/li>/gi, "</li>")
    .replace(/<br\s*\/?>|<\/(p|li|h[1-6]|blockquote|pre|div)>/gi, "\n")
    .replace(/<[^>]*>/g, "")
    .replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (match, entity: string) => {
      if (entity[0] !== "#") return entities[entity.toLowerCase()] ?? match;
      const hex = entity[1].toLowerCase() === "x";
      const code = parseInt(entity.slice(hex ? 2 : 1), hex ? 16 : 10);
      return code <= 0x10ffff ? String.fromCodePoint(code) : match;
    })
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
