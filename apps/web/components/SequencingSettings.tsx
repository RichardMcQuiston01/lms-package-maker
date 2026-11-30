'use client';

import type {
  CourseModel,
  CourseSequencing,
  SequencingMode,
} from '@richardmcquiston01/lms-package-maker-model';
import type { ReactNode } from 'react';

interface SequencingSettingsProps {
  readonly course: CourseModel;
  readonly onChange: (sequencing: CourseSequencing | undefined) => void;
}

const MODES: readonly { value: SequencingMode; label: string; help: string }[] =
  [
    {
      value: 'free',
      label: 'Any order',
      help: 'The learner picks any module from the LMS contents list.',
    },
    {
      value: 'ordered',
      label: 'In order',
      help: 'Modules follow one another through the LMS Continue and Previous buttons.',
    },
    {
      value: 'locked',
      label: 'Locked until complete',
      help: 'Nobody moves past a module until it is complete; a quiz module must be passed.',
    },
  ];

/** Whether SCORM 2004 delivers each module as its own unit, and how the learner moves between them. */
export function SequencingSettings({
  course,
  onChange,
}: SequencingSettingsProps): ReactNode {
  const current: SequencingMode | undefined = course.sequencing?.mode;
  const moduleCount: number = course.modules.length;
  return (
    <section
      aria-label="Sequencing"
      className="mt-6 border-t border-slate-200 pt-4"
    >
      <h2 className="text-sm font-semibold uppercase tracking-wide opacity-70">
        Sequencing (SCORM 2004)
      </h2>
      <label className="mt-2 flex items-start gap-2 text-sm">
        <input
          type="radio"
          name="sequencing"
          checked={current === undefined}
          onChange={(): void => onChange(undefined)}
          className="mt-1"
        />
        <span>One unit for the whole course</span>
      </label>
      {MODES.map((mode): ReactNode => (
        <label key={mode.value} className="mt-1 flex items-start gap-2 text-sm">
          <input
            type="radio"
            name="sequencing"
            checked={current === mode.value}
            onChange={(): void => onChange({ mode: mode.value })}
            className="mt-1"
          />
          <span>
            One unit per module: {mode.label}
            <span className="block text-xs text-slate-500">{mode.help}</span>
          </span>
        </label>
      ))}
      <p className="mt-2 text-xs text-slate-500">
        Only the SCORM 2004 export uses this; the other formats deliver the
        course as one unit.
        {current !== undefined && moduleCount < 2 && (
          <span role="status" className="ml-1">
            With one module this is the same as one unit.
          </span>
        )}
      </p>
    </section>
  );
}
