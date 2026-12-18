import type {
  CourseModel,
  Module,
  SequencingMode,
} from '@richardmcquiston01/lms-package-maker-model';
import {
  escapeHtml,
  modulePagePath,
  PLAYER_ASSET_PATHS,
  PLAYER_ENTRY_PATH,
  toIdentifier,
} from '@richardmcquiston01/lms-package-maker-player';

const MANIFEST_NAMESPACES = `
  xmlns="http://www.imsglobal.org/xsd/imscp_v1p1"
  xmlns:adlcp="http://www.adlnet.org/xsd/adlcp_v1p3"
  xmlns:adlseq="http://www.adlnet.org/xsd/adlseq_v1p3"
  xmlns:adlnav="http://www.adlnet.org/xsd/adlnav_v1p3"
  xmlns:imsss="http://www.imsglobal.org/xsd/imsss"
  xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
  xsi:schemaLocation="http://www.imsglobal.org/xsd/imscp_v1p1 imscp_v1p1.xsd http://www.adlnet.org/xsd/adlcp_v1p3 adlcp_v1p3.xsd http://www.adlnet.org/xsd/adlseq_v1p3 adlseq_v1p3.xsd http://www.adlnet.org/xsd/adlnav_v1p3 adlnav_v1p3.xsd http://www.imsglobal.org/xsd/imsss imsss_v1p0.xsd"`;

function fileLines(paths: readonly string[]): string {
  return paths
    .map((path: string): string => `      <file href="${escapeHtml(path)}"/>`)
    .join('\n');
}

/** The pass mark as the primary objective: a minimum normalized measure (0 to 1). */
function passMarkObjective(minScorePercent: number): string {
  return `<imsss:objectives>
            <imsss:primaryObjective objectiveID="PRIMARYOBJ" satisfiedByMeasure="true">
              <imsss:minNormalizedMeasure>${minScorePercent / 100}</imsss:minNormalizedMeasure>
            </imsss:primaryObjective>
          </imsss:objectives>`;
}

/**
 * Builds a SCORM 2004 (4th Edition) `imsmanifest.xml`. Without sequencing it
 * has one SCO that launches the whole course; module and page navigation
 * happens inside the player, so the manifest carries no sequencing except the
 * pass mark. With `course.sequencing` it has one SCO per module (see
 * `buildSequencedManifest`).
 *
 * With a pass mark the primary objective declares it as a minimum normalized
 * measure (0 to 1) and lets the LMS derive success from the reported scaled
 * score, the SCORM 2004 counterpart of SCORM 1.2's `masteryscore`.
 */
export function buildScorm2004Manifest(
  course: CourseModel,
  assetPaths: readonly string[] = []
): string {
  if (course.sequencing !== undefined) {
    return buildSequencedManifest(course, course.sequencing.mode, assetPaths);
  }
  const courseId: string = toIdentifier(course.id);
  const title: string = escapeHtml(course.title);
  const sequencing: string =
    course.completion.kind === 'passQuiz'
      ? `
        <imsss:sequencing>
          ${passMarkObjective(course.completion.minScorePercent)}
        </imsss:sequencing>`
      : '';
  const files: string = fileLines([
    PLAYER_ENTRY_PATH,
    ...PLAYER_ASSET_PATHS,
    ...assetPaths,
  ]);
  return `<?xml version="1.0" encoding="UTF-8"?>
<manifest identifier="MANIFEST-${courseId}" version="1"${MANIFEST_NAMESPACES}>
  <metadata>
    <schema>ADL SCORM</schema>
    <schemaversion>2004 4th Edition</schemaversion>
  </metadata>
  <organizations default="ORG-${courseId}">
    <organization identifier="ORG-${courseId}">
      <title>${title}</title>
      <item identifier="ITEM-${courseId}" identifierref="RES-${courseId}" isvisible="true">
        <title>${title}</title>${sequencing}
      </item>
    </organization>
  </organizations>
  <resources>
    <resource identifier="RES-${courseId}" type="webcontent" adlcp:scormType="sco" href="${PLAYER_ENTRY_PATH}">
${files}
    </resource>
  </resources>
</manifest>
`;
}

/** Total points of the questions in a module. */
function modulePoints(courseModule: Module): number {
  return courseModule.pages.reduce(
    (sum: number, page): number =>
      sum +
      (page.questions ?? []).reduce(
        (pageSum: number, question): number => pageSum + question.points,
        0
      ),
    0
  );
}

