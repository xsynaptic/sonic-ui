import type { Locator } from '@playwright/test';

import { expect, test } from '@playwright/test';

import { expectRuns, paintedLine, paintedRuns } from './paint-probe.ts';
import { boxOf } from './pointer.ts';

const size = 200;
const ratios = { gap: 0.05, inset: 0.04, notch: 0.1, ring: 0.1, scale: 0.2 };

const stops = '<span data-sonic-value="0"></span><span data-sonic-value="100"></span>';

const cases = [
	{ attributes: '', band: 0, children: '', name: 'a plain' },
	{ attributes: '', band: ratios.scale, children: stops, name: 'a scaled' },
	{ attributes: 'notched step="50"', band: ratios.notch, children: '', name: 'a notched' },
	{
		attributes: 'notched step="50"',
		band: ratios.scale + ratios.notch,
		children: stops,
		name: 'a scaled and notched',
	},
];

function dentOf(dial: Locator): Promise<string> {
	return dial.evaluate((element) => getComputedStyle(element, '::before').opacity);
}

for (const { attributes, band, children, name } of cases) {
	test(`an inset moves the ring, the cap and the modulation of ${name} dial in from its edge`, async ({
		page,
	}) => {
		await page.goto('/fixtures/');
		await page.evaluate(
			(markup) => {
				document.body.insertAdjacentHTML('afterbegin', markup);
			},
			`<div id="dented" style="background: #000; width: max-content; --sonic-relief: 0; --sonic-dial-size: ${String(size)}px; --sonic-dial-ring-inset-ratio: ${String(ratios.inset)}; --sonic-dial-ring-ratio: ${String(ratios.ring)}; --sonic-dial-gap-ratio: ${String(ratios.gap)}; --sonic-dial-notch-ratio: ${String(ratios.notch)}; --sonic-dial-scale-ratio: ${String(ratios.scale)}; --sonic-cap: #00f; --sonic-cap-hover: #00f; --sonic-cap-edge: transparent; --sonic-ink: transparent; --sonic-lit: #f00; --sonic-unlit: #f00; --sonic-modulation: #0f0"><sonic-dial aria-label="Dented" id="dented-dial" value="50" ${attributes}>${children}</sonic-dial></div>`,
		);

		const host = page.locator('#dented-dial');
		const dial = host.locator('.sonic-dial');

		expect(await dentOf(dial)).toBe('1');
		expect(await dentOf(page.locator('#level .sonic-dial'))).toBe('0');

		const [from, width] = [size * (band + ratios.inset), size * ratios.ring];
		const ringRuns: Array<[number, number]> = [
			[from, from + width],
			[size - from - width, size - from],
		];

		expectRuns(
			paintedRuns(await paintedLine(dial, 'x'), ([red]) => red > 127),
			ringRuns,
		);

		const capInset = from + width + size * ratios.gap;
		const [outer, cap] = [await boxOf(dial), await boxOf(host.locator('.sonic-dial-cap'))];

		expect(cap.x - outer.x).toBeCloseTo(capInset, 0);
		expect(cap.width).toBeCloseTo(size - 2 * capInset, 0);

		await host.evaluate((element) => {
			element.setAttribute('modulation', '100');
		});
		expectRuns(
			paintedRuns(await paintedLine(dial, 'x'), ([, green]) => green > 127),
			[[size - from - width, size - from - width * 0.55]],
		);

		await host.evaluate((element) => {
			element.removeAttribute('modulation');
			Object.assign(element, { modulationValue: 50 });
		});
		expectRuns(
			paintedRuns(await paintedLine(dial, 'y'), ([, green]) => green > 127),
			[[from, from + width]],
		);
	});
}

// Lit red over black, with no unlit track, so a pixel's red channel reads how lit the ring is there
function ringRedsAcross(painted: Awaited<ReturnType<typeof paintedLine>>): Array<number> {
	const scale = painted.pixels.length / painted.lengthPx;

	return paintedRuns(painted, ([red]) => red > 8).map(
		([from, to]) => painted.pixels[Math.round(((from + to) / 2) * scale)]?.[0] ?? 0,
	);
}

test('a dimmed ring start brightens the arc toward the value, from the origin either way', async ({
	page,
}) => {
	await page.goto('/fixtures/');
	await page.evaluate(() => {
		document.body.insertAdjacentHTML(
			'afterbegin',
			`<div id="brightening" style="display: flex; background: #000; width: max-content; --sonic-relief: 0; --sonic-dial-size: 200px; --sonic-dial-ring-ratio: 0.1; --sonic-dial-ring-start-lit: 0.12; --sonic-cap: #000; --sonic-cap-hover: #000; --sonic-cap-edge: transparent; --sonic-ink: transparent; --sonic-lit: #f00; --sonic-unlit: transparent"><sonic-dial aria-label="Rising" id="rising" value="100"></sonic-dial><sonic-dial aria-label="Falling" id="falling" min="-50" max="50" origin="0" value="-50"></sonic-dial></div>`,
		);
	});

	// Mid-height crosses the sweep at a fifth and four fifths of the way round
	const rising = ringRedsAcross(await paintedLine(page.locator('#rising .sonic-dial'), 'x'));
	const falling = ringRedsAcross(await paintedLine(page.locator('#falling .sonic-dial'), 'x'));

	expect(rising).toHaveLength(2);
	expect(rising[0]).toBeCloseTo(255 * (0.12 + 0.88 * 0.2), -1);
	expect(rising[1]).toBeCloseTo(255 * (0.12 + 0.88 * 0.8), -1);
	expect(falling).toHaveLength(1);
	expect(falling[0]).toBeCloseTo(255 * (1 - 0.88 * 0.4), -1);
});
