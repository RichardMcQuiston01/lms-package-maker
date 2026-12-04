'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent, type ReactNode } from 'react';
import { createProjectRequest } from '../lib/apiClient';
import {
  BLANK_TEMPLATE_ID,
  COURSE_TEMPLATES,
  findTemplate,
} from '../lib/projects/templates';

export function NewProjectForm(): ReactNode {
  const router = useRouter();
  const [title, setTitle] = useState<string>('');
  const [templateId, setTemplateId] = useState<string>(BLANK_TEMPLATE_ID);
  const [busy, setBusy] = useState<boolean>(false);
  const [problem, setProblem] = useState<string | null>(null);

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>
  ): Promise<void> {
    event.preventDefault();
    setBusy(true);
    setProblem(null);
    const created = await createProjectRequest(title, templateId);
    if (!created.ok) {
      setProblem(created.errors.join(' '));
      setBusy(false);
      return;
    }
    router.push(`/projects/${created.value.id}`);
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-wrap items-start gap-3">
      <label className="flex-1 min-w-64">
        <span className="sr-only">Course title</span>
        <input
          value={title}
          onChange={(event): void => setTitle(event.target.value)}
          placeholder="New course title"
          maxLength={200}
          required
          className="w-full rounded-md border border-slate-300 bg-white px-3 py-2"
        />
      </label>
      <label className="flex min-w-56 flex-col text-sm">
        <span className="sr-only">Starting point</span>
        <select
          value={templateId}
          onChange={(event): void => setTemplateId(event.target.value)}
          className="rounded-md border border-slate-300 bg-white px-3 py-2"
        >
          {COURSE_TEMPLATES.map((template) => (
            <option key={template.id} value={template.id}>
              {template.label}
            </option>
          ))}
        </select>
      </label>
      <button
        type="submit"
        disabled={busy || title.trim() === ''}
        className="rounded-md bg-blue-600 px-4 py-2 font-medium text-white disabled:opacity-50"
      >
        {busy ? 'Creating…' : 'Create course'}
      </button>
      <p className="w-full text-xs text-slate-600">
        {findTemplate(templateId)?.description}
      </p>
      {problem !== null && (
        <p role="alert" className="w-full text-sm text-red-700">
          {problem}
        </p>
      )}
    </form>
  );
}
