<script lang="ts">
	import CudaFooter from '$components/cuda/CudaFooter.svelte';
	import { mount, unmount, type Component } from 'svelte';
	import { resolve } from '$app/paths';
	import TheoryReader, { type TheoryNavGroup } from '$components/TheoryReader.svelte';
	import WorkbookCheck from '$components/cuda/viz/_shared/WorkbookCheck.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const views = import.meta.glob('/platform/components/cuda/viz/*/View.svelte');

	const diagrams: Record<string, () => Promise<{ default: Component }>> = {
		'gpu-data-flow': () => import('$components/cuda/diagrams/GpuDataFlow.svelte'),
		'cpu-gpu-system': () => import('$components/cuda/diagrams/CpuGpuSystem.svelte'),
		'grid-of-blocks': () => import('$components/cuda/diagrams/GridOfBlocks.svelte'),
		'block-scheduling': () => import('$components/cuda/diagrams/BlockScheduling.svelte'),
		'warps-in-block': () => import('$components/cuda/diagrams/WarpsInBlock.svelte'),
		'chip-hierarchy': () => import('$components/cuda/diagrams/ChipHierarchy.svelte')
	};

	function mountFigures(root: HTMLElement) {
		const mounted: Record<string, unknown>[] = [];
		let cancelled = false;
		for (const el of root.querySelectorAll<HTMLElement>('.cuda-viz[data-viz]')) {
			const id = (el.dataset.viz ?? '').replace(/^VIZ-/, '').toLowerCase();
			const load = views[`/platform/components/cuda/viz/${id}/View.svelte`];
			if (!load) {
				el.innerHTML = `<p class="viz-pending">This interactive figure (${el.dataset.title ?? id}) is not built yet.</p>`;
				continue;
			}
			void load().then((mod) => {
				if (cancelled) return;
				mounted.push(
					mount((mod as { default: Component<{ mode: string; title: string }> }).default, {
						target: el,
						props: { mode: el.dataset.mode ?? '', title: el.dataset.title ?? '' }
					})
				);
			});
		}
		for (const el of root.querySelectorAll<HTMLElement>('.cuda-diagram[data-diagram]')) {
			const load = diagrams[el.dataset.diagram ?? ''];
			if (!load) continue;
			void load().then((mod) => {
				if (!cancelled) mounted.push(mount(mod.default, { target: el }));
			});
		}
		for (const el of root.querySelectorAll<HTMLElement>('.g1-check[data-problem]')) {
			mounted.push(
				mount(WorkbookCheck, { target: el, props: { problem: Number(el.dataset.problem) } })
			);
		}
		return () => {
			cancelled = true;
			for (const c of mounted) unmount(c);
		};
	}

	const navGroups = $derived<TheoryNavGroup[]>(
		data.partGroups.map((g) => ({
			id: g.id,
			title: g.title,
			open: g.open,
			items: g.items.map((item) => ({
				code: item.code,
				label: item.label,
				current: item.current,
				href: resolve('/modules/gpu/theory/[chapter]', { chapter: item.step })
			}))
		}))
	);

	const totalChapters = $derived(data.partGroups.reduce((s, g) => s + g.items.length, 0));

	const chips = $derived([
		...(data.chapter.prereqs.length
			? [{ label: `Prerequisites · ${data.chapter.prereqs.join(', ')}` }]
			: []),
		...(data.chapter.pmpp.length ? [{ label: `PMPP ${data.chapter.pmpp.join(', ')}` }] : []),
		...(data.chapter.problemCount > 0
			? [
					{
						label: `${data.chapter.problemCount} practice problem${data.chapter.problemCount === 1 ? '' : 's'}`,
						accent: true
					}
				]
			: [])
	]);
</script>

<TheoryReader
	theory={data.theory}
	backHref={resolve('/modules/gpu')}
	backLabel="GPU Programming"
	titlePrefix={data.chapter.id}
	headMeta="{data.chapter.partName}{data.chapter.estMinutes
		? ` · ${data.chapter.estMinutes} min`
		: ''}"
	{chips}
	navLabel="Theory · GPU Programming"
	navCode={data.chapter.id}
	navTitle={data.chapter.title}
	navHeadTitle="GPU Programming"
	navHeadMeta="{totalChapters} chapters · {data.partGroups.length} parts"
	{navGroups}
	miniMeta={[`Part ${data.chapter.part}`, `${data.chapter.partPos} of ${data.chapter.partTotal}`]}
	prereqCards={data.prereqCards}
	prevLink={data.prev
		? {
				code: data.prev.id,
				title: data.prev.title,
				href: resolve('/modules/gpu/theory/[chapter]', { chapter: data.prev.step })
			}
		: null}
	nextLink={data.next
		? {
				code: data.next.id,
				title: data.next.title,
				href: resolve('/modules/gpu/theory/[chapter]', { chapter: data.next.step })
			}
		: null}
	meta={data.meta}
	enhance={mountFigures}
/>

<CudaFooter />
