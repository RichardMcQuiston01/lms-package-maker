import type { CourseModel, Module, Page } from './types.js';

/**
 * - `error`: a definite WCAG 2.2 A or AA failure that can be seen in the page's
 *   HTML (for example an image with no `alt` attribute).
 * - `warning`: something that often fails but needs a person to judge (for
 *   example whether link text makes sense out of context, or whether a video
 *   has captions).
 */
export type AccessibilitySeverity = 'error' | 'warning';

export interface AccessibilityIssue {
  /** Stable name of the check, for filtering and tests. */
  readonly rule: string;
  readonly severity: AccessibilitySeverity;
  /** The WCAG 2.2 success criterion, for example `1.1.1`. */
  readonly criterion: string;
  readonly moduleId: string;
  readonly pageId: string;
  readonly pageTitle: string;
  /** What is wrong, in plain words. */
  readonly message: string;
  /** What to do about it. */
  readonly fix: string;
}

interface Tag {
  readonly name: string;
  readonly closing: boolean;
  readonly attributes: ReadonlyMap<string, string>;
  /** Position of the tag in the page HTML. */
  readonly start: number;
  readonly end: number;
}

const TAG_PATTERN =
  /<(\/?)([a-zA-Z][a-zA-Z0-9]*)((?:"[^"]*"|'[^']*'|[^'">])*)>/g;
