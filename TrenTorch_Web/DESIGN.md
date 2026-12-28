# TrenTorch design system

The single reference for how TrenTorch looks, reads and moves. Read it before you touch any page or component. When this file and existing code disagree, this file wins for new work. Change existing pages over to it one at a time.

Designed by **Aadityansha**. The living prototype is in `ui-design/TrenTorch-refined/site/`:

| Page | File |
|---|---|
| Landing | `index.html` |
| CUDA chapter | `cuda.html` |
| Problem workspace | `problem.html` |
| Paper reader | `paper.html` |
| Illustration gallery | `illustrations.html` |

Tokens live in `css/tokens.css`. The product-page components are in `css/learn.css`, and the plates are in `illustrations/illustrations.js`.

---

## 1. The idea

**An engineering notebook printed on good paper.** The page is ivory paper with graphite ink and one accent colour, like the single coloured pen in a lab notebook. Diagrams are pen-and-ink plates: thin strokes, a faint grid, the accent as the only fill. Labels are set like instrument readouts (mono, uppercase, tracked). Asides are set like marginal handwriting (serif italic).

There are three rules everything else follows from.

1. **One accent.** It marks the single thing that matters in a view: the active item, the result, the live part of a diagram. Never use it for decoration. Never use two accents.
2. **Ink, not colour, carries structure.** Hierarchy comes from rules (1px lines), type weight and space. Avoid tinted panels, gradients, shadows and coloured cards. The exceptions are listed under each component.
3. **Show the mechanism.** Every section with an idea gets a drawing or a live figure of that idea working: GPU lanes, an attention matrix, a loss landscape. No stock art, no icons as decoration, no emoji.

**Voice.** Write calm, exact, frontier-literate copy for strong engineers. Speak to a reader who is already good and wants to stay at the frontier.

- Short declaratives.
- No hype words ("revolutionary", "unlock", "supercharge").
- No invented numbers, testimonials, partnerships or logos.
- Testimonials are quoted verbatim from real posts.
- Company names in copy describe a skill level ("the instincts of an Anthropic research engineer"). They never claim affiliation.

---

## 2. Colour

All colour is a CSS custom property in `css/tokens.css`. Never hard-code a hex in a component. The only exception is SVG plates, which are drawn in the default hexes and repainted by the attribute rules (see §6).

### 2.1 Ground (paper) and ink

| Token | Default (Ivory) | Use |
|---|---|---|
| `--ivory` | `#F6F6F3` | Page background (porcelain; the token keeps its old name) |
| `--paper` | `#FFFFFF` | Cards, panels, inputs, raised surfaces |
| `--stone` | `#ECECE7` | Inline code background, segmented-control track, "wasted" fills |
| `--grid` | `#E9E3D8` | The faint grid inside plates |
| `--rule` | `#E0E0DA` | Default 1px dividers and card borders |
| `--rule-2` | `#C9C9C2` | Stronger borders: inputs, hovered cards, picker |
| `--ink` | `#171820` | Text, headings, strong rules (section tops), primary buttons |
| `--ink-2` | `#4A4B55` | Body copy on secondary blocks, ledes |
| `--ink-3` | `#6B6C74` | Labels, captions, metadata (meets 4.5:1 on ivory) |
| `--clay` | `#B8755C` | Rare warm note in plates only |

### 2.2 Accent

| Token | Torch red (fixed) | Use |
|---|---|---|
| `--ultra` | `#D11F1F` | The accent: active state, fills in plates, the dot of the wordmark, progress |
| `--ultra-ink` | `#AE1717` | Accent as text (links in labels, rotating headline word). Darker for contrast |
| `--peri` | `#F8DADA` | Accent tint: highlights, "in short" boxes, the band behind 8,000+ |
| `--peri-2` | `#F1C3C3` | Tint border; keyword colour in dark code |

### 2.3 States and dark surfaces

These are used only in the workspace and code.

| Token | Value | Use |
|---|---|---|
| `--ok` / `--ok-bg` | `#2F7A57` / `#E2F0E7` | Passed test, Beginner dot |
| `--bad` / `--bad-bg` | `#C2402A` / `#F8E1DA` | Failed test, Advanced dot |
| `--night` | `#15161D` | Editor, code blocks, the closing band |
| `--night-2` | `#1E2029` | Raised element on night |
| `--night-rule` | `#2E303B` | Divider on night |
| `--night-ink` / `--night-ink-2` | `#E9E6DF` / `#A3A2A8` | Text on night |

Syntax colours on night: keywords `--peri-2`, types `#8FD3C8`, strings `#E6C07B`, numbers `#F0A58A`, comments `#8B8D9E` italic, calls `#FFFFFF`, CUDA built-ins (`threadIdx`…) `#C7B7F2`.

### 2.4 Preview themes

**Decided:** the accent is Torch red and the ground is porcelain; the other accents and grounds are gone. The only preview left is a "Shade" pill that swaps porcelain for a lighter "Porcelain white" (`[data-ground=white]`, stored in `tt-ground`); remove it once a shade is chosen. The tables below are kept for history.

