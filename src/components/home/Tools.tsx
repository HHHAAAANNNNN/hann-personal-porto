import Reveal from "@/components/ui/Reveal";
import SkillBar from "./SkillBar";
import { tools } from "@/content/tools";
import { toolsCopy } from "@/content/home";
import { renderRichTextBlock } from "@/lib/richtext";

export default function Tools() {
  if (!tools.length) return null;

  return (
    <section id="tools" className="section scroll-mt-20">
      <div className="container-page">
        <Reveal>
          <div className="flex items-center justify-between gap-6 border-b border-line pb-4">
            <p className="section-label flex items-center gap-3">
              <span className="text-white">{toolsCopy.number}</span>
              <span aria-hidden="true">{"//"}</span>
              <span>{toolsCopy.label}</span>
            </p>
            <p className="section-label text-right">{toolsCopy.tagline}</p>
          </div>
        </Reveal>

        <div className="mt-10 grid gap-10 lg:grid-cols-12 lg:gap-12">
          <div className="lg:sticky lg:top-28 lg:col-span-5 lg:self-start">
            <Reveal variant="clip" duration={0.95}>
              <h2 className="text-[clamp(34px,4.1vw,58px)] leading-[0.88] font-semibold tracking-[-0.025em] text-white uppercase">
                {toolsCopy.titleLines[0]}
                <br />
                {toolsCopy.titleLines[1]}
              </h2>
            </Reveal>
            <Reveal delay={0.08}>
              <p className="body-copy mt-6 max-w-[38ch] text-balance">
                {toolsCopy.description}
              </p>
            </Reveal>
          </div>

          <div className="border-t border-line lg:col-span-7">
            {tools.map((tool, index) => {
              const descriptionHtml = renderRichTextBlock(tool.description);
              return (
                <Reveal key={tool.id} delay={index * 0.035}>
                  <article className="group border-b border-line py-7">
                    <div className="grid gap-2 sm:grid-cols-12 sm:items-baseline sm:gap-4">
                      <span className="micro sm:col-span-1">
                        {String(index + 1).padStart(2, "0")}
                      </span>
                      <h3 className="text-[24px] leading-none font-semibold tracking-[-0.02em] text-white transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:translate-x-1 sm:col-span-5">
                        {tool.name}
                      </h3>
                      <p className="micro text-white normal-case sm:col-span-4">
                        {tool.category}
                      </p>
                      <p className="micro text-left tabular-nums text-white sm:col-span-2 sm:text-right">
                        {tool.proficiency}%
                      </p>
                    </div>

                    <div className="mt-5 grid gap-4 sm:grid-cols-12 sm:items-center sm:gap-4">
                      {descriptionHtml ? (
                        <div
                          className="body-copy md-content text-[16px] sm:col-span-5 sm:col-start-2"
                          dangerouslySetInnerHTML={{ __html: descriptionHtml }}
                        />
                      ) : null}
                      <SkillBar
                        name={tool.name}
                        proficiency={tool.proficiency}
                        ariaSuffix={toolsCopy.progressAriaSuffix}
                        delay={index * 0.06}
                      />
                    </div>
                  </article>
                </Reveal>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
