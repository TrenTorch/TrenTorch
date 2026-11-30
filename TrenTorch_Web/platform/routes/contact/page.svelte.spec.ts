import { cleanup, fireEvent, render, screen } from '@testing-library/svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import ContactPage from './+page.svelte';

vi.mock('$app/state', () => ({ page: { url: new URL('http://localhost/contact') } }));
vi.mock('$env/static/public', () => ({ PUBLIC_BUG_REPORT_TURNSTILE_SITE_KEY: 'test' }));

describe('Contact page', () => {
	afterEach(cleanup);

	it('opens the bug report form', async () => {
		render(ContactPage);
		expect(screen.queryByRole('dialog')).toBeNull();
		await fireEvent.click(screen.getByRole('button', { name: /Report a bug/ }));
		expect(screen.getByRole('dialog')).toBeInTheDocument();
		expect(screen.getByLabelText('What is wrong')).toBeInTheDocument();
	});

	it('offers the TrenTorch mail and X page for feedback', () => {
		render(ContactPage);
		expect(screen.getByRole('link', { name: /engineering@trentorch.com/ })).toHaveAttribute(
			'href',
			'mailto:engineering@trentorch.com'
		);
		expect(screen.getByRole('link', { name: /@TrenTorch/ })).toHaveAttribute(
			'href',
			'https://x.com/TrenTorch'
		);
	});

	it('lists each team member with role, photo and X, GitHub and LinkedIn links', () => {
		render(ContactPage);
		for (const [name, role, x, github, linkedin] of [
			[
				'Rocky',
				'Principal Maintainer & Infrastructure Architect',
				'rockyt07',
				'Shashank-Tripathi-07',
				'in/rocky0714'
			],
			[
				'Shivtej Gaikwad',
				'Maintainer & Head of EngOps',
				'ShivtejG236',
				'ShivtejG236',
				'in/shivtej-gaikwad'
			],
			[
				'Maanas Tyagi',
				'Maintainer & Core Engineer',
				'maanas_tyagi',
				'maanas1234',
				'in/maanas-tyagi-1b955b23b'
			],
			[
				'Aadityansha Verma',
				'Maintainer & Growth Lead',
				'aadityansha_06',
				'aadityansha06',
				'in/aadityansha-verma-a4a35a213'
			]
		]) {
			expect(screen.getByText(role)).toBeInTheDocument();
			expect(screen.getByAltText(name)).toHaveAttribute(
				'src',
				expect.stringContaining(`github.com/${github}.png`)
			);
			expect(screen.getByRole('link', { name: `${name} on X` })).toHaveAttribute(
				'href',
				`https://x.com/${x}`
			);
			expect(screen.getByRole('link', { name: `${name} on GitHub` })).toHaveAttribute(
				'href',
				`https://github.com/${github}`
			);
			expect(screen.getByRole('link', { name: `${name} on LinkedIn` })).toHaveAttribute(
				'href',
				`https://linkedin.com/${linkedin}`
			);
		}
	});

	it('links the TrenTorch GitHub org and LinkedIn page', () => {
		render(ContactPage);
		expect(screen.getByRole('link', { name: /Issues and ideas on GitHub/ })).toHaveAttribute(
			'href',
			'https://github.com/TrenTorch'
		);
		expect(screen.getByRole('link', { name: /Follow us on LinkedIn/ })).toHaveAttribute(
			'href',
			'https://linkedin.com/company/trentorch'
		);
		expect(screen.getByRole('heading', { name: 'Reach out to the team' })).toBeInTheDocument();
	});
});
