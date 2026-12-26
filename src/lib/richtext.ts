/* Safe Rich Text renderer for Gitara `richtext` fields (HTML).
   Works in Node (static build, tests) and the browser without a DOM, so the
   output is deterministic and cannot cause hydration mismatches.

   Pipeline:
   1. Tokenize HTML without trusting the source.
   2. Drop dangerous elements together with their content (script, style...).
   3. Keep only allowlisted tags + a small set of attributes on <a>.
   4. Repair invalid nesting (nested <p>, stray closing tags, unclosed tags).
   5. Plain-text values (old JSON strings) become safe paragraphs. */

const ALLOWED_TAGS = new Set([
  "p",
  "br",
  "hr",
  "strong",
  "em",
  "del",
  "code",
  "pre",
  "a",
  "ul",
  "ol",
  "li",
  "blockquote",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
]);

const TAG_ALIASES: Record<string, string> = {
  b: "strong",
  i: "em",
  s: "del",
};

const VOID_TAGS = new Set(["br", "hr"]);

const BLOCK_TAGS = new Set([
  "p",
  "ul",
  "ol",
  "li",
  "blockquote",
  "pre",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "hr",
]);

const TEXT_BLOCK_TAGS = new Set([
  "blockquote",
  "pre",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
]);

// Elements removed together with everything inside them.
const DROP_CONTENT_TAGS = new Set([
  "script",
  "style",
  "iframe",
  "frame",
  "frameset",
  "object",
  "embed",
  "applet",
  "svg",
  "math",
  "template",
  "noscript",
  "textarea",
  "title",
  "xmp",
  "form",
  "select",
  "option",
  "button",
  "audio",
  "video",
  "canvas",
]);

// Void elements that are dropped without looking for a closing tag.
const DROP_VOID_TAGS = new Set([
  "img",
  "input",
  "link",
  "meta",
  "base",
  "source",
  "track",
  "area",
  "col",
  "param",
]);

const NAMED_ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  colon: ":",
  tab: "\t",
  newline: "\n",
  sol: "/",
  period: ".",
  semi: ";",
};

type TagToken = { type: "tag"; raw: string } | { type: "text"; value: string };

type ParsedTag = {
  closing: boolean;
  selfClosing: boolean;
  name: string;
  attrs: string;
};

