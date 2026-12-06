import { expect } from 'bun:test';
import { mkdtemp, readdir, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import type { Browser, Page } from 'playwright-core';
import { e2eTest, launchBrowser, startApp, type RunningApp } from './appServer';
import { createCourse, editAndPreview, exportPackage, save } from './flows';

/**
 * The settings the desktop app runs with: courses as plain files and one
 * trusted person, with no database. DATABASE_URL points at a port nothing
 * listens on, so any use of the database would fail the test.
 */
const DESKTOP_ENVIRONMENT: Readonly<Record<string, string>> = {
  LMS_STORAGE: 'files',
  IDENTITY_PROVIDER: 'single-user',
  IDENTITY_SINGLE_USER_ACKNOWLEDGED: 'true',
  SINGLE_USER_NAME: 'Desktop Author',
  DATABASE_URL: 'postgresql://nobody:nothing@127.0.0.1:1/none',
};

e2eTest(
  'file storage: a course is kept as files, survives a restart and exports',
  async (): Promise<void> => {
    const dataDirectory: string = await mkdtemp(
      path.join(os.tmpdir(), 'lpm-files-e2e-')
    );
    const browser: Browser = await launchBrowser();
    try {
      let app: RunningApp = await startApp(DESKTOP_ENVIRONMENT, dataDirectory);
      try {
        const context = await browser.newContext({ acceptDownloads: true });
        const page: Page = await context.newPage();
        await createCourse(page, app.baseUrl, 'Kept on disk');
        await editAndPreview(page, 'Written without a database');
        const exported = await exportPackage(page, 'SCORM 1.2');
        expect(exported.fileName).toMatch(/\.zip$/);
        await context.close();
      } finally {
        await app.stop();
      }

      const projectFiles: string[] = await readdir(
        path.join(dataDirectory, 'library', 'projects')
      );
      expect(
        projectFiles.filter((name) => name.endsWith('.json'))
      ).toHaveLength(1);

      // a fresh process on the same folder still has the course
      app = await startApp(DESKTOP_ENVIRONMENT, dataDirectory);
      try {
        const context = await browser.newContext();
        const page: Page = await context.newPage();
        await page.goto(`${app.baseUrl}/`);
        await page.getByText('Kept on disk').first().click();
        await page.getByRole('textbox', { name: 'Page content' }).waitFor();
        expect(
          await page.getByRole('textbox', { name: 'Page content' }).innerText()
        ).toContain('Written without a database');
        await save(page);
        await context.close();
      } finally {
        await app.stop();
      }
    } finally {
      await browser.close();
      await rm(dataDirectory, { recursive: true, force: true });
    }
  },
  180_000,
  false
);
