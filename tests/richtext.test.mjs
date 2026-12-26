import test from "node:test";
import assert from "node:assert/strict";
import { loadTs } from "./helpers/load-ts.mjs";

const {
  renderRichTextBlock,
  renderRichTextInline,
  richTextToPlainText,
} = await loadTs("src/lib/richtext.ts");

test("renders plain text as safe paragraphs with line breaks", () => {
  const html = renderRichTextBlock("First line\nsecond line\n\nSecond 1 < 2 & more.");
  assert.equal(
    html,
    "<p>First line<br>second line</p><p>Second 1 &lt; 2 &amp; more.</p>",
  );
  assert.equal(renderRichTextBlock(""), "");
  assert.equal(renderRichTextBlock(null), "");
  assert.equal(renderRichTextBlock("<p><br></p>"), "");
});

test("keeps safe Rich Text formatting tags", () => {
  const html = renderRichTextBlock(
    "<p>Hi <strong>bold</strong> <em>italic</em> <b>B</b> <i>I</i></p>" +
      "<h2>Heading</h2>" +
      "<ul><li>one</li><li>two</li></ul>" +
      "<ol><li>first</li></ol>" +
      "<blockquote><p>quote</p></blockquote>",
  );
  assert.match(html, /<strong>bold<\/strong>/);
  assert.match(html, /<em>italic<\/em>/);
  assert.match(html, /<strong>B<\/strong>/);
  assert.match(html, /<em>I<\/em>/);
  assert.match(html, /<h2>Heading<\/h2>/);
  assert.match(html, /<ul><li>one<\/li><li>two<\/li><\/ul>/);
  assert.match(html, /<ol><li>first<\/li><\/ol>/);
  assert.match(html, /<blockquote><p>quote<\/p><\/blockquote>/);
});

test("repairs nested paragraphs and balances unclosed tags", () => {
  const html = renderRichTextBlock("<p>one<p>two</p></p><p>three");
  assert.doesNotMatch(html, /<p>[^<]*<p\b/i);
  assert.equal(html, "<p>one</p><p>two</p><p>three</p>");
  assert.equal(renderRichTextBlock("<p><p>x</p></p>"), "<p>x</p>");
});

test("removes dangerous elements, event handlers and raw tags", () => {
  const html = renderRichTextBlock(
    '<p onclick="alert(1)">safe<script>alert(1)</script><img src=x onerror=alert(1)></p>' +
      "<style>body{display:none}</style><iframe src=\"https://evil.test\"></iframe>",
  );
  assert.equal(html, "<p>safe</p>");
  assert.doesNotMatch(html, /script|iframe|img|style|onclick|onerror/i);
});

test("sanitizes link attributes and drops dangerous schemes", () => {
  const safe = renderRichTextBlock(
    '<p><a href="https://example.com/a?b=1&amp;c=2" title="x\' onmouseover=\'y\'" onclick="alert(1)">go</a></p>',
  );
  assert.match(
    safe,
    /^<p><a href="https:\/\/example\.com\/a\?b=1&amp;c=2" title="x&#39; onmouseover=&#39;y&#39;" rel="noopener noreferrer">go<\/a><\/p>$/,
  );
  assert.doesNotMatch(safe, /\sonclick=/i);

  for (const href of [
    "javascript:alert(1)",
    "JaVaScRiPt:alert(1)",
    "java&#115;cript:alert(1)",
    "data:text/html,<script>alert(1)</script>",
    "vbscript:msgbox(1)",
    "//evil.example/path",
  ]) {
    const html = renderRichTextBlock(`<p><a href="${href}">click</a></p>`);
    assert.doesNotMatch(html, /<a\b/i, `unexpected link for ${href}`);
    assert.match(html, /click/);
  }
});

test("renders inline output without block wrappers and plain text for metadata", () => {
  assert.equal(
    renderRichTextInline("<p>One <strong>bold</strong></p><p>Two</p>"),
    "One <strong>bold</strong><br>Two",
  );
  assert.equal(
    richTextToPlainText(
      "<h2>Title</h2><p>Hello <strong>world</strong> &amp; friends</p><ul><li>one</li><li>two</li></ul>",
    ),
    "Title Hello world & friends one two",
  );
  assert.equal(richTextToPlainText("Plain & simple 1 < 2"), "Plain & simple 1 < 2");
});
