import type {
  CourseModel,
  Page,
  Question,
} from '@richardmcquiston01/lms-package-maker-model';

/** A starting point for a new course. */
export interface CourseTemplate {
  readonly id: string;
  readonly label: string;
  readonly description: string;
  /** Builds the course body; the caller supplies identity and ids. */
  readonly build: (
    newId: () => string
  ) => Pick<CourseModel, 'completion' | 'modules' | 'theme' | 'sequencing'>;
}

function page(
  newId: () => string,
  title: string,
  html: string,
  questions?: readonly Question[]
): Page {
  return {
    id: newId(),
    title,
    html,
    ...(questions === undefined ? {} : { questions }),
  };
}

function singleChoice(
  newId: () => string,
  prompt: string,
  right: string,
  wrong: readonly string[],
  explanation: string
): Question {
  const correctId: string = newId();
  return {
    id: newId(),
    kind: 'single',
    prompt,
    choices: [
      { id: correctId, text: right },
      ...wrong.map((text: string) => ({ id: newId(), text })),
    ],
    correctChoiceIds: [correctId],
    points: 1,
    explanation,
  };
}

export const BLANK_TEMPLATE_ID = 'blank';

export const COURSE_TEMPLATES: readonly CourseTemplate[] = [
  {
    id: BLANK_TEMPLATE_ID,
    label: 'Blank course',
    description:
      'One module with one empty page. Complete by viewing every page.',
    build: (newId) => ({
      completion: { kind: 'viewAll' },
      modules: [
        {
          id: newId(),
          title: 'Module 1',
          pages: [
            page(newId, 'Welcome', '<p>Start writing your first page.</p>'),
          ],
        },
      ],
    }),
  },
  {
    id: 'lesson-quiz',
    label: 'Lesson with a quiz',
    description:
      'A short lesson followed by a graded quiz. Passed at 80% to complete.',
    build: (newId) => ({
      completion: { kind: 'passQuiz', minScorePercent: 80 },
      modules: [
        {
          id: newId(),
          title: 'Lesson',
          pages: [
            page(
              newId,
              'What you will learn',
              '<h3>Goals</h3><p>Describe what the learner will be able to do by the end.</p><ul><li>First goal</li><li>Second goal</li></ul>'
            ),
            page(
              newId,
              'The lesson',
              '<h3>Topic</h3><p>Explain the idea in short paragraphs. Add images with a description, and keep link text meaningful.</p>'
            ),
          ],
        },
        {
          id: newId(),
          title: 'Check your knowledge',
          pages: [
            page(
              newId,
              'Quiz',
              '<p>Answer each question, then submit your answers.</p>',
              [
                singleChoice(
                  newId,
                  'Replace this with your first question.',
                  'The right answer',
                  ['A wrong answer', 'Another wrong answer'],
                  'Say why this answer is right.'
                ),
                singleChoice(
                  newId,
                  'Replace this with your second question.',
                  'The right answer',
                  ['A wrong answer', 'Another wrong answer'],
                  'Say why this answer is right.'
                ),
              ]
            ),
          ],
        },
      ],
    }),
  },
  {
    id: 'compliance',
    label: 'Compliance training',
    description:
      'Policy, procedure and a pass-or-fail quiz. Locked in order for SCORM 2004.',
    build: (newId) => ({
      completion: { kind: 'passQuiz', minScorePercent: 80 },
      sequencing: { mode: 'locked' },
      theme: { preset: 'ocean', font: 'sans' },
      modules: [
        {
          id: newId(),
          title: 'The policy',
          pages: [
            page(
              newId,
              'Why it matters',
              '<h3>Purpose</h3><p>State why the policy exists and who it applies to.</p>'
            ),
            page(
              newId,
              'What is required',
              '<h3>Requirements</h3><ol><li>First requirement</li><li>Second requirement</li></ol>'
            ),
          ],
        },
        {
          id: newId(),
          title: 'What to do',
          pages: [
            page(
              newId,
              'Reporting a concern',
              '<h3>How to report</h3><p>Say who to contact and what to include.</p>'
            ),
          ],
        },
        {
          id: newId(),
          title: 'Assessment',
          pages: [
            page(
              newId,
              'Final quiz',
              '<p>You need 80% to pass. You may try again.</p>',
              [
                singleChoice(
                  newId,
                  'Replace this with a question about the policy.',
                  'The right answer',
                  ['A wrong answer', 'Another wrong answer'],
                  'Point to the part of the policy that explains it.'
                ),
              ]
            ),
          ],
        },
      ],
    }),
  },
  {
    id: 'onboarding',
    label: 'Onboarding guide',
    description:
      'Welcome, first week and who to ask. Complete by viewing every page.',
    build: (newId) => ({
      completion: { kind: 'viewAll' },
      theme: { preset: 'forest', font: 'wide' },
      modules: [
        {
          id: newId(),
          title: 'Welcome',
          pages: [
            page(
              newId,
              'Welcome aboard',
              '<h3>Welcome</h3><p>Introduce the team and what to expect.</p>'
            ),
          ],
        },
        {
          id: newId(),
          title: 'Your first week',
          pages: [
            page(
              newId,
              'Day by day',
              '<h3>Week one</h3><ul><li>Monday: set up</li><li>Tuesday: meet the team</li></ul>'
            ),
            page(
              newId,
              'Who to ask',
              '<h3>People</h3><p>List the people to go to for each kind of question.</p>'
            ),
          ],
        },
      ],
    }),
  },
];

/** The template with `id`, or undefined when there is none. */
export function findTemplate(id: string): CourseTemplate | undefined {
  return COURSE_TEMPLATES.find(
    (template: CourseTemplate): boolean => template.id === id
  );
}
