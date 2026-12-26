import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const SUPPORTED_TYPES = new Set([
  "text",
  "textarea",
  "image",
  "gallery",
  "file",
  "tags",
  "number",
  "markdown",
  "richtext",
]);

const schema = JSON.parse(
  fs.readFileSync(path.join(root, "data/schema.json"), "utf8"),
);

const SOURCE_FILES = [
  "app",
  "src",
].flatMap((dir) => walk(path.join(root, dir)));

function walk(dir) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) files.push(...walk(full));
    else if (/\.(tsx?|json)$/.test(entry.name)) files.push(full);
  }
  return files;
}

const sourceText = SOURCE_FILES.filter(
  (file) => !file.includes(`${path.sep}content${path.sep}data${path.sep}`),
)
  .map((file) => fs.readFileSync(file, "utf8"))
  .join("\n");

const componentText = walk(path.join(root, "src/components"))
  .concat(walk(path.join(root, "app")))
  .filter((file) => /\.tsx?$/.test(file))
  .map((file) => fs.readFileSync(file, "utf8"))
  .join("\n");

function readData(file) {
  return JSON.parse(fs.readFileSync(path.join(root, file), "utf8"));
}

test("schema uses only supported Gitara field types", () => {
  assert.equal(schema.version, "1.0");
  assert.ok(Array.isArray(schema.collections) && schema.collections.length >= 7);
  const ids = new Set();
  for (const collection of schema.collections) {
    assert.ok(collection.id, "collection id required");
    assert.ok(!ids.has(collection.id), `duplicate collection ${collection.id}`);
    ids.add(collection.id);
    assert.ok(["single", "list"].includes(collection.type));
    assert.ok(collection.file.startsWith("src/content/data/"));
    assert.ok(fs.existsSync(path.join(root, collection.file)), collection.file);
    assert.ok(Array.isArray(collection.fields) && collection.fields.length > 0);

    const keys = new Set();
    for (const field of collection.fields) {
      assert.ok(field.key, `field key missing in ${collection.id}`);
      assert.ok(!keys.has(field.key), `duplicate field ${collection.id}.${field.key}`);
      keys.add(field.key);
      assert.ok(
        SUPPORTED_TYPES.has(field.type),
        `unsupported type ${field.type} in ${collection.id}.${field.key}`,
      );
      assert.ok(field.label, `label missing in ${collection.id}.${field.key}`);
    }

    if (collection.preview) {
      assert.equal(collection.type, "single", "preview is for single collections");
    }
  }
});

test("every schema field maps to real JSON data and frontend usage", () => {
  for (const collection of schema.collections) {
    const data = readData(collection.file);
    if (collection.type === "single") {
      assert.ok(data && typeof data === "object" && !Array.isArray(data));
    } else {
      assert.ok(Array.isArray(data) && data.length > 0);
    }

    for (const field of collection.fields) {
      const present =
        collection.type === "single"
          ? Object.prototype.hasOwnProperty.call(data, field.key)
          : data.some((item) =>
              Object.prototype.hasOwnProperty.call(item, field.key),
            );

      const usagePattern = new RegExp(
        `(?:\\.${field.key}\\b|\\[["']${field.key}["']\\]|\\b${field.key}\\b)`,
      );
      const usedInFrontend =
        usagePattern.test(sourceText) || usagePattern.test(componentText);
      assert.ok(usedInFrontend, `${collection.id}.${field.key} is not used by frontend`);

      // works.gallery is fully rendered by the case-study page; current data
      // simply has no gallery entries yet, so it is the only allowed empty field.
      if (collection.id === "works" && field.key === "gallery") continue;
      assert.ok(present, `${collection.id}.${field.key} absent from ${collection.file}`);
    }
  }
});

