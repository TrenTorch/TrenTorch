<script lang="ts">
	import { lib } from '../../lib/illustrations';

	const svg = lib['climb']?.() ?? '';
</script>

<section class="closer" aria-label="A note to keep going">
	<figure>
		<!-- eslint-disable-next-line svelte/no-at-html-tags -- static SVG from our own library -->
		{@html svg}
		<figcaption>
			Neural networks were out of fashion for decades. Geoffrey Hinton kept training them anyway,
			and later shared a Nobel Prize for it.
			<span>You don’t need to follow the trend. Believing in your intuition is what it takes.</span>
		</figcaption>
	</figure>
</section>
