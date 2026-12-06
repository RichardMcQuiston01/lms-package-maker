import type { ReactNode } from 'react';

interface SettingsSectionProps {
  readonly title: string;
  /** The current setting, shown beside the title so a closed section still says something. */
  readonly summary: string;
  readonly children: ReactNode;
}

/**
 * One collapsible section of the editor's side panel. It is a native
 * `<details>`, so it works with the keyboard and screen readers without
 * script; the content stays mounted while closed, so nothing typed or
 * uploaded is lost when it is folded away.
 */
export function SettingsSection({
  title,
  summary,
  children,
}: SettingsSectionProps): ReactNode {
  return (
    <details className="group mt-2 border-t border-slate-200 pt-2">
      <summary className="flex cursor-pointer list-none items-baseline justify-between gap-2 rounded py-1 text-sm hover:bg-slate-100 [&::-webkit-details-marker]:hidden">
        <h2 className="font-semibold uppercase tracking-wide opacity-70">
          <span
            aria-hidden="true"
            className="mr-1 inline-block transition-transform group-open:rotate-90"
          >
            ▸
          </span>
          {title}
        </h2>
        <span className="truncate text-xs text-slate-600">{summary}</span>
      </summary>
      <div className="pb-2">{children}</div>
    </details>
  );
}
