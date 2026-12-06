'use client';

import type { ReactNode } from 'react';

interface PreviewPaneProps {
  /** Signed link to the preview; a new link loads the newest saved version. */
  readonly previewUrl: string;
  readonly hasUnsavedChanges: boolean;
  /** On wide screens the preview can fold away to a strip at the right edge. */
  readonly open: boolean;
  readonly onToggle: () => void;
  /** Below the wide layout the preview is shown or hidden by the tabs instead. */
  readonly shownOnSmallScreens: boolean;
}

const PANEL_ID = 'course-preview-panel';

/**
 * Shows the saved course in the real player. The frame is sandboxed without
 * `allow-same-origin`, so preview content cannot reach the editor's cookies
 * or storage even if it were hostile.
 */
export function PreviewPane({
  previewUrl,
  hasUnsavedChanges,
  open,
  onToggle,
  shownOnSmallScreens,
}: PreviewPaneProps): ReactNode {
  return (
    <section
      aria-label="Preview"
      id="course-preview"
      className={`${shownOnSmallScreens ? 'flex' : 'hidden'} min-h-96 flex-col lg:sticky lg:top-4 lg:flex lg:h-[calc(100vh-6rem)] lg:min-h-0`}
    >
      {!open && (
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={false}
          aria-controls={PANEL_ID}
          className="hidden h-full w-full flex-col items-center gap-3 rounded-md border border-slate-300 bg-white py-3 text-sm hover:bg-slate-100 lg:flex"
        >
          <span aria-hidden="true">«</span>
          <span className="[writing-mode:vertical-rl]">Show preview</span>
        </button>
      )}
      <div
        id={PANEL_ID}
        className={`${open ? 'flex' : 'flex lg:hidden'} h-full min-h-0 flex-1 flex-col`}
      >
        <div className="mb-2 flex items-center justify-between gap-2 text-sm">
          <h2 className="font-medium">Preview</h2>
          <span
            className={hasUnsavedChanges ? 'text-amber-700' : 'text-slate-500'}
          >
            {hasUnsavedChanges
              ? 'Showing the last saved version'
              : 'Up to date'}
          </span>
          <button
            type="button"
            onClick={onToggle}
            aria-expanded={open}
            aria-controls={PANEL_ID}
            className="hidden rounded border border-slate-300 px-2 py-0.5 hover:bg-slate-100 lg:inline"
          >
            Hide preview »
          </button>
        </div>
        <iframe
          key={previewUrl}
          title="Course preview"
          src={previewUrl}
          sandbox="allow-scripts"
          className="min-h-96 w-full flex-1 rounded-md border border-slate-300 bg-white lg:min-h-0"
        />
      </div>
    </section>
  );
}
