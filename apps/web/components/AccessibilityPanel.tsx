'use client';

import {
  checkCourseAccessibility,
  type AccessibilityIssue,
  type CourseModel,
} from '@richardmcquiston01/lms-package-maker-model';
import { useMemo, type ReactNode } from 'react';
import { SettingsSection } from './SettingsSection';

interface AccessibilityPanelProps {
  readonly course: CourseModel;
  readonly onSelectPage: (pageId: string) => void;
}

/**
 * Lists what the accessibility check found in the course's pages (WCAG 2.2 A
 * and AA), with how to fix each problem. It checks the course as it is being
 * edited, so a problem disappears as soon as it is fixed.
 */
export function AccessibilityPanel({
  course,
  onSelectPage,
}: AccessibilityPanelProps): ReactNode {
  const issues: AccessibilityIssue[] = useMemo(
    (): AccessibilityIssue[] => checkCourseAccessibility(course),
    [course]
  );
  const errorCount: number = issues.filter(
    (issue: AccessibilityIssue): boolean => issue.severity === 'error'
  ).length;
  const warningCount: number = issues.length - errorCount;
  return (
    <SettingsSection
      title="Accessibility"
      summary={
        issues.length === 0
          ? 'No problems'
          : `${errorCount} errors, ${warningCount} warnings`
      }
    >
      <p role="status" className="mt-2 text-xs text-slate-600">
        {issues.length === 0
          ? 'No problems found in the page content.'
          : `${errorCount} ${errorCount === 1 ? 'error' : 'errors'}, ${warningCount} ${warningCount === 1 ? 'warning' : 'warnings'}.`}
      </p>
      {issues.length > 0 && (
        <ul className="mt-2 space-y-2">
          {issues.map((issue: AccessibilityIssue, index: number): ReactNode => (
            <li
              key={`${issue.pageId}-${issue.rule}-${index}`}
              className="rounded border border-slate-300 p-2 text-xs"
            >
              <p className="font-semibold">
                <span
                  className={
                    issue.severity === 'error'
                      ? 'text-red-700'
                      : 'text-amber-800'
                  }
                >
                  {issue.severity === 'error' ? 'Error' : 'Warning'}
                </span>{' '}
                · WCAG {issue.criterion}
              </p>
              <p className="mt-1">{issue.message}</p>
              <p className="mt-1 text-slate-600">{issue.fix}</p>
              <button
                type="button"
                onClick={(): void => onSelectPage(issue.pageId)}
                className="mt-1 text-blue-700 underline"
              >
                Go to page “{issue.pageTitle}”
              </button>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-2 text-xs text-slate-500">
        This finds what can be seen in the page HTML. It does not replace
        testing with a screen reader or keyboard.
      </p>
    </SettingsSection>
  );
}
