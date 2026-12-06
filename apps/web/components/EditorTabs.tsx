'use client';

import type { KeyboardEvent, ReactNode } from 'react';

export type EditorTab = 'edit' | 'preview';

interface EditorTabsProps {
  readonly selected: EditorTab;
  readonly onSelect: (tab: EditorTab) => void;
}

const TABS: readonly { id: EditorTab; label: string }[] = [
  { id: 'edit', label: 'Edit' },
  { id: 'preview', label: 'Preview' },
];

/**
 * Switches between editing and the preview where the two do not fit side by
 * side. Follows the ARIA tabs pattern: arrow keys move between the tabs.
 */
export function EditorTabs({ selected, onSelect }: EditorTabsProps): ReactNode {
  function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>): void {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    const next: EditorTab = selected === 'edit' ? 'preview' : 'edit';
    onSelect(next);
    document.getElementById(`editor-tab-${next}`)?.focus();
  }
  return (
    <div
      role="tablist"
      aria-label="Editor view"
      className="flex gap-1 border-b border-slate-200 px-4 pt-2 lg:hidden"
    >
      {TABS.map((tab): ReactNode => (
        <button
          key={tab.id}
          id={`editor-tab-${tab.id}`}
          type="button"
          role="tab"
          aria-selected={selected === tab.id}
          aria-controls={
            tab.id === 'edit' ? 'editor-edit-area' : 'course-preview'
          }
          tabIndex={selected === tab.id ? 0 : -1}
          onClick={(): void => onSelect(tab.id)}
          onKeyDown={handleKeyDown}
          className={`rounded-t-md border border-b-0 px-4 py-1.5 text-sm ${
            selected === tab.id
              ? 'border-slate-300 bg-white font-medium'
              : 'border-transparent text-slate-600 hover:bg-slate-100'
          }`}
        >
          {tab.label}
        </button>
      ))}
    </div>
  );
}
