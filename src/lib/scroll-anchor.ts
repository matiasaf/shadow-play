// The reading position as a place in the document instead of a pixel offset. The same page in
// English and Spanish has the same structure but different heights, so a reader who switches
// language is sent back to the same block (paragraph, card, section), not the same scrollY.

/** One level of the way down from <body>: how to find this child among its siblings. */
interface Step {
  /** `data-scroll-key`: a language-neutral identity, for siblings sorted by localized text. */
  key?: string;
  id?: string;
  /** Position counted from the last heading before it, so a paragraph more or less in one
   *  translation only shifts its own section. */
  heading: number;
  offset: number;
}

export interface ScrollAnchor {
  steps: Step[];
  /** How far into the block the reading line was: 0 is its top, 1 its bottom. */
  ratio: number;
  /** Pixels from the reading line down to the block, when the line fell in a gap above it. */
  gap: number;
}

/** The line whose content stays put: a bit above the middle, clear of the sticky headers. */
const readingLine = () => window.innerHeight * 0.3;

const isHeading = (el: Element) => /^H[1-6]$/.test(el.tagName);

function stepOf(el: HTMLElement): Step {
  let heading = 0;
  let offset = 0;
  for (const sibling of Array.from(el.parentElement!.children)) {
    if (isHeading(sibling)) {
      heading += 1;
      offset = 0;
    } else {
      offset += 1;
    }
    if (sibling === el) break;
  }
  return { key: el.dataset.scrollKey, id: el.id || undefined, heading, offset };
}

function findChild(parent: HTMLElement, step: Step): HTMLElement | undefined {
  const children = Array.from(parent.children) as HTMLElement[];
  const named =
    (step.key && children.find((el) => el.dataset.scrollKey === step.key)) ||
    (step.id && children.find((el) => el.id === step.id));
  if (named) return named;

  let heading = 0;
  let offset = 0;
  let closest: HTMLElement | undefined;
  for (const el of children) {
    if (isHeading(el)) {
      heading += 1;
      offset = 0;
    } else {
      offset += 1;
    }
    if (heading > step.heading) break;
    if (heading === step.heading) closest = el;
    if (heading === step.heading && offset === step.offset) return el;
  }
  return closest;
}

/** Blocks that scroll with the page: sticky and fixed ones say nothing about the position. */
function blocksOf(parent: HTMLElement) {
  return (Array.from(parent.children) as HTMLElement[]).flatMap((el) => {
    const rect = el.getBoundingClientRect();
    if (rect.height === 0) return [];
    const { display, position } = getComputedStyle(el);
    return display.startsWith('inline') || position === 'sticky' || position === 'fixed' ? [] : [{ el, rect }];
  });
}

/** The block at the reading line, or null at the top of the page, where there is nothing to keep. */
export function captureAnchor(): ScrollAnchor | null {
  if (window.scrollY <= 0) return null;
  const line = readingLine();
  const steps: Step[] = [];
  let ratio = 0;
  let current = document.body;
  for (;;) {
    const below = blocksOf(current).filter(({ rect }) => rect.bottom > line);
    const hit = below.find(({ rect }) => rect.top <= line);
    const next = hit ?? below[0];
    if (!next) return { steps, ratio, gap: 0 };
    steps.push(stepOf(next.el));
    if (!hit) return { steps, ratio: 0, gap: next.rect.top - line };
    ratio = (line - next.rect.top) / next.rect.height;
    current = next.el;
  }
}

/** Scrolls, without animation, so the anchored block is back at the reading line. */
export function restoreAnchor({ steps, ratio, gap }: ScrollAnchor) {
  let target = document.body;
  let complete = true;
  for (const step of steps) {
    const child = findChild(target, step);
    // Hidden here (a filter that did not carry over): the last visible ancestor is close enough.
    if (!child || child.getBoundingClientRect().height === 0) {
      complete = false;
      break;
    }
    target = child;
  }
  if (target === document.body) return;
  const rect = target.getBoundingClientRect();
  const into = complete ? rect.height * ratio - gap : 0;
  window.scrollTo({ top: window.scrollY + rect.top + into - readingLine(), behavior: 'instant' });
}
