import type { QuestionContent } from '$data/curriculum/types';
import type { GeneratedQuestion } from './curriculum-index';
import { aisysProblemTheoryRefs, listAllAisysChapters } from '../aisys-theory/read-theory';
import { listInferenceChapters } from '../inference/read-theory';
import { inferenceProblemTheoryRefs } from '../inference/theory-links';
import { extractStarterCode } from './extract-starter-code';
import { buildLanguageStarters } from './build-language-starters';
import { buildTestHarness } from './build-test-harness';
import { buildSqlEditorStarter, isSqlQuestion, splitSqlStarter } from './sql-question';

function toSqlQuestionContent(question: GeneratedQuestion): QuestionContent {
	const raw = question.starterCode ?? '';
	return {
		id: question.id,
		metadata: {
			name: question.id,
			title: question.title,
			tags: question.tags,
			difficulty: question.difficulty
		},
		descriptionMarkdown: question.statementMarkdown,
		theoryMarkdown: question.theoryMarkdown,
		starterCode: buildSqlEditorStarter(raw),
		dbSchema: splitSqlStarter(raw).schema,
		solutionCode: question.oracleSolutionCode,
		explanationMarkdown: question.oracleExplanationMarkdown,
		// SQL tests run in the SQL worker against SQLite, not through the Python
		// harness, so they are handed over exactly as authored.
		testHarnessCode: question.testsCode,
		widgetId: question.widgetId
	};
}

// Inference questions get a "Theory for this problem" card that points at the track chapters covering them.
// The question's own Theory tab stays as it is, so `theory` is left unset.
function buildInferenceTheoryLinks(questionId: string) {
	const refs = inferenceProblemTheoryRefs().get(questionId) ?? [];
	if (refs.length === 0) return {};
	const titles = new Map(listInferenceChapters().map((c) => [c.id, c.title]));
	return {
		theoryLinks: refs.slice(0, 3).map((r) => ({
			step: r.chapter,
			anchor: r.anchor,
			course: 'inference' as const,
			label: `Chapter ${r.chapterId}: ${titles.get(r.chapterId) ?? ''} (${r.heading})`
		}))
	};
}

// ML questions get the same card, pointing at the subject's chapters that cover them.
function buildAisysTheoryLinks(questionId: string) {
	const refs = aisysProblemTheoryRefs().get(questionId) ?? [];
	if (refs.length === 0) return {};
	const titles = new Map(listAllAisysChapters().map((c) => [`${c.subject}/${c.id}`, c.title]));
	return {
		theoryLinks: refs.slice(0, 3).map((r) => ({
			step: r.chapter,
			anchor: r.anchor,
			course: 'aisys' as const,
			subject: r.subject,
			label: `Chapter ${r.chapterId}: ${titles.get(`${r.subject}/${r.chapterId}`) ?? ''} (${r.heading})`
		}))
	};
}

export function toQuestionContent(question: GeneratedQuestion): QuestionContent {
	if (isSqlQuestion(question.tags, question.id)) return toSqlQuestionContent(question);
	return {
		id: question.id,
		metadata: {
			name: question.id,
			title: question.title,
			tags: question.tags,
			difficulty: question.difficulty,
			kind: question.kind,
			caseCompany: question.caseCompany,
			relatedModule: question.relatedModule,
			hint: question.hint,
			hints: question.hints ?? (question.hint ? [question.hint] : undefined),
			references: question.references,
			theory: question.theory,
			...buildInferenceTheoryLinks(question.id),
			...buildAisysTheoryLinks(question.id),
			tools: question.tools
		},
		descriptionMarkdown: question.statementMarkdown,
		theoryMarkdown: question.theoryMarkdown,
		// Prefer the hand-authored stub (starter.py) when the question has
		// one; otherwise derive a signature-only stub from the statement's
		// fenced code block.
		starterCode: question.starterCode?.trim()
			? `${question.starterCode.trimEnd()}\n`
			: extractStarterCode(question.statementMarkdown),
		solutionCode: question.oracleSolutionCode,
		explanationMarkdown: question.oracleExplanationMarkdown,
		...(question.languageSolutions ? { languageSolutions: question.languageSolutions } : {}),
		...(question.signature ? { languageStarters: buildLanguageStarters(question.signature) } : {}),
		testHarnessCode: buildTestHarness(question),
		previewCode: question.previewCode,
		widgetId: question.widgetId
	};
}
