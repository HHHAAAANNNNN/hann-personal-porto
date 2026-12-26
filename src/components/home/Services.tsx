import Reveal from "@/components/ui/Reveal";
import SectionHeader from "@/components/layout/SectionHeader";
import { services } from "@/content/services";
import { servicesCopy } from "@/content/home";
import { renderRichTextBlock } from "@/lib/richtext";

export default function Services() {
  if (!services.length) return null;

  return (
    <section id="services" className="section scroll-mt-20 border-t border-line">
      <div className="container-page">
        <Reveal>
          <SectionHeader
            number={servicesCopy.number}
            label={servicesCopy.label}
            tagline={servicesCopy.tagline}
            title={
              <>
                {servicesCopy.titleLines[0]}
                <br />
                {servicesCopy.titleLines[1]}
              </>
            }
            description={servicesCopy.description}
          />
        </Reveal>

        <div className="mt-10 border-t border-line">
          {services.map((service, index) => {
            const descriptionHtml = renderRichTextBlock(service.description);
            return (
              <Reveal key={service.id} delay={index * 0.035}>
                <article className="group grid gap-4 border-b border-line py-7 transition-colors duration-300 md:grid-cols-12 md:items-start md:gap-6">
                  <span className="micro pt-2 md:col-span-1">
                    {service.index}
                  </span>
                  <h3 className="text-[clamp(24px,3vw,32px)] leading-none font-semibold tracking-[-0.02em] text-white transition-transform duration-300 ease-out group-hover:translate-x-1.5 md:col-span-4">
                    {service.title}
                  </h3>
                  {descriptionHtml ? (
                    <div
                      className="body-copy md-content md:col-span-6 md:col-start-7"
                      dangerouslySetInnerHTML={{ __html: descriptionHtml }}
                    />
                  ) : null}
                </article>
              </Reveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}
