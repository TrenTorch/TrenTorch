<script lang="ts">
	import { lib } from '../lib/illustrations';

	const svg = lib['summit']?.() ?? '';
</script>

<section class="closer" aria-label="A note to keep going">
	<figure>
		<!-- eslint-disable-next-line svelte/no-at-html-tags -- static SVG from our own library -->
		{@html svg}
		<figcaption>
			Grandmasters aren’t made by courses, they’re made by consistency.
			<span>
				Every hard problem, every contest, every wrong answer is a step toward the summit.
			</span>
		</figcaption>
	</figure>
</section>
