import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { cudaListEntries } from '$processes/cuda/cuda-course-index';
import { listCudaChapters, CUDA_THEORY_DIR } from '$processes/cuda/read-course';
import { theoryTopics } from '$processes/dsa-theory/theory-topics';
import type { PageServerLoad } from './$types';

export const prerender = true;

export interface WorkbookSection {
	title: string;
	rows: { id: string; title: string }[];
}

function readWorkbookSections(): WorkbookSection[] {
	const file = join(CUDA_THEORY_DIR, '40-the-calculation-workbook', 'theory.md');
	if (!existsSync(file)) return [];
	const src = readFileSync(file, 'utf8');
	const sections: WorkbookSection[] = [];
	for (const sec of src.split('\n## ').slice(1)) {
		const newline = sec.indexOf('\n');
		const heading = newline >= 0 ? sec.slice(0, newline) : sec;
		const title = heading.includes(': ')
			? heading.split(': ').slice(1).join(': ').trim()
			: heading.trim();
		const rows: { id: string; title: string }[] = [];
		for (const match of sec.matchAll(/\*\*Problem (\d+)\.\*\*(.+)/g)) {
			const clean = match[2]
				.replace(/[*`$\\]/g, '')
				.replace(/\s+/g, ' ')
				.trim()
				.slice(0, 90);
			rows.push({ id: `wb-${match[1]}`, title: clean });
		}
		if (rows.length) sections.push({ title, rows });
	}
	return sections;
}

export const load: PageServerLoad = () => ({
	problems: cudaListEntries(),
	chapters: listCudaChapters().map(({ step, id, title, part, estMinutes, problems, file }) => ({
		step,
		id,
		title,
		part,
		estMinutes,
		problems,
		topics: theoryTopics(file)
	})),
	workbookSections: readWorkbookSections(),
	crumbs: [
		{ label: 'TrenTorch', href: '/' },
		{ label: 'Curriculum', href: '/modules' },
		{ label: 'GPU Programming' }
	]
});