| `data-accent` | `--ultra` | `--ultra-ink` | `--peri` | `--peri-2` |
|---|---|---|---|---|
| *(default)* ultramarine | `#D11F1F` | `#AE1717` | `#F8DADA` | `#F1C3C3` |
| midnight | `#2E3FBF` | `#2534A3` | `#DADDF5` | `#C4CAEE` |
| sky | `#1F7AE0` | `#1662B8` | `#D8E8FA` | `#C0DAF6` |
| teal | `#0F7F86` | `#0B656B` | `#D3ECEC` | `#B8E0E0` |
| forest | `#2F7A57` | `#22603F` | `#DAEBE0` | `#C2DDCB` |
| olive | `#6B7A1F` | `#55621A` | `#E8EBCF` | `#D8DDB0` |
| saffron | `#D18A12` | `#93600A` | `#F6E6C6` | `#EDD5A4` |
| torch (current site red) | `#D11F1F` | `#AE1717` | `#F8DADA` | `#F1C3C3` |
| vermilion | `#D2553A` | `#B23F27` | `#F7DED4` | `#EEC8B9` |
| rose | `#D23C75` | `#B02A5E` | `#F8DCE7` | `#F1C4D6` |
| plum | `#7A3FA6` | `#63318A` | `#EADFF4` | `#DBCBEC` |
| graphite | `#171820` | `#171820` | `#E4DED2` | `#D0C7B7` |

Grounds (`data-ground`) swap only the paper tokens:

| `data-ground` | `--ivory` | `--paper` | `--stone` | `--rule` | `--rule-2` |
|---|---|---|---|---|---|
| *(default)* ivory | `#F6F6F3` | `#FFFFFF` | `#ECECE7` | `#E0E0DA` | `#C9C9C2` |
| porcelain | `#F6F6F3` | `#FFFFFF` | `#ECECE7` | `#E0E0DA` | `#C9C9C2` |
| sand | `#EFE6D6` | `#F8F2E8` | `#E2D5BF` | `#D6C8AF` | `#BFAF93` |
| mist | `#EDF0F3` | `#F8FAFB` | `#DFE4EA` | `#D2D9E0` | `#B9C3CD` |
| newsprint | `#F1EFE9` | `#F9F8F4` | `#E2DFD6` | `#D3CFC4` | `#B7B2A5` |

Newsprint also deepens the inks to `#111111`, `#3C3C3C` and `#626262`. Sand darkens `--ink-3` to `#5E5F66` to keep labels at 4.5:1.

Brand colours of other companies appear only inside their own logos: Netflix `#E50914`, Meta `#0467DF`, NVIDIA `#76B900`, Google's four-colour G, LinkedIn `#0A66C2`. The GitHub star is gold `#E3B341`. The LinkedIn verified tick is gold; X ticks are blue.

---

## 3. Typography

### 3.1 Families

All three ship as self-hosted variable WOFF2 files in `site/fonts/` (latin and latin-ext subsets, `font-display: swap`). Preload the latin subsets of Instrument Sans and Geist Mono.

| Role | Family | Token | Files |
|---|---|---|---|
| Everything: UI, headings, body | **Instrument Sans** 400–700 | `--sans` | `instrument-sans-latin(-ext).woff2` |
| Labels, numbers in tables, code | **Geist Mono** 400–500 | `--mono` | `geist-mono-latin(-ext).woff2` |
| Asides, plate annotations, pull quotes | **Instrument Serif** 400, italic | `--serif` | `instrument-serif-400(-italic)-latin.woff2` |

Fallbacks: `ui-sans-serif, system-ui, sans-serif` / `ui-monospace, "SFMono-Regular", Menlo, monospace` / `"Times New Roman", serif`.

**Wordmark.** The logo is the **dot-matrix wordmark**: "TrenTorch" built from a 5×7 dot grid, ending in an accent square. Generate it with `dotMark({ r, grid })` from `illustrations.js`; never type it in a font. In the nav it is 19–20px tall (15px on phones). In the footer it runs full width with its grid showing.

Suisse Int'l was explored for a typeset wordmark. It is licensed and not bundled, so keep the dot mark.

### 3.2 Scale

| Style | Spec |
|---|---|
| Display (hero h1) | `clamp(42px, 5.1vw, 80px)`, 600, line-height .96, tracking −0.042em |
| Page title (chapter/paper h1) | `clamp(36px, 4.2vw, 58px)` (paper hero up to 72px), 600, lh 1, tracking −0.04em |
| Section h2 (landing) | `clamp(34px, 3.7vw, 56px)`, 600, lh 1, tracking −0.034em |
| Section h2 (reading pages) | `clamp(24px, 2.3vw, 30px)`, 600, lh 1.08, tracking −0.03em |
| h3 | 19–22px, 600, tracking −0.025em |
| Body | 17px / 1.6–1.7, 400. Reading measure 66–68ch. Workspace panels use 16px |
| Lede | 19px / 1.55, `--ink-2`, max 56ch |
| Small | 14–15.5px for card copy and captions; never below 12.5px for sentences |
| **Label** (`.label`) | Geist Mono 500, 11.5px / 1.3, uppercase, tracking 0.1em, `--ink-3`. Optional `<b>` in `--ultra-ink` for the number ("**D1** · Memory Performance") |
| Serif aside | Instrument Serif italic, 17–27px, tracking 0. One per block at most |
| Big number | `clamp(88px, 13vw, 200px)`, 600, tracking −0.06em, with a `--peri` band behind its lower half |

