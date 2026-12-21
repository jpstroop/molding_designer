import type { JSX } from "react";
import type { ReactNode } from "react";
import { useEffect } from "react";
import { goTo } from "../route/viewRoute";
import { hashOf } from "../route/viewRoute";
import { focusHeading } from "../route/ViewPage";
import { ViewPage } from "../route/ViewPage";
import { SourceList } from "../sources/SourceList";
import type { AboutSection } from "./aboutSection";
import { sectionId } from "./aboutSection";
import type { AboutHeading } from "./aboutText";
import type { CannotCutPart } from "./aboutText";
import { ABOUT_HEADINGS } from "./aboutText";
import { AboutIntro } from "./aboutText";
import { CannotCutIntro } from "./aboutText";
import { CASES } from "./aboutText";
import { CAUSES } from "./aboutText";
import { SourcesIntro } from "./aboutText";
import { CaseFigure } from "./CaseFigure";

/**
 * A link to a `section` of the About page, by its address, which shows the page there and moves
 * the focus to the section's heading, scrolled to the top of the page. A click with a modifier
 * key, or another button, is left to the browser, to open the address in a new tab or window.
 */
export function AboutLink({
  section,
  children,
}: {
  readonly section: AboutSection;
  readonly children: ReactNode;
}): JSX.Element {
  const route = { view: "about", section } as const;
  return (
    <a
      href={hashOf(route)}
      onClick={(ev) => {
        if (ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey || ev.button !== 0) return;
        ev.preventDefault();
        goTo(route);
        focusHeading(sectionId(section));
      }}
    >
      {children}
    </a>
  );
}

function Heading({
  section,
  level,
  children,
}: {
  readonly section: AboutSection;
  readonly level: "h3" | "h4";
  readonly children: ReactNode;
}): JSX.Element {
  const Tag = level;
  return (
    <Tag id={sectionId(section)} tabIndex={-1}>
      {children}
    </Tag>
  );
}

function Part({ part }: { readonly part: CannotCutPart }): JSX.Element {
  return (
    <section className="about-part" aria-labelledby={sectionId(part.section)}>
      <Heading section={part.section} level="h4">
        {part.title}
      </Heading>
      <CaseFigure figure={part.figure} note={part.figureNote} />
      {part.text}
      <p className="about-basis">{part.basis}</p>
    </section>
  );
}

function ContentsEntry({
  section,
  parts,
}: {
  readonly section: AboutHeading;
  readonly parts: ReadonlyArray<CannotCutPart>;
}): JSX.Element {
  return (
    <li>
      <AboutLink section={section}>{ABOUT_HEADINGS[section]}</AboutLink>
      {parts.length > 0 && (
        <ul>
          {parts.map((p) => (
            <li key={p.section}>
              <AboutLink section={p.section}>{p.title}</AboutLink>
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}

function AboutBody(): JSX.Element {
  return (
    <div className="about-text">
      <AboutIntro />
      <nav aria-label="Contents">
        <ul>
          <ContentsEntry section="cannotCut" parts={CAUSES} />
          <ContentsEntry section="cases" parts={CASES} />
          <ContentsEntry section="sources" parts={[]} />
        </ul>
      </nav>
      <Heading section="cannotCut" level="h3">
        {ABOUT_HEADINGS.cannotCut}
      </Heading>
      <CannotCutIntro />
      {CAUSES.map((p) => (
        <Part key={p.section} part={p} />
      ))}
      <Heading section="cases" level="h3">
        {ABOUT_HEADINGS.cases}
      </Heading>
      {CASES.map((p) => (
        <Part key={p.section} part={p} />
      ))}
      <Heading section="sources" level="h3">
        {ABOUT_HEADINGS.sources}
      </Heading>
      <SourcesIntro />
      <SourceList />
    </div>
  );
}

/**
 * The About page, shown in place of the workspace at `section`: what the designer is for, its
 * contents, why some shapes can't be cut, with a drawing for each cause and case, and the sources.
 * Opening it, or moving to a section, scrolls to that section and moves the focus to its heading;
 * the page's title is the heading of its start.
 */
export function AboutView({ section }: { readonly section: AboutSection }): JSX.Element {
  useEffect(() => {
    focusHeading(sectionId(section));
  }, [section]);
  return (
    <ViewPage titleId={sectionId("intro")} title="About" className="about">
      <AboutBody />
    </ViewPage>
  );
}
