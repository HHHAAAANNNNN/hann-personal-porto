import Image from "next/image";
import { ArrowUpRight } from "iconoir-react";
import Parallax from "@/components/ui/Parallax";
import { workIndex } from "@/content/works";
import type { Work } from "@/types";
import { asset } from "@/lib/asset";
import CoverVideo from "./CoverVideo";
import { works } from "@/content/works";
import { renderRichTextBlock } from "@/lib/richtext";

export default function CaseStudyHeader({ work }: { work: Work }) {
  const hasCover = Boolean(work.cover);
  const isSvg = hasCover && work.cover.toLowerCase().endsWith(".svg");
  const summaryHtml = renderRichTextBlock(work.summary);

  return (
    <header className="relative pt-8 sm:pt-12">
      {work.coverVideo ? (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-[560px] overflow-hidden"
        >
          <div className="absolute inset-0 opacity-30">
            <CoverVideo
              video={work.coverVideo}
              index=""
              total=""
              category=""
              ariaLabel=""
              playing
              overlay={false}
            />
          </div>
          <div className="absolute inset-0 bg-gradient-to-b from-background/40 via-background/70 to-background" />
        </div>
      ) : null}
      <div className="container-page relative">
        <div className="micro flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
          <span>
            {work.date
              ? `${workIndex.datePrefix} ${work.date}`
              : workIndex.label}
          </span>
          <span>{work.category}</span>
        </div>

        <div className="mt-10 grid gap-8 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-8">
            <h1 className="text-[clamp(38px,5.8vw,80px)] leading-[0.9] font-semibold tracking-[-0.035em] text-balance text-white">
              {work.title}
            </h1>
          </div>
          <div className="flex flex-col items-start gap-5 lg:col-span-4">
            {summaryHtml ? (
              <div
                className="body-copy md-content"
                dangerouslySetInnerHTML={{ __html: summaryHtml }}
              />
            ) : null}
            {work.livePreview || work.links?.length ? (
              <div className="flex flex-wrap gap-3">
                {work.livePreview ? (
                  <a
                    href={work.livePreview}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-pill btn-pill--solid"
                  >
                    {work.livePreviewLabel ?? workIndex.livePreviewLabel}
                    <ArrowUpRight width={16} height={16} aria-hidden="true" />
                  </a>
                ) : null}
                {work.links?.map((link) => (
                  <a
                    key={link.url}
                    href={link.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-pill"
                  >
                    {link.label}
                    <ArrowUpRight width={16} height={16} aria-hidden="true" />
                  </a>
                ))}
              </div>
            ) : null}
          </div>
        </div>
      </div>

      <figure className="container-page relative mt-10 sm:mt-14">
        <div className="relative aspect-[960/459] overflow-hidden border border-line bg-[#080808]">
          {work.coverVideo ? (
            <CoverVideo
              video={work.coverVideo}
              index={String(works.indexOf(work) + 1).padStart(2, "0")}
              total={String(works.length).padStart(2, "0")}
              category={work.category}
              ariaLabel={work.coverAlt}
            />
          ) : !hasCover ? (
            <div className="flex h-full w-full items-center justify-center px-6 text-center">
              <span className="micro text-muted normal-case">
                {workIndex.coverPlaceholder}
              </span>
            </div>
          ) : isSvg ? (
            <Image
              src={asset(work.cover)}
              alt={work.coverAlt}
              fill
              priority
              sizes="(max-width: 1260px) 100vw, 1200px"
              className="object-contain"
            />
          ) : (
            <Parallax
              className="h-full w-full"
              offset={16}
              scaleFrom={1.18}
              scaleTo={1.12}
            >
              <Image
                src={asset(work.cover)}
                alt={work.coverAlt}
                fill
                priority
                sizes="(max-width: 1260px) 100vw, 1200px"
                className="object-cover"
              />
            </Parallax>
          )}
        </div>
        <figcaption className="micro mt-3 flex items-center justify-between gap-4">
          <span>{workIndex.coverCaption}</span>
          {work.year ? <span>{work.year}</span> : null}
        </figcaption>
      </figure>
    </header>
  );
}
