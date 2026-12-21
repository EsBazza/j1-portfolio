import { skills } from "@/content/skills";
import { Section, SectionHeading } from "@/components/ui/Section";

export function Skills() {
  return (
    <Section
      id="skills"
      aria-labelledby="skills-title"
      className="border-t border-line"
    >
      <SectionHeading id="skills-title">What I build with</SectionHeading>
      <div
        data-reveal-group
        className="mt-10 border-b border-line md:mt-14 lg:mt-16"
      >
        {skills.map((group) => (
          <div
            key={group.name}
            className="grid gap-y-3 border-t border-line py-6 lg:grid-cols-4 lg:py-8"
          >
            <h3 className="caption text-faint lg:pt-2">{group.name}</h3>
            <ul className="flex flex-wrap gap-y-1 font-display text-xl font-medium tracking-tight md:text-2xl lg:col-span-3 lg:text-[1.75rem] lg:leading-[1.4]">
              {group.items.map((item) => (
                <li
                  key={item}
                  translate="no"
                  className="not-last:after:mx-2.5 not-last:after:font-normal not-last:after:text-line-strong not-last:after:content-['/'] lg:not-last:after:mx-3.5"
                >
                  {item}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </Section>
  );
}
