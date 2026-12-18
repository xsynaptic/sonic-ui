import { assert, expect, test } from 'vitest';

import '#define/region.ts';

import { installCanvasFakes } from './canvas-fakes.ts';

test('a region defined and connected before its strip is drawn when the strip connects', async () => {
	installCanvasFakes();
	document.body.innerHTML = `
		<sonic-wavestrip max="300">
			<sonic-region aria-label="Loop" end="130" start="100"></sonic-region>
		</sonic-wavestrip>
	`;

	const region = document.querySelector('sonic-region');
	assert(region, 'The page has no region');
	expect(region.start).toBe(100);

	await import('#define/wavestrip.ts');

	const part = document.querySelector('.sonic-wavestrip-regions > .sonic-region');

	expect(part?.getAttribute('aria-valuenow')).toBe('100');
	expect(part?.getAttribute('aria-label')).toBe('Loop');
});
