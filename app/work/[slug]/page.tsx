import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import CTA from "@/components/home/CTA";
import CaseBody from "@/components/work/CaseBody";
import CaseStudyHeader from "@/components/work/CaseStudyHeader";
import MetaRow from "@/components/work/MetaRow";
import MoreWorks from "@/components/work/MoreWorks";
import { getWorkBySlug, works, workIndex } from "@/content/works";
import { asset } from "@/lib/asset";
import { richTextToPlainText } from "@/lib/richtext";

type WorkPageProps = {
  params: Promise<{ slug: string }>;
};

export const dynamicParams = false;

export function generateStaticParams() {
  return works.map((work) => ({ slug: work.slug }));
}

export async function generateMetadata({
  params,
}: WorkPageProps): Promise<Metadata> {
  const { slug } = await params;
  const work = getWorkBySlug(slug);

  if (!work) {
    return { title: workIndex.notFoundTitle };
  }

  const coverImage = work.cover ? asset(work.cover) : "";
  const summary = richTextToPlainText(work.summary);

  return {
    title: work.title,
    description: summary,
    openGraph: {
      type: "article",
      title: work.title,
      description: summary,
      ...(coverImage
        ? { images: [{ url: coverImage, alt: work.coverAlt }] }
        : {}),
    },
    twitter: {
      card: "summary_large_image",
      title: work.title,
      description: summary,
      ...(coverImage ? { images: [coverImage] } : {}),
    },
  };
}

export default async function WorkPage({ params }: WorkPageProps) {
  const { slug } = await params;
  const work = getWorkBySlug(slug);

  if (!work) {
    notFound();
  }

  return (
    <>
      <article className="pb-4">
        <CaseStudyHeader work={work} />
        <MetaRow work={work} />
        <CaseBody blocks={work.body} />

        {work.gallery.length ? (
          <section
            aria-label={workIndex.galleryLabel}
            className="container-page mt-12 sm:mt-16"
          >
            <div className="mx-auto grid max-w-[880px] gap-4 sm:grid-cols-2">
              {work.gallery.map((src, index) => (
                <figure
                  key={`${src}-${index}`}
                  className={
                    index === 0 && work.gallery.length % 2 === 1
                      ? "sm:col-span-2"
                      : undefined
                  }
                >
                  <div className="relative aspect-[960/540] overflow-hidden border border-line bg-surface">
                    <Image
                      src={asset(src)}
                      alt={`${work.title} — gallery image ${index + 1}`}
                      fill
                      loading="lazy"
                      sizes="(max-width: 880px) 100vw, 440px"
                      className="object-cover"
                    />
                  </div>
                </figure>
              ))}
            </div>
          </section>
        ) : null}

        {work.tags.length ? (
          <div className="container-page mt-12 sm:mt-16">
            <div className="mx-auto flex max-w-[880px] flex-wrap items-center gap-2 border-t border-line pt-5">
              <span className="micro mr-1">{workIndex.tagsLabel} /</span>
              {work.tags.map((tag) => (
                <span
                  key={tag}
                  className="micro border border-line px-3 py-1.5 text-white normal-case"
                >
                  {tag}
                </span>
              ))}
            </div>
          </div>
        ) : null}
      </article>

      <MoreWorks currentSlug={work.slug} />
      <CTA />
    </>
  );
}
