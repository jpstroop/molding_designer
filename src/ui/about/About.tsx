import type { JSX } from "react";
import type { ReactNode } from "react";
import { useEffect } from "react";
import { useRef } from "react";
import { useDesigner } from "../state/designerContext";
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

function focusSection(section: AboutSection): void {
  const heading = document.getElementById(sectionId(section));
  heading?.focus({ preventScroll: true });
  heading?.scrollIntoView({ block: "start" });
}

/**
 * A link to a `section` of the About page, which opens the page there, over any dialog already
 * open, and moves the focus to the section's heading, scrolled to the top of the page.
 */
export function AboutLink({
  section,
  children,
}: {
  readonly section: AboutSection;
  readonly children: ReactNode;
}): JSX.Element {
  const { dispatch } = useDesigner();
  return (
    <a
      href={`#${sectionId(section)}`}
      onClick={(ev) => {
        ev.preventDefault();
        dispatch({ type: "about", section });
        focusSection(section);
      }}
    >
      {children}
    </a>
  );
}

/** The About button, which opens the About page at its start, calling any `onOpen` first. */
export function AboutButton({
  onOpen,
}: {
  readonly onOpen?: (() => void) | undefined;
}): JSX.Element {
  const { dispatch } = useDesigner();
  return (
    <button
      type="button"
      className="dtaw-button"
      onClick={() => {
        onOpen?.();
        dispatch({ type: "about", section: "intro" });
      }}
    >
      About
    </button>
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
      <div id={sectionId("intro")} tabIndex={-1}>
        <AboutIntro />
      </div>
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
 * The About page, a dialog open at `section` while there is one, and holding nothing while closed:
 * what the designer is for, its contents, why some shapes can't be cut, with a drawing for each
 * cause and case, and the sources. Opening it, or moving to a section, scrolls to that section
 * and moves the focus to its heading, or to the introduction at the start. Escape, the Close
 * button or a press outside the panel closes it.
 */
export function AboutDialog({
  section,
}: {
  readonly section: AboutSection | undefined;
}): JSX.Element {
  const { dispatch } = useDesigner();
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = dialog.current;
    if (section === undefined) {
      d?.close();
      return;
    }
    if (d?.open === false) d.showModal();
    focusSection(section);
  }, [section]);
  const close = (): void => {
    dispatch({ type: "about", section: undefined });
  };
  return (
    <dialog
      ref={dialog}
      className="dtaw-dialog dtaw-dialog-wide about"
      aria-labelledby="about-title"
      onCancel={(ev) => {
        ev.preventDefault();
        close();
      }}
      onClick={(ev) => {
        if (ev.target === ev.currentTarget) close();
      }}
    >
      <div className="dtaw-dialog-body">
        <header className="dtaw-dialog-head">
          <h2 id="about-title" className="dtaw-dialog-title">
            About
          </h2>
          <button type="button" className="dtaw-button" onClick={close}>
            Close
          </button>
        </header>
        {section !== undefined && <AboutBody />}
      </div>
    </dialog>
  );
}