Additional rules:

- Headings use `text-wrap: balance`.
- Numbers use `font-variant-numeric: tabular-nums` everywhere.
- Sentence case everywhere except `.label`.
- A full stop in a display headline may be coloured `--ultra` (the "stop" of the wordmark). It is the only coloured glyph allowed in headlines; the rotating word in the hero is the one sanctioned exception.

---

## 4. Layout

| Thing | Value |
|---|---|
| Max content width | 1360px |
| Side padding `--pad` | `clamp(20px, 4vw, 48px)` |
| Gutter to the edge of the content `--gut` | `max(var(--pad), calc((100vw - 1360px)/2 + var(--pad)))` |
| Landing grid `.g12` | 12 columns, `minmax(0,1fr)`, 24px column gap |
| Section rhythm | `.sec` padding `clamp(88px, 10vw, 150px)` top and bottom |
| Nav | Sticky, 64px tall (product pages 60px), ivory at 88–94% with blur, 1px `--rule` bottom |
| Reading pages | `.reader`: 220px compact navigator flush to the left padding · article centred at max 740px · 260px rail flush to the right padding ("On this page" or the symbol card), 48px gaps. Below 1280px the rail goes; below 900px it is one column and the navigator becomes a sticky dropdown bar under the header |
| Workspace | Laid out after the live IDE (`routes/ide/[id]`): 56px header, then bordered panes on a stone ground with 8px gutters: question pane (default 44% wide), draggable vertical resizer, editor pane over results pane (default 34% tall) with a horizontal resizer, 28px status bar. Below 900px: one pane at a time via Question / Code / Results tabs |
| Radii | 4px (inline code, cells) · 8–10px (inputs, small cards, code blocks) · 12–14px (cards, figures, dialog) · 999px (buttons, chips, segmented controls) |
| Borders | 1px `--rule` by default; 1px `--ink` to open a section or a page head |
| Breakpoints | 1280 · 1100 · 980 · 900 · 860 · 620 · 520 |

The section opener is a 1px `--ink` rule above the section head, then a mono label, then the h2. Hierarchy comes from these rules, not boxes. Every grid track is `minmax(0, …)`, and nothing may widen a 360px screen. Tables scroll inside `.scroll`; the page never scrolls sideways.

---

## 5. Components

The class names below are from the prototype; port them to Svelte components with the same anatomy.

**Buttons** (`.btn`): pill, 48px tall on landing (44px product, 36–38px `-sm`), Instrument Sans 500 15–15.5px, 9–10px gap to a 14px arrow icon.

| Variant | Look | Use |
|---|---|---|
| `btn-ink` | Ink fill, ivory text | Primary on light |
| `btn-light` | Ivory fill | Primary on night |
| `btn-accent` | Accent fill, white text | Only for Submit in the workspace |
| `btn-line` | Paper fill with a `--rule-2` border | Secondary |

`.tlink` is a text link with a 1px ink underline and an arrow. The arrow nudges 3px right on hover.

**Chips** (`.chip`): 26px pill, mono 11.5px, paper with a `--rule` border. Difficulty chips get a 7px dot: green for Beginner, saffron for Intermediate, red for Advanced. `.chip.acc` uses the accent tint and is reserved for the single most relevant chip.

**Segmented control** (`.seg`): a stone track with paper pills; the pressed pill gets a hairline border. Use it for any 2–6 way switch (stride, element width, figure). Mark the selection with `aria-pressed`.

**Labels and section heads**: the label always sits above the heading it names. Use the format `NN — Name` on the landing page and `ID · Part · minutes` on reading pages.

**Cards.** A card is paper with a 1px `--rule` border and a 10–14px radius. On hover the border goes to `--rule-2` or `--ink` and the card lifts 2–4px. There is no shadow at rest; a soft shadow (`0 26px 50px -34px rgba(23,24,32,.45)`) appears only on hover for large link cards.

- Module card (`.mod`): number, glyph, title, chapter list, tier tag.
- Practice card (`.pcard`).
- Look-inside card (`.ins`).

**Folder cards** (curriculum viewer `.folder`): a tinted cover with a tab, a cover drawing and a serif name, then the title, a one-line blurb and an Open or Soon tag. Tints are peri, ink, stone, clay, sage and dust. The pressed folder gets an ink outline.

**Quotes** (`.q`): paper card, avatar, name, handle, platform glyph and tick. The lead quote is a night card with a typed headline and caret.

**Dialog** (`.cv`): a native `<dialog>` with `showModal()`. It closes on ×, Esc or a backdrop click. Backdrop is ink at 40% with a slight blur. The page behind does not scroll.

**Tables** (`table.t`):

- Header: mono 11px uppercase on a 1px ink rule.
- Rows: 1px `--rule` dividers.
- Numbers: right-aligned with `.n`.
- Highlighted row (`tr.hi`): a peri gradient fading right.
- Caption: below, 13px `--ink-3`.

