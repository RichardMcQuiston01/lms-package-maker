import { describe, expect, test } from 'bun:test';
import {
  checkCourseAccessibility,
  validateCourseModel,
  type CourseModel,
} from '@richardmcquiston01/lms-package-maker-model';
import { COURSE_TEMPLATES, findTemplate } from './templates';

function courseFrom(templateId: string): CourseModel {
  let next = 0;
  const template = findTemplate(templateId);
  if (template === undefined) throw new Error(`no template ${templateId}`);
  return {
    modelVersion: 1,
    id: 'c',
    title: 'T',
    description: '',
    language: 'en',
    ...template.build((): string => `id-${(next += 1)}`),
  };
}

describe('course templates', () => {
  test('ids are unique and the first is the blank course', () => {
    const ids: string[] = COURSE_TEMPLATES.map((template) => template.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids[0]).toBe('blank');
  });

  for (const template of COURSE_TEMPLATES) {
    test(`${template.id} is a valid course with no accessibility errors`, () => {
      const course: CourseModel = courseFrom(template.id);
      const checked = validateCourseModel(course);
      expect(checked.ok).toBe(true);
      expect(
        checkCourseAccessibility(course).filter(
          (issue) => issue.severity === 'error'
        )
      ).toEqual([]);
    });
  }

  test('a quiz template has a quiz to pass, and passQuiz needs one', () => {
    for (const template of COURSE_TEMPLATES) {
      const course: CourseModel = courseFrom(template.id);
      const hasQuiz: boolean = course.modules.some((courseModule) =>
        courseModule.pages.some((page) => (page.questions ?? []).length > 0)
      );
      expect(course.completion.kind === 'passQuiz').toBe(hasQuiz);
    }
  });

  test('findTemplate answers undefined for an unknown id', () => {
    expect(findTemplate('nope')).toBeUndefined();
  });
});
