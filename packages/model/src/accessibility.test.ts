import { describe, expect, test } from 'bun:test';
import { checkCourseAccessibility } from './accessibility.js';
import type { CourseModel } from './types.js';

function courseOf(
  ...pages: { id?: string; title?: string; html: string }[]
): CourseModel {
  return {
    modelVersion: 1,
    id: 'c',
    title: 'Course',
    description: '',
    language: 'en',
    completion: { kind: 'viewAll' },
    modules: [
      {
        id: 'm1',
        title: 'Module',
        pages: pages.map((page, index) => ({
          id: page.id ?? `p${index + 1}`,
          title: page.title ?? `Page ${index + 1}`,
          html: page.html,
        })),
      },
    ],
  };
}

const rulesFor = (html: string): string[] =>
  checkCourseAccessibility(courseOf({ html })).map((issue) => issue.rule);

describe('checkCourseAccessibility', () => {
  test('finds nothing in well-made content', () => {
    const html = `<h3>Topic</h3><p>Read <a href="/g">the safety guide</a>.</p>
<img src="media/a.png" alt="A forklift with its forks lowered"><h4>Detail</h4>
<table><tr><th>Name</th><th>Score</th></tr><tr><td>Ada</td><td>9</td></tr></table>
<img src="media/b.png" alt="">`;
    expect(rulesFor(html)).toEqual([]);
  });

  test('an image without alt is an error; an empty alt is decoration and fine', () => {
    const [issue, ...rest] = checkCourseAccessibility(
      courseOf({
        html: '<img src="media/a.png"><img src="media/b.png" alt="">',
      })
    );
    expect(rest).toEqual([]);
    expect(issue).toMatchObject({
      rule: 'image-alt',
      severity: 'error',
      criterion: '1.1.1',
      pageId: 'p1',
      pageTitle: 'Page 1',
    });
    expect(issue?.message).toContain('media/a.png');
  });

  test('alt text that is a file name is a warning', () => {
    expect(rulesFor('<img src="x.png" alt="IMG_2041.JPG">')).toEqual([
      'image-alt-filename',
    ]);
  });

  test('a link needs text; an image with alt text inside counts', () => {
    expect(rulesFor('<a href="/x"></a>')).toEqual(['link-name']);
    expect(rulesFor('<a href="/x">  </a>')).toEqual(['link-name']);
    expect(
      rulesFor('<a href="/x"><img src="a.png" alt="Open the map"></a>')
    ).toEqual([]);
    expect(rulesFor('<a href="/x"><img src="a.png" alt=""></a>')).toEqual([
      'link-name',
    ]);
  });

  test('generic link text is a warning', () => {
    for (const text of ['here', 'Click here', 'Read more']) {
      expect(rulesFor(`<a href="/x">${text}</a>`)).toEqual(['link-purpose']);
    }
    expect(rulesFor('<a href="/x">here is the guide</a>')).toEqual([]);
  });

  test('headings: empty, skipped levels and starting below H3', () => {
    expect(rulesFor('<h3></h3>')).toEqual(['heading-empty']);
    expect(rulesFor('<h3>A</h3><h5>C</h5>')).toEqual(['heading-order']);
    expect(rulesFor('<h3>A</h3><h4>B</h4><h3>C</h3><h4>D</h4>')).toEqual([]);
    const [first] = checkCourseAccessibility(
      courseOf({ html: '<h5>Late</h5>' })
    );
    expect(first?.rule).toBe('heading-order');
    expect(first?.message).toContain('should start at H3');
  });

  test('a table needs header cells', () => {
    expect(rulesFor('<table><tr><td>a</td></tr></table>')).toEqual([
      'table-headers',
    ]);
    expect(
      rulesFor(
        '<table><tr><td>a</td></tr></table><table><tr><th>b</th></tr></table>'
      )
    ).toEqual(['table-headers']);
  });

  test('video and audio need captions or a transcript, which only a person can check', () => {
    const video = checkCourseAccessibility(
      courseOf({ html: '<video src="media/v.mp4" controls></video>' })
    );
    expect(video.map((i) => [i.rule, i.severity, i.criterion])).toEqual([
      ['video-captions', 'warning', '1.2.2'],
    ]);
    const audio = checkCourseAccessibility(
      courseOf({ html: '<audio src="media/a.mp3" controls></audio>' })
    );
    expect(audio.map((i) => [i.rule, i.criterion])).toEqual([
      ['audio-transcript', '1.2.1'],
    ]);
  });

  test('autoplay is an error', () => {
    expect(rulesFor('<audio src="a.mp3" autoplay controls></audio>')).toContain(
      'media-autoplay'
    );
  });

  test('duplicate page titles are a warning on the later page', () => {
    const issues = checkCourseAccessibility(
      courseOf(
        { title: 'Safety', html: '<p>a</p>' },
        { title: ' safety ', html: '<p>b</p>' }
      )
    );
    expect(issues).toHaveLength(1);
    expect(issues[0]).toMatchObject({
      rule: 'page-title-unique',
      pageId: 'p2',
    });
  });

  test('an invalid course language is an error', () => {
    const issues = checkCourseAccessibility({
      ...courseOf({ html: '<p>a</p>' }),
      language: 'english please',
    });
    expect(issues.map((i) => i.rule)).toEqual(['language']);
    expect(
      checkCourseAccessibility({
        ...courseOf({ html: '<p>a</p>' }),
        language: 'fr-CA',
      })
    ).toEqual([]);
  });

  test('reports the page and module of each problem, in course order', () => {
    const issues = checkCourseAccessibility(
      courseOf(
        { html: '<p>ok</p>' },
        { html: '<img src="a.png">' },
        { html: '<a href="/x"></a>' }
      )
    );
    expect(issues.map((i) => [i.pageId, i.moduleId, i.rule])).toEqual([
      ['p2', 'm1', 'image-alt'],
      ['p3', 'm1', 'link-name'],
    ]);
  });

  test('copes with odd markup: single quotes, uppercase tags, no closing tag', () => {
    expect(rulesFor("<IMG SRC='a.png'>")).toEqual(['image-alt']);
    expect(rulesFor('<a href="/x">unclosed')).toEqual([]);
    expect(rulesFor('<p>a < b and c > d</p>')).toEqual([]);
  });
});