function decodeEntities(value: string): string {
  return value.replace(
    /&(#x[0-9a-fA-F]+|#\d+|[a-zA-Z][a-zA-Z0-9]+);?/g,
    (match, code: string) => {
      if (code[0] === "#") {
        const hex = code[1] === "x" || code[1] === "X";
        const parsed = Number.parseInt(hex ? code.slice(2) : code.slice(1), hex ? 16 : 10);
        if (!Number.isFinite(parsed) || parsed <= 0 || parsed > 0x10ffff) {
          return match;
        }
        try {
          return String.fromCodePoint(parsed);
        } catch {
          return match;
        }
      }
      const named = NAMED_ENTITIES[code.toLowerCase()];
      return named ?? match;
    },
  );
}

function escapeText(value: string): string {
  return value
    .replace(/&(?!#(?:\d+|x[0-9a-fA-F]+);|[a-zA-Z][a-zA-Z0-9]+;)/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function escapeAttribute(value: string): string {
  return decodeEntities(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Only allow explicit, non-script URL schemes or same-origin paths.
 * Everything else (javascript:, data:, vbscript:, control chars, //) is dropped.
 */
function safeHref(value: string): string {
  const href = decodeEntities(value).trim();
  if (!href || /[\u0000-\u001f\u007f]/.test(href)) return "";
  if (/^(?:https?:|mailto:|tel:)/i.test(href)) return href;
  if (/^(?:\/(?!\/)|#|\.{1,2}\/)/.test(href)) return href;
  return "";
}

function parseAttributes(raw: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const pattern = /([^\s=/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(raw)) !== null) {
    const name = match[1].toLowerCase();
    if (name === "/" || name in attrs) continue;
    attrs[name] = match[2] ?? match[3] ?? match[4] ?? "";
  }
  return attrs;
}

function parseTag(raw: string): ParsedTag | null {
  const match = /^(\/?)\s*([a-zA-Z][a-zA-Z0-9]*)([\s\S]*)$/.exec(raw);
  if (!match) return null;
  const closing = match[1] === "/";
  let attrs = match[3] ?? "";
  const selfClosing = !closing && /\/\s*$/.test(attrs);
  if (selfClosing) attrs = attrs.replace(/\/\s*$/, "");
  return {
    closing,
    selfClosing,
    name: match[2].toLowerCase(),
    attrs,
  };
}

/** Split HTML-ish input into text and tag tokens. Stray `<` stays text. */
function tokenize(html: string): TagToken[] {
  const tokens: TagToken[] = [];
  let index = 0;

  while (index < html.length) {
    const lt = html.indexOf("<", index);
    if (lt === -1) {
      tokens.push({ type: "text", value: html.slice(index) });
      break;
    }
    if (lt > index) {
      tokens.push({ type: "text", value: html.slice(index, lt) });
    }

    if (html.startsWith("<!--", lt)) {
      const end = html.indexOf("-->", lt + 4);
      index = end === -1 ? html.length : end + 3;
      continue;
    }
    if (html.startsWith("<!", lt) || html.startsWith("<?", lt)) {
      const end = html.indexOf(">", lt + 2);
      index = end === -1 ? html.length : end + 1;
      continue;
    }

    let cursor = lt + 1;
    let quote = "";
    while (cursor < html.length) {
      const char = html[cursor];
      if (quote) {
        if (char === quote) quote = "";
      } else if (char === '"' || char === "'") {
        quote = char;
      } else if (char === ">") {
        break;
      }
      cursor += 1;
    }

    if (cursor >= html.length) {
      tokens.push({ type: "text", value: html.slice(lt) });
      break;
    }

    const raw = html.slice(lt + 1, cursor);
    if (!/^\/?\s*[a-zA-Z]/.test(raw)) {
      // Not a tag, e.g. "1 < 2": keep the character as text.
      tokens.push({ type: "text", value: "<" });
      index = lt + 1;
      continue;
    }

    tokens.push({ type: "tag", raw });
    index = cursor + 1;
  }

  return tokens;
}

function sanitizeHtml(html: string): string {
  const tokens = tokenize(html);
  const out: string[] = [];
  const stack: string[] = [];
  let dropTag: string | null = null;
  let dropDepth = 0;

  const closeTo = (index: number): void => {
    while (stack.length > index) {
      const tag = stack.pop();
      if (tag) out.push(`</${tag}>`);
    }
  };

  const closeTag = (tag: string): void => {
    const index = stack.lastIndexOf(tag);
    if (index !== -1) closeTo(index);
  };

  for (const token of tokens) {
    if (token.type === "text") {
      if (dropTag) continue;
      if (token.value) out.push(escapeText(token.value));
      continue;
    }

    const parsed = parseTag(token.raw);
    if (!parsed) continue;
    const originalName = parsed.name;

    if (dropTag) {
      if (originalName === dropTag) {
        if (parsed.closing) {
          dropDepth -= 1;
          if (dropDepth <= 0) {
            dropTag = null;
            dropDepth = 0;
          }
        } else if (!parsed.selfClosing) {
          dropDepth += 1;
        }
      }
      continue;
    }

    if (DROP_VOID_TAGS.has(originalName)) continue;

    if (DROP_CONTENT_TAGS.has(originalName)) {
      if (!parsed.closing && !parsed.selfClosing) {
        dropTag = originalName;
        dropDepth = 1;
      }
      continue;
    }

    const tag = TAG_ALIASES[originalName] ?? originalName;
    if (!ALLOWED_TAGS.has(tag)) continue;

    if (parsed.closing) {
      if (VOID_TAGS.has(tag)) continue;
      closeTag(tag);
      continue;
    }

    // Repair invalid nesting before opening the next tag.
    if (BLOCK_TAGS.has(tag)) {
      const openParagraph = stack.lastIndexOf("p");
      if (openParagraph !== -1) closeTo(openParagraph);
    }
    if (tag === "li") {
      const openLi = stack.lastIndexOf("li");
      const openList = Math.max(stack.lastIndexOf("ul"), stack.lastIndexOf("ol"));
      if (openLi !== -1 && openLi > openList) closeTo(openLi);
    }
    if (tag === "a") {
      const openLink = stack.lastIndexOf("a");
      if (openLink !== -1) closeTo(openLink);
    }
    if (TEXT_BLOCK_TAGS.has(tag)) {
      for (let index = stack.length - 1; index >= 0; index -= 1) {
        if (TEXT_BLOCK_TAGS.has(stack[index])) {
          closeTo(index);
          break;
        }
      }
    }

    if (tag === "a") {
      const attrs = parseAttributes(parsed.attrs);
      const href = safeHref(attrs.href ?? "");
      if (!href) continue; // Drop the tag, keep its text.
      const title = attrs.title !== undefined ? decodeEntities(attrs.title) : "";
      const titlePart = title ? ` title="${escapeAttribute(title)}"` : "";
      out.push(`<a href="${escapeAttribute(href)}"${titlePart} rel="noopener noreferrer">`);
      if (!parsed.selfClosing) stack.push("a");
      else out.push("</a>");
      continue;
    }

    if (VOID_TAGS.has(tag)) {
      out.push(`<${tag}>`);
      continue;
    }

    out.push(`<${tag}>`);
    if (parsed.selfClosing) {
      out.push(`</${tag}>`);
    } else {
      stack.push(tag);
    }
  }

  closeTo(0);

  return out
    .join("")
    .replace(/<p>(?:\s|&nbsp;|<br>)*<\/p>/gi, "")
    .trim();
}

function escapePlainText(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function plainTextToHtml(value: string): string {
  const blocks = value
    .replace(/\r\n?/g, "\n")
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean);

  return blocks
    .map((block) => {
      const lines = block
        .split("\n")
        .map((line) => escapePlainText(line.trim()))
        .join("<br>");
      return `<p>${lines}</p>`;
    })
    .join("");
}

const HAS_TAG_PATTERN = /<\/?[a-zA-Z][^>]*>/;

function readValue(value: unknown): string {
  if (typeof value === "string") return value.trim();
  if (Array.isArray(value)) {
    return value
      .filter((entry): entry is string => typeof entry === "string")
      .join("\n")
      .trim();
  }
  return "";
}

/** Render a Rich Text field as safe block HTML (paragraphs, lists, headings...). */
export function renderRichTextBlock(value: unknown): string {
  const raw = readValue(value);
  if (!raw) return "";

  if (!HAS_TAG_PATTERN.test(raw)) return plainTextToHtml(raw);

  const clean = sanitizeHtml(raw);
  if (!clean) return "";

  // Inline-only or unknown-tag content: keep it in a valid paragraph.
  const hasBlock = /<(?:p|ul|ol|h[1-6]|blockquote|pre|hr)\b/i.test(clean);
  return hasBlock ? clean : `<p>${clean}</p>`;
}

/** Render a Rich Text field as a single inline run of safe HTML. */
export function renderRichTextInline(value: unknown): string {
  const block = renderRichTextBlock(value);
  if (!block) return "";

  return block
    .replace(/<(?:p|h[1-6]|li|blockquote|pre)\b[^>]*>/gi, "")
    .replace(/<\/(?:p|h[1-6]|li|blockquote|pre|ul|ol)>/gi, "<br>")
    .replace(/<(?:ul|ol)\b[^>]*>/gi, "")
    .replace(/(?:<br>\s*){2,}/gi, "<br>")
    .replace(/^(?:<br>)+|(?:<br>)+$/gi, "")
    .trim();
}

/** Plain text for metadata (SEO title/description, attributes). */
export function richTextToPlainText(value: unknown): string {
  const raw = readValue(value);
  if (!raw) return "";

  if (!HAS_TAG_PATTERN.test(raw)) {
    return decodeEntities(raw.replace(/\s+/g, " ")).trim();
  }

  const clean = sanitizeHtml(raw);
  if (!clean) return "";

  return decodeEntities(
    clean
      .replace(/<(?:br|\/p|\/h[1-6]|\/li|\/blockquote|\/pre|\/ul|\/ol)\b[^>]*>/gi, " ")
      .replace(/<[^>]*>/g, " "),
  )
    .replace(/\s+/g, " ")
    .trim();
}