**Callout** (`.callout`): paper with a border, a 20px line icon in the accent, and 15.5px text. The kinds are tip, intuition and warning; warning uses an amber icon.

**Pull quote** (`.pull`): a 3px accent left border on paper. The serif italic is 27px, with a 15px sans explanation below.

**In short** (`.sec-simple`): a peri box with an accent-ink mono label. It sits at the top of every paper section.

**Equation card** (`.eq`), in order:

1. Caption and number.
2. KaTeX display.
3. An "In words" line.
4. Symbol chips.
5. An "In the paper" note above a dashed rule.

Every symbol in the TeX is wrapped in `\htmlClass{s-KEY}{…}`. Hovering it highlights every occurrence in peri and fills the sticky symbol card (name, meaning, shape, analogy).

**Glossary term** (`.gl`): inline button with an accent dotted underline. Its tooltip is an ink card showing term, abbreviation, definition and why it matters.

**Worked example** (`.wex`): numbered steps with ink circle numerals. The last step's numeral is accent: that step is the result.

**Interactive figure** (`.viz`), in order:

1. A header with a title and live code label.
2. A controls row of segmented groups on ivory.
3. The SVG stage.
4. A readout row of three numbers plus the key metric with a meter.
5. A one-sentence note that restates the result in words.

**Check yourself** (`.quiz`): numbered cards. "Show answer" reveals the answer per question, and there is a "Show all" toggle.

**Landing motion rule: every animation keeps running and answers the reader.** Nothing plays once and stops; nothing needs a Pause button (hover or focus pauses anything that moves, and reduced motion turns it all off).

