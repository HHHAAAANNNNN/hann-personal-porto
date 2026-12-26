import worksData from "./data/works.json";
import type { CaseBlock, CoverVideo, Work, WorkLink } from "../types";
import {
  boolean,
  isRecord,
  number,
  records,
  richText,
  text,
  textList,
} from "./normalize";

function normalizeBlocks(value: unknown): CaseBlock[] {
  const blocks: CaseBlock[] = [];

  for (const entry of records(value)) {
    const type = text(entry.type);

    if (type === "prose") {
      const heading = text(entry.heading);
      const body = text(entry.text);
      if (!heading && !body) continue;
      blocks.push({ type: "prose", heading, text: body });
      continue;
    }

    if (type === "image") {
      const src = text(entry.src);
      if (!src) continue;
      const caption = text(entry.caption);
      blocks.push({
        type: "image",
        src,
        alt: text(entry.alt, "Case study image"),
        ...(caption ? { caption } : {}),
      });
      continue;
    }

    if (type === "demo") {
      const apiUrl = text(entry.apiUrl);
      if (!apiUrl) continue;
      const sheetUrl = text(entry.sheetUrl);
      blocks.push({
        type: "demo",
        apiUrl,
        ...(sheetUrl ? { sheetUrl } : {}),
      });
    }
  }

  return blocks;
}

function normalizeCoverVideo(value: unknown): CoverVideo | undefined {
  if (!isRecord(value)) return undefined;
  const src = text(value.src);
  if (!src) return undefined;

  return {
    src,
    frame: Math.max(0, number(value.frame, 0)),
    title: text(value.title),
    label: text(value.label),
  };
}

function normalizeLinks(value: unknown): WorkLink[] {
  const links: WorkLink[] = [];
  for (const entry of records(value)) {
    const url = text(entry.url);
    if (!url) continue;
    links.push({ label: text(entry.label, "Open link"), url });
  }
  return links;
}

const normalized: Work[] = [];
const seenSlugs = new Set<string>();

for (const item of records(worksData)) {
  const slug = text(item.slug);
  if (!slug || seenSlugs.has(slug)) continue;

  const title = text(item.title);
  const summary = richText(item.summary);
  const cover = text(item.cover);
  const body = normalizeBlocks(item.body);
  const coverVideo = normalizeCoverVideo(item.coverVideo);
  const links = normalizeLinks(item.links);
  const tags = textList(item.tags);
  const gallery = textList(item.gallery);

  // Skip blank rows created in the admin panel; they would otherwise show up
  // as an "Untitled project" card with no cover, meta, or body.
  if (
    !title &&
    !summary &&
    !cover &&
    !coverVideo &&
    body.length === 0 &&
    links.length === 0 &&
    tags.length === 0
  ) {
    continue;
  }

  seenSlugs.add(slug);

  const livePreview = text(item.livePreview);
  const livePreviewLabel = text(item.livePreviewLabel);

  normalized.push({
    slug,
    title: title || "Untitled project",
    category: (text(item.category) || "SYSTEM DESIGN") as Work["category"],
    date: text(item.date),
    year: text(item.year),
    client: text(item.client),
    duration: text(item.duration),
    summary,
    ...(livePreview ? { livePreview } : {}),
    ...(livePreviewLabel ? { livePreviewLabel } : {}),
    ...(links.length ? { links } : {}),
    ...(coverVideo ? { coverVideo } : {}),
    cover,
    coverAlt: text(item.coverAlt, title || "Project cover"),
    gallery,
    body,
    tags,
    featured: boolean(item.featured),
  });
}

export const works: Work[] = normalized;

export function getWorkBySlug(slug: string): Work | undefined {
  return works.find((work) => work.slug === slug);
}

export function getNextWorks(slug: string, count = 2): Work[] {
  if (!works.length) return [];
  const index = works.findIndex((work) => work.slug === slug);
  if (index === -1) return works.slice(0, count);

  const next: Work[] = [];
  for (let step = 1; step < works.length && next.length < count; step += 1) {
    next.push(works[(index + step) % works.length]);
  }
  return next;
}

export const workIndex = {
  number: "02",
  label: "Portfolio 2026",
  tagline: "All Case Studies",
  titleLines: ["Selected", "work."],
  description:
    "Selected builds across mobile, web, and systems design — each one shaped from a real operational constraint and carried through to a working release.",
  moreWorksLabel: "More Works",
  moreWorksItems: ["More Works", "Case Studies", "Selected 2026", "Built to Ship"],
  livePreviewLabel: "Live Preview",
  datePrefix: "Published",
  metaLabels: {
    year: "Year",
    client: "Client",
    category: "Category",
    duration: "Product Duration",
  },
  tagsLabel: "Stack & Focus",
  galleryLabel: "Project Gallery",
  coverPlaceholder: "Cover coming soon",
  coverCaption: "Selected work / 2026",
  metaAriaLabel: "Project details",
  notFoundTitle: "Work Not Found",
  emptyLabel: "Case studies are being prepared. Check back soon.",
} as const;

export const workCategories = Array.from(
  new Set(works.map((work) => work.category)),
);
