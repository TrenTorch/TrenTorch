<script lang="ts">
	import { onMount, tick } from 'svelte';
	import { Timer, Play, Pause, RotateCcw } from '@lucide/svelte';

	// Current question ID, passed from IdeHeader.svelte
	let { questionId }: { questionId: string } = $props();

	let open = $state(false);
	let duration = $state(20);
	let customMinutes = $state('20');
	let remaining = $state(20 * 60);
	let running = $state(false);
	let started = $state(false);
	let expired = $state(false);

	let deadline = 0;
	let root: HTMLDivElement;
	let timerButton: HTMLButtonElement;
	let timerDialog: HTMLDivElement | undefined = $state();

	// Independent storage for each question
	const storageKey = $derived(`trentorch-practice-timer:${questionId}`);

	const displayTime = $derived(
		`${String(Math.floor(remaining / 60)).padStart(2, '0')}:${String(remaining % 60).padStart(2, '0')}`
	);

	// Save timer state in the browser
	function saveTimer() {
		try {
			localStorage.setItem(
				storageKey,
				JSON.stringify({
					duration,
					remaining,
					running,
					started,
					expired,
					deadline
				})
			);
		} catch {
			// Timer continues working if storage is unavailable.
		}
	}

	// Calculate countdown from the actual clock
	function updateCountdown() {
		if (!running) return;

		remaining = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));

		if (remaining === 0) {
			running = false;
			expired = true;
			saveTimer();
		}
	}

	// Set a predefined or custom duration
	function setDuration(minutes: number) {
		if (running || !Number.isInteger(minutes) || minutes < 1 || minutes > 180) {
			return;
		}

		duration = minutes;
		customMinutes = String(minutes);
		remaining = minutes * 60;
		running = false;
		started = false;
		expired = false;
		deadline = 0;

		saveTimer();
	}

	// Start, pause or resume
	function toggleTimer() {
		if (running) {
			updateCountdown();
			running = false;
			saveTimer();
			return;
		}

		// Restart if the countdown has finished
		if (remaining === 0) {
			remaining = duration * 60;
		}

		deadline = Date.now() + remaining * 1000;
		running = true;
		started = true;
		expired = false;

		saveTimer();
	}

	// Reset countdown to selected duration
	function resetTimer() {
		running = false;
		started = false;
		expired = false;
		deadline = 0;
		remaining = duration * 60;

		try {
			localStorage.removeItem(storageKey);
		} catch {
			// Timer still resets if storage is unavailable.
		}
	}

	// Restore timer after refresh or question navigation
	function restoreTimer() {
		try {
			const saved = localStorage.getItem(storageKey);

			if (!saved) return;

			const data = JSON.parse(saved);

			// Validate saved data
			if (
				!Number.isInteger(data.duration) ||
				data.duration < 1 ||
				data.duration > 180 ||
				!Number.isFinite(data.remaining) ||
				data.remaining < 0 ||
				data.remaining > data.duration * 60
			) {
				return;
			}

			duration = data.duration;
			customMinutes = String(duration);

			remaining = Math.ceil(data.remaining);
			started = data.started === true;
			expired = data.expired === true;

			if (data.running === true && Number.isFinite(data.deadline) && data.deadline > 0) {
				deadline = data.deadline;
				running = true;

				// Recalculate elapsed time immediately
				updateCountdown();
			} else {
				running = false;
				deadline = 0;
			}
		} catch {
			// Ignore corrupted storage data.
		}
	}

	onMount(() => {
		restoreTimer();

		const interval = window.setInterval(() => {
			updateCountdown();
		}, 250);

		return () => {
			window.clearInterval(interval);
		};
	});

	// Close popover and optionally restore focus
	function closePopover(restoreFocus = true) {
		open = false;

		if (restoreFocus) {
			timerButton?.focus();
		}
	}

	// Open popover and move focus into its controls
	async function togglePopover() {
		if (open) {
			closePopover();
			return;
		}

		open = true;
		await tick();

		if (open) {
			timerDialog?.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus();
		}
	}

	// Close settings when clicking outside
	function handleOutsideClick(event: PointerEvent) {
		if (open && root && !root.contains(event.target as Node)) {
			closePopover(false);
		}
	}

	// Close settings with Escape and restore focus
	function handleKeydown(event: KeyboardEvent) {
		if (event.key === 'Escape' && open) {
			event.preventDefault();
			closePopover();
		}
	}
