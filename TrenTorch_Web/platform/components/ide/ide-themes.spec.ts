import { describe, it, expect } from 'vitest';
import { getTheme, themeStyle } from './ide-themes';

describe('themeStyle', () => {
	it('uses a white fill with dark type for the CTA on dark themes', () => {
		const style = themeStyle(getTheme('charcoal')!);
		expect(style).toContain('--ide-cta-bg:#ffffff');
		expect(style).toContain('--ide-cta-fg:#111111');
	});

	it('uses a yellow fill with black type for the CTA on light themes', () => {
		const style = themeStyle(getTheme('porcelain')!);
		expect(style).toContain('--ide-cta-bg:#ffd43b');
		expect(style).toContain('--ide-cta-fg:#000000');
	});
});