- **Signup logos:** the real files from `platform/static/logos` (xAI, SpaceX, OpenAI, Anthropic, Harvard, Stanford, IIT Bombay, BITS Pilani, IISc) plus NITs and IIITs as words, the same list as the live home page. Greyscale at 78% opacity, full colour and a slight lift on hover while the others dim. Endless marquee, hover pauses. The line "Signup email domains. Not endorsements." stays.
- **Testimonials:** the LinkedIn lead card stays fixed (its line retypes every 9 s and on hover). Beside it, two rows of every other real post (from `platform/components/Testimonials.svelte`, text transcribed verbatim, avatars cropped from the screenshots) move in opposite directions, 70 s and 80 s a loop. Each card links to the original post; hover or keyboard focus pauses its row. With reduced motion the rows become horizontal scrollers.
- **Footer wordmark:** lights up once when reached, then a wave travels through the dots forever (4.2 s, staggered by each dot's `--d`), and dots within reach of the cursor turn accent and grow.
- **Inference plate:** replays itself 2.6 s after finishing; pressing Pause, Step or Reset hands control to the reader.
- **Pen drawings:** redraw when pointed at (at most every 2.5 s).

**Speed-run pill** (landing page, centred under the nav, 14px below it, scrolls away with the page): one small rounded pill, 34px tall, paper fill, hairline border, no full-width strip. Inside: a pulsing accent dot with the mono label **ZOMATO SPEED-RUN** in accent ink, the countdown `HH:MM:SS` in tabular mono (to local midnight, like the live POTD pill), and a small ink **Try now →** pill. The whole pill is one link to the problem; its title and difficulty sit in the tooltip. Hover: the border turns accent and the arrow nudges right. Motion: the dot pulses and a faint peri sheen crosses the pill every 6s (both off under reduced motion). The company name comes from the problem's real `caseCompany`.

**Curriculum pages** (built by `tools/make_curriculum.py` from `data/curriculum.js`; replaces the old landing-page dialog). Every level has its own URL, so it can be shared, bookmarked, indexed and reached with the back button. Each page carries a title, a description written from its real chapter names, and Course JSON-LD.

- **`curriculum.html`, the hub:** "Pick where to start." and the six track folders (AI Systems, Inference, GPU Programming, DSA Sheet, Research Papers, then System Design and Robotics as "Being written"). Each open folder shows live counts and links to its page. A row of the AI Systems subjects sits underneath for one-click access. Every "Curriculum" link on the site points here.
- **Inference is its own track** (`curriculum-inference.html`), not an AI Systems subject; it has its own folder (tokens and a growing KV cache).
- **`curriculum-ai-systems.html`, the track:** left: track switcher dropdown and the 12 subjects grouped by tier. Middle: serif "AI Systems", stats (subjects, chapters, problems, solved), then one row per subject (number, serif name, its chapter names, chapter and problem counts, a thin progress line).
- **`curriculum-<subject>.html`, the subject** (11 AI Systems subjects plus inference, gpu-programming, dsa-sheet and research-papers), in the reader layout:
  - **Left:** a dropdown to switch subject (grouped by tier, then other tracks), the chapter list (follows your scroll, with solved/total once you start), and previous/next subject.
  - **Middle:** serif title, stats, progress bar and difficulty mix, then every chapter on the page. Each chapter has a numbered serif heading and its sub-sections, each with a "Theory" link where one exists and its problem rows (status ring, title, difficulty chip, arrow on hover). A dark "Next subject" card closes the page.
  - **Right:** "In this chapter", the current chapter's sub-sections, switching as you scroll.
  - **Phones:** the dropdown stays on top and chapters become a scrolling row of pills.
- **GPU Programming page:** opens with `kernel-3d`, an isometric CUDA launch: a 3×3×2 grid of blocks, block (2, 1, 1) in the accent and pulled out into its 4×4×2 threads, which light up in lane order (32 threads, one warp), with x = blockIdx.x · blockDim.x + threadIdx.x underneath. The CUDA chapter page (`cuda.html`) lives under it: its breadcrumb is Curriculum › GPU Programming, and CUDA is no longer in the top nav (Curriculum · Problemset · Research).
- **GitHub stars** are live everywhere (`js/stars.js`): read from the GitHub API, cached for an hour, shown with a plus ("951+"); the number in the HTML is only the fallback. The landing trust block repeats it as a pill under "8,000+ builders": "★ 951+ stars on GitHub, all of it open source".
- **Testimonials** open with a label "In their words" and a serif line, "What engineers say after building with it.", above the LinkedIn card and the moving wall.
- **A figure on every curriculum page**, picked in `tools/make_curriculum.py` (`FIG`):
  - Mathematics keeps the pen-and-ink plate (compass over a histogram).
  - New 3D figures, which run on their own and pause while pointed at: AI Systems (`ai-stack`: the four tiers as stacked slabs, one cube per subject, built from the data; each slab links to its tier), DSA Sheet (`dsa-search`: binary search over 16 sorted columns, lo / mid / hi closing in), Research Papers (`papers-iso`: a marked-up paper becoming code), Computer Vision (`cv-conv`: a 3×3 kernel sliding over a 7×7 image, filling a 5×5 feature map) and GPU (`kernel-3d`).
  - The other subjects reuse the matching theory diagram (attention matrix, inference, ring all-reduce, loss landscape and so on), which draws itself in with a pen and redraws on hover.
  - Reduced motion: everything still.
- **Toolbar on every subject page:** search ("/" focuses it), difficulty buttons (only the levels the page has, so DSA shows Mastery), and Filters (status: not started, attempted, solved; "only sections with problems"). It sticks under the nav. Non-matching rows, sections and chapters hide, as do their links in the chapter list; an empty state offers "Clear filters". The AI Systems page has search plus tier buttons.
- **Navigation is direct:** the landing loader plays on every fresh visit and every refresh, and is skipped only when you arrive from another TrenTorch page (an in-site link or back/forward). Same-site links prerender on hover (speculation rules) and pages cross-fade in 0.18 s (view transitions), both only where the browser supports them and never under reduced motion.
- **Dark mode:**
  - A sun/moon button sits in the nav on every page, just before the GitHub stars.
  - On a first visit the page follows the system setting; after a click, the choice is remembered (`tt-theme` in localStorage).
  - The theme is set by a tiny inline script in `<head>`, so there's no light flash.
  - Tokens (`css/tokens.css`, `html[data-theme=dark]`): neutral charcoal, no blue cast. Ground `#111111`, paper `#181818`, stone `#222221`, rules `#2A2A28` / `#3A3A37`, ink `#EDEAE2` / `#A9A7A1` / `#7E7C77`, accent `#E8473C` (ink `#F0645A`), peri `#241B1A` (diagram tints only).
  - The drawings' fixed ink, paper and side hexes are repainted from the tokens; red stays only on the lit element.
  - **Flat at night** (the block at the end of `tokens.css`):
    - Cards are charcoal or transparent with a hairline border, never tinted. Folders share one charcoal; the GPU band has no fill; callouts get a red left rule; ink-filled blocks (closing, "Next subject", "Practice beyond the modules", tooltips) turn charcoal, not cream.
    - Buttons are monochrome text actions (underlined) or hairline outlines; the arrow is the only red.
    - Active states are a thin red line: underline in the nav, left indicator in sidebars and rails, red border on pressed chips. No filled pills.
    - Filters are flat segmented controls with hairline separators and a red underline on the active segment.
    - Theory widget canvases are flipped with an invert filter (stopgap; production widgets read the tokens).
  - The lead testimonial stays dark; black logo files and the torch mark are inverted to read on the dark ground.
- **Landing motion:** reveals replay every time a block scrolls into view (up or down): the class comes off on exit and goes back on entry. Everything runs 1.5× faster than the first pass (reveal ~0.6 s, strokes ~0.73 s, count-up ~1.07 s, loader ~0.9 s). Loops (inference plate, GPU tour, testimonial typing) start once and keep going. The loader plays on every fresh visit and refresh and is skipped only for in-site navigation (an internal referrer on a normal navigation, or back/forward); the reveals always run when motion is allowed.
- **Curriculum headline and strip:** the company in "Build the instincts of an Anthropic research engineer" changes every 1.3 s with a 0.2 s fade. The pinned module strip below scrolls over 520vh (was 340vh) and starts moving at 14% of the section, so a reader sees several companies before the strip carries them on.
- **Landing trust block:** the signup logos sit in a narrower centred block (1080px); the testimonials (LinkedIn card and moving wall) run edge to edge.
- On the real site, Curriculum **is** the existing Modules section (`/modules/...`), restyled and relabelled. Subject pages nest under it (e.g. `/modules/aisys/mathematics`); the prototype uses flat files.


**Problemset** (`problemset.html`, built by `tools/make_problemset.py`; data in `data/problemset.json` from `tools/make_problemset_data.py`: every problemset README's front matter, the domain names and titles, and past Problems of the Day from `data/potd.ts`). No number on the page is typed by hand.

- **Hero:** label "Practice", 84px "Problemset", three live stats (Problems, Domains, Completed: counted from the data and the reader's solved list), the speed-run pill. Right: the `ps-stack` figure, three isometric layers wired to their equations: the loss bowl f(x) = xᵀAx with a ball running gradient descent on it forever (each run starts from a new rim point), the weight grid ∇f(x) = 2Ax with a travelling pulse, the chip with data flowing up (x_{t+1} = x_t − η∇f(x_t)). Pointing at a layer or its equation lifts that layer, dims the others and turns the equation accent; clicking the bowl drops the ball there; the layers lean slightly with the cursor. Reduced motion: the finished descent path is drawn still.
- **Domains sidebar:** pinned to the left edge of the page (292px, sticky), "Domains · 5" with a collapse button (collapses to a 68px icon rail, remembered). Rows: line icon, name, count (counts follow the other filters). "All problems" first. Active: peri fill, accent icon and count. Below 900px it becomes a sticky horizontal strip of pills.
- **List panel:** mono domain name, the domain's title in serif (e.g. "Mathematics for ML"), its plate (animating gently on its own), and a "0 / 53 solved" line with an accent meter. Then search, difficulty segments and Filters. Topics are not repeated as chips on the page: they live only in Filters.
- **Filters:** status, topic and company (each with a find field), "Company case studies" and "Past Problem of the Day" switches, Reset and "Show N problems".
- **Rows:** column header (# · Problem · Topic · Difficulty), status ring, number, title with company tag (and a dark "POTD date" tag for past picks), topic in a stone chip, difficulty in a tinted chip, an arrow that appears on hover.

**Compact navigator** (`.navdd`, left column of reading pages): a mono label, then one dropdown button showing the current item (`D1 · Global memory coalescing`, or the section in view on the paper page, updated by scroll-spy). It opens a panel of every chapter grouped by part (`<details>` groups with counts), or every section numbered. The current row has a peri fill and a 2px accent edge. Below the button sit a small meta line (part, position, % read) and previous/next links. Long lists never sit open in the page. The paper header is direct: label, title, authors, then three actions in one row: **Solve this paper** (ink button, dropdown of the paper's exercises), **Original PDF** (line button to arXiv) and **Know these first · 5** (line button, dropdown of prerequisite revisions). There is no problem / idea / result block and no metadata chips: anything that does not help the reader start is left out. Header motion: the title words rise in, the attention-matrix cells fill row by row, then a query-row outline sweeps down the matrix every 1.5s (all off under reduced motion).

**Workspace** (after the live IDE in `routes/ide/[id]`, `IdeHeader`, `GuidePane`, `IdeStatusBar`):

- **Header** (56px, 3-column grid):
  - Left: dot wordmark, divider, back arrow, a problem-list button ("Problemset / *title*") that opens a left drawer, then previous / `1 / 5` / next.
  - Centre: Run (paper, hairline border, play icon) and Submit (accent fill).
  - Right: GitHub star count and a More menu (Reset code; Re-attempt question).
- **Question pane:**
  - A 40px pane header with a mono "Question" label. No macOS window dots: they are not part of this theme. Resizing is by the drag handles.
  - A 76px vertical section rail with icon-and-label tabs: Description, Theory, Hints, Solution. The active tab has a paper fill and a 2px accent edge; the hint count shows on the Hints tab.
  - Content (24px / 28px padding). Every tab starts with the same head: code label, 30px title, difficulty dot (green / amber / red), company badge (peri pill), mono tags.
  - Description: statement, signature (night block), examples (Input/Output grid), then a "Theory for this problem" link box.
  - Hints open one at a time; the Solution is locked behind a deliberate click.
- **Editor pane** (night): header with code icon, language chip, file name and Reset. Line-number gutter, syntax colour, Tab inserts 4 spaces, auto-indent. Enter and Shift+Enter insert an indented new line; activate Run or Submit to execute code. Code is saved per problem.
- **Results pane** (paper): tabs Test result / Console, a pass count on the right ("3/3 passed", green or red), and a collapse chevron. Running opens it.
  - Test result: a summary line, then one card per case (Input, Expected, Got). Hidden cases show only pass or fail unless they fail.
  - For kernels: a report grid first (coalescing with a meter, bytes moved / useful, threads, reference value).
  - On an accepted submit: a peri banner with the summit plate and the consistency line.
- **Status bar** (28px, mono 11.5px): runtime dot (green ready, amber pulsing while loading, red on error) and text, language, then `Ln, Col` and "Saved".
- **Problem drawer:** a native `<dialog>` sliding in from the left: numbered rows with title, code and difficulty; the current row has an accent left edge. The summit plate closes the drawer.

**Palette picker** (preview only): a bottom-right pill that opens a panel with accent swatches and ground swatches, remembered in `localStorage` (`tt-accent`, `tt-ground`).

**Footer**, in order:

1. Columns: about, Practice, Learn, Project.
2. The full-width dot wordmark.
3. The credit line "Designed by **Aadityansha**" (bold name followed by the accent square).
4. The fine print.

---

## 6. Illustration system

The plates are pen-and-ink: hand-built SVG generated from `illustrations/illustrations.js`. `build.mjs` prerenders them into pages (`<!--ILL:name {json}-->`) and writes standalone files to `illustrations/svg/`. Each plate is an engineering drawing of one idea, not a scene.

- **Strokes.** Ink `#171820` at 0.8–1.6px; emphasis at 2–2.4px. Rounded caps and joins.
- **Fills.** Only the accent (`#D11F1F`) and its tint (`#F8DADA`). Paper `#FFFFFF` is used for knockouts, and stone `#ECECE7` or 45° hatching for "inactive" or "wasted".
- **Grid.** A 24px faint grid (`#E9E3D8`) behind technical plates.
- **Text in plates.** Geist Mono 10–12px for axis and part labels; Instrument Serif italic 15–19px for the one human annotation ("each value leaves global memory once per tile").
- **Repainting.** These rules in `tokens.css` repaint every plate with the live theme. Draw only in these hexes:
  ```css
  svg [fill="#D11F1F"]{fill:var(--ultra)}   svg [stroke="#D11F1F"]{stroke:var(--ultra)}
  svg [fill="#F8DADA"]{fill:var(--peri)}    svg [fill="#FFFFFF"]{fill:var(--paper)}
  svg [fill="#ECECE7"]{fill:var(--stone)}   svg [stroke="#E9E3D8"]{stroke:var(--grid)}
  ```
- **Accessibility.** Every plate has `role="img"`, an `aria-label` and a `<title>`. Decorative plates inside link cards are `aria-hidden`.
- **Determinism.** Plates are deterministic: a seeded PRNG gives the same output every build.

**Library:**

| Group | Plates |
|---|---|
| Hero and curriculum | neural-planes, attention-matrix, computational-graph, function-sketch |
| GPU | gpu-hierarchy, tiled-matmul, memory-coalescing, bank-conflicts, ring-allreduce (sm-anatomy is retired from pages) |
| Inference | inference, batching |
| Papers and case studies | paper-stack, stable-softmax, unit-norm, entropy-clicks |
| Free and footer | loss-landscape |
| Closers | summit, climb, voyager |

**Closers (motivational plates).** Every long page ends with one closing plate and one line of serif italic. These carry forward the old site's DSA summit, CUDA climb and footer constellation. They are drawn as joined points so the three read as one family. The accent marks the goal and the reach toward it.

| Page | Plate | Line |
|---|---|---|
| Problemset / DSA | `summit` (figure leaping up stairs to a GM flag) | "Grandmasters aren't made by courses, they're made by consistency." + "Every hard problem, every contest, every wrong answer is a step toward the summit." |
| CUDA | `climb` (constellation climber, lit star, doubting crowd) | "Neural networks were out of fashion for decades. Geoffrey Hinton kept training them anyway, and later shared a Nobel Prize for it." + "You don't need to follow the trend. Believing in your intuition is what it takes." |
| Papers | `voyager` (astronaut constellation reaching a small network) | "Every paper you read is one more star joined to the map." |

Closers sit at 82% opacity. With motion allowed, the reach line's dashes drift and the goal star breathes.

---

## 7. Motion

The house easing is `--ease: cubic-bezier(.16, 1, .3, 1)` (expo-out). Durations:

| Kind | Duration |
|---|---|
| Micro (hover, press) | 0.2–0.3s |
| Reveals | 0.9–1.1s |
| Headline word swaps | 0.7s |

- **Gate all motion.** An inline head script adds `.intro` to `<html>` only when `prefers-reduced-motion: no-preference` and the browser is not automated. Every entrance animation is written under `.intro …`. With reduced motion the page renders complete and still.
- **Reveals.** An IntersectionObserver adds `.in` to `[data-r]` elements: opacity 0 → 1 and translate 44px → 0. Use `--rd` for stagger delays of about 110–120ms.
- **Scroll-driven effects.** The progress bar, hero drift, paper fan, word ink fill and pinned horizontal curriculum are pure CSS. They are wrapped in `@supports ((animation-timeline: view()) and (animation-range: entry))` inside a no-preference media query, and are decorative, so they degrade to nothing.
- **Loader.** The dot wordmark pops in dot by dot over about 1s with a 000→100 counter, lifts away at 1.5s, and can be skipped with a click. It shows only with motion allowed.
- **Signature motions.** Use these few and nothing else.
  - Rotating hero subject (letters rise and blur in).
  - Rotating company in the curriculum headline.
  - Neural-plane activation chains.
  - Loss-landscape ball rolling downhill.
  - Ink-filling statement words.
  - Typed lead testimonial.
  - Figure lines drawing in when a control changes.
- **Pause control.** Auto-moving content (the logo marquee, testimonial spotlight) has a visible Pause control or pauses on hover.

---

## 8. Accessibility and quality bar

- Text contrast is at least 4.5:1. `--ink-3` on ivory is the floor for small text; never go lighter.
- Every control is a real `<button>` or `<a>` with a visible `:focus-visible` ring (2px accent, 3px offset). Touch targets are at least 44px in the workspace and on primary controls.
- Use `aria-pressed` for toggles, `aria-expanded` for disclosures, and `role="tablist"` with arrow-key movement for tabs. Use `aria-live="polite"` for figure readouts and the test console.
- Inputs are 16px or larger.
- The skip link comes first in `<body>`.
- Nothing overflows a 360px viewport.

---

## 9. Bringing it into the repo (`TrenTorch_Web/platform`)

The platform is SvelteKit with Tailwind v4: `platform/routes/layout.css` imports `tailwindcss` and maps tokens with `@theme inline`, shadcn-style.

1. **Fonts.** Copy `ui-design/site/fonts/*.woff2` to `platform/static/fonts/`. Add the `@font-face` rules from `css/tokens.css` (paths `/fonts/...`) to `layout.css`. Set:
   ```css
   --font-sans: 'Instrument Sans', ui-sans-serif, system-ui, sans-serif;
   --font-mono: 'Geist Mono', ui-monospace, 'SFMono-Regular', Menlo, monospace;
   --font-serif: 'Instrument Serif', 'Times New Roman', serif;
   ```
   Inter is currently the sans; replace it.
2. **Tokens.** Map the shadcn variables onto these values in `:root`:
   ```css
   --background: #F6F6F3;  --foreground: #171820;
   --card: #FFFFFF;        --card-foreground: #171820;
   --popover: #FFFFFF;     --popover-foreground: #171820;
   --primary: #D11F1F;     --primary-foreground: #FFFFFF;   /* or the chosen accent */
   --secondary: #ECECE7;   --secondary-foreground: #171820;
   --muted: #ECECE7;       --muted-foreground: #6B6C74;
   --accent: #F8DADA;      --accent-foreground: #AE1717;
   --border: #E0E0DA;      --input: #C9C9C2;  --ring: #D11F1F;
   --radius: 0.75rem;
   ```
   Also add the TrenTorch tokens (`--ivory --paper --stone --grid --rule --rule-2 --ink --ink-2 --ink-3 --ultra --ultra-ink --peri --peri-2 --night*`). Expose them in `@theme inline` (for example `--color-paper: var(--paper)`) so you can write `bg-paper text-ink-3 border-rule`.
3. **Dark theme** (`.dark`). It is designed: use the dark tokens and the "flat at night" rules above (and `REDESIGN_HANDOFF.md` §2.1). Plates use `currentColor` for ink, or keep the `svg [fill="#171820"]{fill:var(--ink)}` repaint rules.
4. **Components to restyle.** The names are from `platform/components`; read each before changing it.

   | Component | Change |
   |---|---|
   | `Navbar.svelte` | Dot wordmark left, five links, GitHub with the gold star. **No "Explore TrenTorch" button in the nav.** |
   | `Footer.svelte` | Columns, full-width dot wordmark, credit line |
   | `DsaSummit.svelte` | Becomes the `summit` closer |
   | `cuda/CudaFooter.svelte` | Becomes `climb`, inline SVG instead of the inverted image |
   | `FooterVoyager.svelte` | Becomes `voyager` |
   | `Folder.svelte`, `DomainArt.svelte` | Follow the folder cards |
   | `PaperReader.svelte`, `papers/*` | Follow §5 equation, symbol, glossary and worked-example patterns |
   | `ide/*` | Follow the workspace |
   | `ModuleAccordion.svelte` | Follows the module card list |
5. **Illustrations.** Port `illustrations.js` to a `$lib/illustrations` module. Each function returns an SVG string, so render with `{@html}`, or convert hot ones to Svelte components. Keep the hex convention so the theme repaint rules work.
6. **KaTeX.** Paper TeX uses `\htmlClass`, so render with `trust: true, strict: false`. One guide string contains a literal tab where `\t` was meant; replace `\t` with `\\t` before rendering, or fix the data.

---

## 10. Don'ts

- A second accent, gradients as decoration, glassmorphism, drop shadows at rest, neon, purple-to-blue gradients.
- Icons as decoration, emoji, stock photos or 3D renders.
- Hard-coded counts ("12 modules, 600 questions") in marketing copy. Use frontier language instead, and keep real counts inside the product.
- Coloured words in headlines (except the accent stop and the rotating subject in the hero).
- Text below 12.5px for sentences, or `--ink-3` text on `--stone`.
- Motion that ignores reduced-motion, or auto-moving content without a pause.
- A code editor as a marketing illustration. Show the mechanism instead.


## Logo

- Files: `assets/logo-mark.png` (the neural torch, transparent), `assets/icon-32.png` / `icon-180.png` / `icon-512.png` (torch on a porcelain disc, for the tab and home screen), `assets/logo-badge.png` (the round badge).
- The nav shows the torch mark (28px tall, 23px on phones) followed by the dotted wordmark. The landing loader shows the torch above the dotted grid wordmark.
- In dark mode the mark is flipped with `filter: invert(1) hue-rotate(180deg)`, so the ink turns light and the red stays red. For production, ask for an SVG of the mark and ship a dark variant instead of the filter.
- The landing trust row pairs the live GitHub stars pill with a "Selected for the Vercel OSS Program" pill.