const ATTRIBUTE_PATTERN =
  /([a-zA-Z_:][-a-zA-Z0-9_:.]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g;

function readAttributes(source: string): ReadonlyMap<string, string> {
  const attributes = new Map<string, string>();
  for (const match of source.matchAll(ATTRIBUTE_PATTERN)) {
    const name: string = (match[1] ?? '').toLowerCase();
    attributes.set(name, match[2] ?? match[3] ?? match[4] ?? '');
  }
  return attributes;
}

/** Splits page HTML into tags; the checks need the tags and the text between them. */
function readTags(html: string): Tag[] {
  const tags: Tag[] = [];
  for (const match of html.matchAll(TAG_PATTERN)) {
    const start: number = match.index ?? 0;
    tags.push({
      name: (match[2] ?? '').toLowerCase(),
      closing: match[1] === '/',
      attributes: readAttributes(match[3] ?? ''),
      start,
      end: start + match[0].length,
    });
  }
  return tags;
}

/** The visible text between two positions of the HTML, without tags. */
function textBetween(html: string, from: number, to: number): string {
  return html
    .slice(from, to)
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Where the element opened by `tags[index]` closes, or the end of the HTML. */
function closingTagIndex(tags: readonly Tag[], index: number): number {
  const open: Tag | undefined = tags[index];
  if (open === undefined) {
    return -1;
  }
  let depth = 0;
  for (let next = index; next < tags.length; next += 1) {
    const tag: Tag | undefined = tags[next];
    if (tag === undefined || tag.name !== open.name) {
      continue;
    }
    depth += tag.closing ? -1 : 1;
    if (depth === 0) {
      return next;
    }
  }
  return -1;
}

const GENERIC_LINK_TEXT: readonly string[] = [
  'click here',
  'here',
  'read more',
  'more',
  'link',
  'this link',
  'learn more',
  'click',
];

const IMAGE_FILE_NAME = /\.(png|jpe?g|gif|webp|svg|bmp|avif)$/i;

/** A page's own headings start at h3, because the player shows the page title as h2. */
const FIRST_HEADING_LEVEL = 3;

function checkPage(courseModule: Module, page: Page): AccessibilityIssue[] {
  const html: string = page.html;
  const tags: Tag[] = readTags(html);
  const issues: AccessibilityIssue[] = [];
  const report = (
    rule: string,
    severity: AccessibilitySeverity,
    criterion: string,
    message: string,
    fix: string
  ): void => {
    issues.push({
      rule,
      severity,
      criterion,
      moduleId: courseModule.id,
      pageId: page.id,
      pageTitle: page.title,
      message,
      fix,
    });
  };

  let previousHeading: number = FIRST_HEADING_LEVEL - 1;
  tags.forEach((tag: Tag, index: number): void => {
    if (tag.closing) {
      return;
    }
    switch (tag.name) {
      case 'img': {
        const alt: string | undefined = tag.attributes.get('alt');
        const source: string = tag.attributes.get('src') ?? '';
        if (alt === undefined) {
          report(
            'image-alt',
            'error',
            '1.1.1',
            `An image${source === '' ? '' : ` (${shorten(source)})`} has no alternative text.`,
            'Describe what the image shows in its alt text, or leave the alt text empty (alt="") when the image is only decoration.'
          );
        } else if (alt.trim() !== '' && IMAGE_FILE_NAME.test(alt.trim())) {
          report(
            'image-alt-filename',
            'warning',
            '1.1.1',
            `An image's alternative text "${shorten(alt)}" looks like a file name.`,
            'Replace it with a short description of what the image shows.'
          );
        }
        break;
      }
      case 'a': {
        // Without a closing tag the link runs to the end of the page.
        const close: number = closingTagIndex(tags, index);
        const inner: string = textBetween(
          html,
          tag.end,
          close === -1 ? html.length : (tags[close]?.start ?? html.length)
        );
        const imageAlt: string = tags
          .slice(index + 1, close === -1 ? tags.length : close)
          .filter((inside: Tag): boolean => inside.name === 'img')
          .map((inside: Tag): string => inside.attributes.get('alt') ?? '')
          .join(' ')
          .trim();
        const name: string = `${inner} ${imageAlt}`.trim();
        if (name === '' && tag.attributes.get('aria-label') === undefined) {
          report(
            'link-name',
            'error',
            '2.4.4',
            `A link${tag.attributes.has('href') ? ` to ${shorten(tag.attributes.get('href') ?? '')}` : ''} has no text.`,
            'Put words in the link that say where it goes.'
          );
        } else if (GENERIC_LINK_TEXT.includes(name.toLowerCase())) {
          report(
            'link-purpose',
            'warning',
            '2.4.4',
            `A link says only "${name}".`,
            'Say where the link goes in the link text, for example "the safety guide" instead of "here".'
          );
        }
        break;
      }
      case 'h3':
      case 'h4':
      case 'h5':
      case 'h6': {
        const level: number = Number(tag.name.slice(1));
        const close: number = closingTagIndex(tags, index);
        const text: string = textBetween(
          html,
          tag.end,
          close === -1 ? html.length : (tags[close]?.start ?? html.length)
        );
        const hasImage: boolean = tags
          .slice(index + 1, close === -1 ? tags.length : close)
          .some((inside: Tag): boolean => inside.name === 'img');
        if (text === '' && !hasImage) {
          report(
            'heading-empty',
            'error',
            '2.4.6',
            `An empty ${tag.name.toUpperCase()} heading.`,
            'Add heading text or remove the heading.'
          );
        }
        if (level > previousHeading + 1) {
          report(
            'heading-order',
            'warning',
            '1.3.1',
            previousHeading < FIRST_HEADING_LEVEL
              ? `The first heading is a ${tag.name.toUpperCase()}; the page title above it is a level 2 heading, so headings should start at H3.`
              : `A heading jumps from H${previousHeading} to ${tag.name.toUpperCase()}${text === '' ? '' : ` ("${shorten(text)}")`}.`,
            'Use headings in order, without skipping a level.'
          );
        }
        previousHeading = level;
        break;
      }
      case 'table': {
        const close: number = closingTagIndex(tags, index);
        const inside: Tag[] = tags.slice(
          index + 1,
          close === -1 ? tags.length : close
        );
        if (!inside.some((cell: Tag): boolean => cell.name === 'th')) {
          report(
            'table-headers',
            'error',
            '1.3.1',
            'A table has no header cells.',
            'Make the first row (or column) header cells so screen readers can name each value.'
          );
        }
        break;
      }
      case 'video': {
        report(
          'video-captions',
          'warning',
          '1.2.2',
          'A video needs captions, and either audio description or a text version of what it shows. The editor cannot add caption tracks yet, so this cannot be checked.',
          'Put a full transcript (speech and important visuals) in the page text beside the video.'
        );
        break;
      }
      case 'audio': {
        report(
          'audio-transcript',
          'warning',
          '1.2.1',
          'Audio needs a text transcript.',
          'Put a full transcript in the page text beside the audio.'
        );
        break;
      }
      default:
        break;
    }
    if (
      (tag.name === 'video' || tag.name === 'audio') &&
      tag.attributes.has('autoplay')
    ) {
      report(
        'media-autoplay',
        'error',
        '1.4.2',
        `A ${tag.name} starts playing by itself.`,
        'Remove autoplay so the learner chooses when it plays.'
      );
    }
  });
  return issues;
}

function shorten(text: string): string {
  return text.length > 40 ? `${text.slice(0, 37)}...` : text;
}

/** A BCP 47 tag, loosely: a language, then optional subtags. */
const LANGUAGE_TAG = /^[A-Za-z]{2,3}(-[A-Za-z0-9]{2,8})*$/;

/**
 * Checks a course for accessibility problems an author can fix, against WCAG
 * 2.2 A and AA. It reads the page HTML, so it can find a missing `alt`, an
 * empty link, a skipped heading level or a table without header cells, and it
 * points at the things only a person can judge (captions, whether link text
 * makes sense). It does not replace testing with a screen reader; the
 * generated player is checked separately.
 */
export function checkCourseAccessibility(
  course: CourseModel
): AccessibilityIssue[] {
  const issues: AccessibilityIssue[] = [];
  const firstModule: Module | undefined = course.modules[0];
  const firstPage: Page | undefined = firstModule?.pages[0];
  if (
    firstModule !== undefined &&
    firstPage !== undefined &&
    !LANGUAGE_TAG.test(course.language)
  ) {
    issues.push({
      rule: 'language',
      severity: 'error',
      criterion: '3.1.1',
      moduleId: firstModule.id,
      pageId: firstPage.id,
      pageTitle: firstPage.title,
      message: `The course language "${course.language}" is not a valid language code.`,
      fix: 'Use a code such as "en" or "fr-CA" so screen readers pronounce the text correctly.',
    });
  }
  const titles = new Map<string, string>();
  for (const courseModule of course.modules) {
    for (const page of courseModule.pages) {
      issues.push(...checkPage(courseModule, page));
      const key: string = page.title.trim().toLowerCase();
      const earlier: string | undefined = titles.get(key);
      if (earlier !== undefined) {
        issues.push({
          rule: 'page-title-unique',
          severity: 'warning',
          criterion: '2.4.6',
          moduleId: courseModule.id,
          pageId: page.id,
          pageTitle: page.title,
          message: `Another page is also titled "${page.title}".`,
          fix: 'Give each page a title that says what is on it, so learners can tell the entries in the contents list apart.',
        });
      } else {
        titles.set(key, page.id);
      }
    }
  }
  return issues;
}
