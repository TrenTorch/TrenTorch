<script lang="ts">
	import { lib } from '../lib/illustrations';

	const svg = lib['voyager']?.() ?? '';
</script>

<section class="closer" aria-label="A note to keep going">
	<figure>
		<!-- eslint-disable-next-line svelte/no-at-html-tags -- static SVG from our own library -->
		{@html svg}
		<figcaption>
			Every paper you read is one more star joined to the map.
			<span>
				Training a network and reading the field are the same motion: tracing a figure out of
				scattered points, one connection at a time.
			</span>
		</figcaption>
	</figure>
</section>