test("unsupported/legacy object arrays stay out of schema and are preserved", () => {
  const schemaFields = Object.fromEntries(
    schema.collections.map((collection) => [
      collection.id,
      new Set(collection.fields.map((field) => field.key)),
    ]),
  );

  // Legacy/nested properties intentionally preserved untouched in JSON.
  for (const key of ["resumePages", "socials"]) {
    assert.ok(!schemaFields.site.has(key), `${key} should stay an unknown property`);
    assert.ok(Object.prototype.hasOwnProperty.call(readData("src/content/data/site.json"), key));
  }
  for (const key of ["paragraphs", "facts", "kicker", "title"]) {
    assert.ok(!schemaFields.about.has(key), `${key} should stay an unknown property`);
    assert.ok(Object.prototype.hasOwnProperty.call(readData("src/content/data/about.json"), key));
  }
  for (const key of ["phases", "title"]) {
    assert.ok(!schemaFields.approach.has(key), `${key} should stay an unknown property`);
    assert.ok(Object.prototype.hasOwnProperty.call(readData("src/content/data/approach.json"), key));
  }
  const works = readData("src/content/data/works.json");
  for (const key of ["body", "coverVideo", "links", "featured"]) {
    assert.ok(!schemaFields.works.has(key));
    assert.ok(works.some((work) => Object.prototype.hasOwnProperty.call(work, key)));
  }
  assert.ok(fs.existsSync(path.join(root, "src/content/data/story.json")));
  const story = readData("src/content/data/story.json");
  for (const key of ["quote", "gallery", "imageMarquee"]) {
    assert.ok(Object.prototype.hasOwnProperty.call(story, key));
  }
});

test("long narrative fields use non-textarea editable types", () => {
  const typeOf = (collectionId, fieldKey) => {
    const collection = schema.collections.find((item) => item.id === collectionId);
    const field = collection?.fields.find((item) => item.key === fieldKey);
    assert.ok(field, `${collectionId}.${fieldKey} exists in schema`);
    return field.type;
  };

  for (const key of ["summary"]) assert.equal(typeOf("works", key), "richtext");
  for (const id of ["services", "tools"]) {
    assert.equal(typeOf(id, "description"), "richtext");
  }
  for (const [id, key] of [
    ["about", "statement"],
    ["approach", "intro"],
    ["experience", "description"],
  ]) {
    assert.equal(typeOf(id, key), "markdown");
  }

  // Short/structured fields must stay non-richtext.
  for (const collection of schema.collections) {
    for (const field of collection.fields) {
      if (
        ["works.summary", "services.description", "tools.description"].includes(
          `${collection.id}.${field.key}`,
        )
      ) {
        continue;
      }
      assert.notEqual(
        field.type,
        "richtext",
        `${collection.id}.${field.key} should not be richtext`,
      );
    }
  }
});

test("visual-editing preview is enabled only for marked single collections", () => {
  const previewCollections = schema.collections.filter(
    (collection) => collection.preview,
  );
  assert.deepEqual(
    previewCollections.map((collection) => collection.id).sort(),
    ["approach", "site"],
  );

  const markers = [
    ...componentText.matchAll(/data-gitara=["']([^"']+)["']/g),
    ...componentText.matchAll(/gitara:\s*["']([^"']+)["']/g),
    ...componentText.matchAll(/labelGitara=["']([^"']+)["']/g),
  ]
    .map((match) => match[1])
    .filter((value) => value.includes("."));
  assert.ok(markers.length >= 5);

  for (const marker of markers) {
    const [collectionId, fieldKey] = marker.split(".");
    const collection = schema.collections.find((item) => item.id === collectionId);
    assert.ok(collection, `marker ${marker} has unknown collection`);
    assert.equal(collection.preview, true, `collection ${collectionId} needs preview: true`);
    const field = collection.fields.find((item) => item.key === fieldKey);
    assert.ok(field, `marker ${marker} has unknown field`);
    assert.ok(
      ["text", "textarea"].includes(field.type),
      `preview.js only binds text/textarea fields (${marker})`,
    );
  }
});

test("CV schema uses a single PDF file field without preview image upload", () => {
  const site = schema.collections.find((collection) => collection.id === "site");
  const resume = site.fields.find((field) => field.key === "resumeUrl");
  assert.equal(resume.type, "file");
  assert.match(resume.accept, /\.pdf/);
  assert.match(resume.accept, /application\/pdf/);
  assert.equal(resume.folder, "public");
  assert.ok(!site.fields.some((field) => /preview|resumePages/i.test(field.key)));
});
