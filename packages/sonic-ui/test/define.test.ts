import { assert, describe, expect, test, vi } from 'vitest';

const tintModules = [
	'lib/band-levels.js',
	'lib/oklch.js',
	'lib/ready-tint.js',
	'lib/strip-tint.js',
	'lib/wave-tint.js',
	'lib/waveform-tint.js',
];

async function modulesReached(file: string, reached = new Set<string>()): Promise<Set<string>> {
	if (reached.has(file)) return reached;

	reached.add(file);

	const loaded: unknown = await import(/* @vite-ignore */ `../dist/default/${file}?raw`);
	assert(typeof loaded === 'object' && loaded !== null && 'default' in loaded, file);

	const imported = [
		...String(loaded.default).matchAll(/^(?:export|import)\b[^'"]*['"](\.{1,2}\/[^'"]+)['"]/gm),
	].map(([, specifier = '']) => new URL(specifier, `file:///${file}`).pathname.slice(1));

	await Promise.all(imported.map((next) => modulesReached(next, reached)));

	return reached;
}

// Registration is once per file, so the dial entry is checked before the full one runs
describe('the built define entries', { shuffle: false }, () => {
	// Imports the built entry points, since tsdown drops a side-effect import unless `sideEffects` lists its source
	test('the define entry points register their tags', async () => {
		// @ts-expect-error -- declarations ship in the development tree only
		await import('../dist/default/define/dial.js');

		expect(customElements.get('sonic-dial')).toBeDefined();
		expect(customElements.get('sonic-button')).toBeUndefined();

		// @ts-expect-error -- declarations ship in the development tree only
		await import('../dist/default/define.js');

		for (const tag of [
			'sonic-dial',
			'sonic-envelope',
			'sonic-button',
			'sonic-switch',
			'sonic-ticker',
			'sonic-toggle',
			'sonic-meter',
			'sonic-number',
			'sonic-region',
			'sonic-segmented',
			'sonic-slider',
			'sonic-spectrum',
			'sonic-split',
			'sonic-waveform',
			'sonic-wavestrip',
			'sonic-xy',
		]) {
			expect(customElements.get(tag), tag).toBeDefined();
		}
	});

	test('only the full entry reaches the tint, so a per-control import draws two-tone', async () => {
		for (const entry of ['define/waveform.js', 'define/wavestrip.js']) {
			const reached = await modulesReached(entry);

			expect(
				tintModules.filter((module) => reached.has(module)),
				entry,
			).toEqual([]);
		}

		const full = await modulesReached('define.js');

		expect(tintModules.filter((module) => !full.has(module))).toEqual([]);
	});

	test('the default tree leaves out the missing-sheet warning', async () => {
		const warn = vi.spyOn(console, 'warn').mockReturnValue();

		// @ts-expect-error -- declarations ship in the development tree only
		await import('../dist/default/define.js');
		document.body.innerHTML = '<sonic-button></sonic-button>';
		await new Promise((resolve) => requestAnimationFrame(resolve));

		expect(warn).not.toHaveBeenCalled();
		warn.mockRestore();
	});
});