</script>

<div class="relative shrink-0" bind:this={root}>
	<!-- Compact timer button -->
	<button
		bind:this={timerButton}
		type="button"
		onclick={togglePopover}
		aria-label="Practice timer"
		aria-expanded={open}
		aria-haspopup="dialog"
		title="Practice timer"
		class="relative flex h-9 items-center gap-1.5 rounded-md px-2 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
	>
		<Timer class="size-4" />

		<!-- Visible expiry indicator, including on mobile -->
		{#if expired}
			<span class="absolute top-1 right-1 size-1.5 rounded-full bg-red-500" aria-hidden="true"
			></span>
		{/if}

		{#if started}
			<span class="hidden font-mono text-xs tabular-nums md:inline" class:text-red-500={expired}>
				{displayTime}
			</span>
		{/if}
	</button>

	{#if open}
		<div
			bind:this={timerDialog}
			role="dialog"
			aria-label="Practice timer settings"
			class="fixed inset-x-3 top-16 z-50 rounded-xl border border-border bg-background p-4 text-foreground shadow-2xl sm:absolute sm:inset-x-auto sm:top-full sm:right-0 sm:mt-2 sm:w-64"
		>
			<h3 class="mb-3 text-sm font-semibold">Practice Timer</h3>

			<!-- Preset durations -->
			<div class="mb-3 grid grid-cols-4 gap-1">
				{#each [5, 10, 20, 30] as minutes (minutes)}
					<button
						type="button"
						disabled={running}
						onclick={() => setDuration(minutes)}
						class="rounded-md border border-border px-1 py-2 text-xs hover:bg-muted disabled:opacity-50"
						class:bg-muted={duration === minutes}
						aria-pressed={duration === minutes}
					>
						{minutes}m
					</button>
				{/each}
			</div>

			<!-- Custom duration -->
			<div class="mb-3 flex gap-2">
				<input
					type="number"
					min="1"
					max="180"
					aria-label="Custom duration in minutes"
					value={customMinutes}
					oninput={(event) => (customMinutes = event.currentTarget.value)}
					disabled={running}
					class="w-full min-w-0 rounded-md border border-border bg-background px-2 py-1.5 text-sm"
				/>

				<button
					type="button"
					onclick={() => setDuration(Number(customMinutes))}
					disabled={running ||
						!Number.isInteger(Number(customMinutes)) ||
						Number(customMinutes) < 1 ||
						Number(customMinutes) > 180}
					class="rounded-md bg-muted px-3 text-xs disabled:opacity-50"
				>
					Set
				</button>
			</div>

			<!-- Countdown display -->
			<div class="py-3 text-center">
				<div
					class="font-mono text-3xl font-semibold tabular-nums"
					class:text-red-500={expired}
					role="timer"
				>
					{displayTime}
				</div>

				{#if expired}
					<p class="mt-2 text-xs text-red-500">Time's up!</p>
				{/if}
			</div>

			<!-- Timer controls -->
			<div class="mt-3 flex gap-2">
				<button
					type="button"
					onclick={toggleTimer}
					class="flex flex-1 items-center justify-center gap-2 rounded-md bg-foreground px-3 py-2 text-sm font-medium text-background"
				>
					{#if running}
						<Pause class="size-4" />
						Pause
					{:else}
						<Play class="size-4" />
						{started && !expired ? 'Resume' : 'Start'}
					{/if}
				</button>

				<button
					type="button"
					onclick={resetTimer}
					aria-label="Reset timer"
					title="Reset timer"
					class="rounded-md border border-border px-3 hover:bg-muted"
				>
					<RotateCcw class="size-4" />
				</button>
			</div>
		</div>
	{/if}
</div>

<svelte:window onpointerdown={handleOutsideClick} onkeydown={handleKeydown} />