/** The control mode of the course (the root activity) for each sequencing mode. */
function controlMode(mode: SequencingMode): string {
  // `flow` lets the learner use the LMS Continue and Previous buttons;
  // `choice` lets the learner pick a module from the LMS contents list.
  const choice: boolean = mode !== 'ordered';
  return `<imsss:controlMode choice="${choice}" choiceExit="true" flow="true"/>`;
}

/**
 * Builds a SCORM 2004 manifest with one SCO per module and sequencing rules:
 *
 * - `free`: the learner may pick any module (choice and flow).
 * - `ordered`: no choosing; modules come one after another through the LMS
 *   Continue and Previous buttons.
 * - `locked`: choice and flow, but every module except the last carries a
 *   "stop forward traversal while not completed" rule, so nobody moves past a
 *   module that is not complete. A module with a quiz is complete only once
 *   its quiz is passed.
 *
 * With a pass mark the course (the root activity) declares it as its primary
 * objective's minimum normalized measure. Each module's score reaches it
 * through measure rollup, weighted by the module's share of the course's
 * points; modules without questions weigh nothing.
 */
export function buildSequencedManifest(
  course: CourseModel,
  mode: SequencingMode,
  assetPaths: readonly string[] = []
): string {
  const courseId: string = toIdentifier(course.id);
  const title: string = escapeHtml(course.title);
  const totalPoints: number = course.modules.reduce(
    (sum: number, courseModule: Module): number =>
      sum + modulePoints(courseModule),
    0
  );
  const scored: boolean =
    course.completion.kind === 'passQuiz' && totalPoints > 0;
  const lastIndex: number = course.modules.length - 1;
  const items: string = course.modules
    .map((courseModule: Module, index: number): string => {
      const moduleId = `${courseId}-${index + 1}`;
      const points: number = modulePoints(courseModule);
      const rules: string[] = [];
      if (mode === 'locked' && index < lastIndex) {
        rules.push(`<imsss:sequencingRules>
            <imsss:preConditionRule>
              <imsss:ruleConditions conditionCombination="any">
                <imsss:ruleCondition condition="activityProgressKnown" operator="not"/>
                <imsss:ruleCondition condition="completed" operator="not"/>
              </imsss:ruleConditions>
              <imsss:ruleAction action="stopForwardTraversal"/>
            </imsss:preConditionRule>
          </imsss:sequencingRules>`);
      }
      if (scored) {
        const weight: number =
          Math.round((points / totalPoints) * 10000) / 10000;
        rules.push(`<imsss:rollupRules objectiveMeasureWeight="${weight}"/>`);
      }
      const sequencing: string =
        rules.length === 0
          ? ''
          : `
        <imsss:sequencing>
          ${rules.join('\n          ')}
        </imsss:sequencing>`;
      return `      <item identifier="ITEM-${moduleId}" identifierref="RES-${moduleId}" isvisible="true">
        <title>${escapeHtml(courseModule.title)}</title>${sequencing}
      </item>`;
    })
    .join('\n');
  const rootObjective: string =
    scored && course.completion.kind === 'passQuiz'
      ? `\n          ${passMarkObjective(course.completion.minScorePercent)}`
      : '';
  const scoResources: string = course.modules
    .map((_module: Module, index: number): string => {
      const moduleId = `${courseId}-${index + 1}`;
      const entry: string = modulePagePath(index);
      return `    <resource identifier="RES-${moduleId}" type="webcontent" adlcp:scormType="sco" href="${entry}">
      <file href="${entry}"/>
      <dependency identifierref="RES-${courseId}-SHARED"/>
    </resource>`;
    })
    .join('\n');
  const shared: string = fileLines([...PLAYER_ASSET_PATHS, ...assetPaths]);
  return `<?xml version="1.0" encoding="UTF-8"?>
<manifest identifier="MANIFEST-${courseId}" version="1"${MANIFEST_NAMESPACES}>
  <metadata>
    <schema>ADL SCORM</schema>
    <schemaversion>2004 4th Edition</schemaversion>
  </metadata>
  <organizations default="ORG-${courseId}">
    <organization identifier="ORG-${courseId}">
      <title>${title}</title>
${items}
      <imsss:sequencing>
          ${controlMode(mode)}${rootObjective}
      </imsss:sequencing>
    </organization>
  </organizations>
  <resources>
${scoResources}
    <resource identifier="RES-${courseId}-SHARED" type="webcontent" adlcp:scormType="asset">
${shared}
    </resource>
  </resources>
</manifest>
`;
}
