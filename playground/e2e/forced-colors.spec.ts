import type { Locator, Page } from '@playwright/test';

import { expect, test } from '@playwright/test';

import {
	canvasPixels,
	expectPixel,
	middleOf,
	paintedColour,
	pixelAt,
	tickColumn,
} from './canvas-probe.ts';
import { clear, systemColour } from './colour.ts';
import { noForcedColours } from './pointer.ts';
import { stillTransitions } from './state.ts';

// A part paints at all only if it opts out; forced colours drop gradients and force backgrounds to Canvas
const drawnParts = [
	'#locked .sonic-dial-notches',
	'.sonic-dial-ring',
	'#locked .sonic-dial-modulation',
	'.sonic-dial-cap',
	'.sonic-dial-indicator::before',
	'.sonic-slider-groove',
	'#fader .sonic-slider-modulation',
	'.sonic-slider-cap',
	'#wavestrip .sonic-wavestrip-marker',
	'#waveform .sonic-waveform-playhead',
	'.sonic-button-cap',
	'.sonic-segmented-cap',
	'.sonic-meter-segments',
	'.sonic-meter-bar',
	'.sonic-meter-clip',
	'#ladder .sonic-meter-bar',
	'#scaled .sonic-scale-tick',
	'#talk .sonic-switch-bushing',
	'#talk .sonic-switch-bat::before',
	'#talk .sonic-switch-bat::after',
	'#route .sonic-toggle-well',
	'#route .sonic-toggle-cap',
	'#xy .sonic-xy-field::before',
	'#xy .sonic-xy-field::after',
	'#xy .sonic-xy-puck::before',
	'#envelope .sonic-envelope-handle[data-sonic-stage="decay"]',
	'#tempo .sonic-number-increment::before',
	'#keyboard .sonic-keyboard-cap',
	'#keyboard .sonic-keyboard-cap::before',
];

async function paintOf(
	page: Page,
	selector: string,
): Promise<{ colour: string; drop: string; image: string }> {
	return page.locator(selector).evaluate((cap) => {
		const style = getComputedStyle(cap);

		return {
			colour: style.backgroundColor,
			drop: style.boxShadow.split(/,(?![^(]*\))/, 1)[0]?.trim() ?? '',
			image: style.backgroundImage,
		};
	});
}

const focusable = [
	'.sonic-dial',
	'.sonic-slider',
	'.sonic-wavestrip-canvas',
	'.sonic-region',
	'.sonic-waveform',
	'.sonic-number',
	'.sonic-button',
	'.sonic-segmented-option',
	'.sonic-switch-position',
	'.sonic-toggle-position',
	'.sonic-xy-axis',
	'.sonic-keyboard-key',
];

test.skip(({ browserName }) => browserName === 'webkit', noForcedColours);

test.beforeEach(async ({ page }) => {
	await page.emulateMedia({ forcedColors: 'active' });
	await page.goto('/fixtures/');
});

test('a toggle draws its cap in CanvasText, and its well in Canvas until a lit position is chosen, a coloured one in its system colour', async ({
	page,
}) => {
	const backgroundOf = (part: string): Promise<string> =>
		page.locator(`#route ${part}`).evaluate((element) => getComputedStyle(element).backgroundColor);

	expect.soft(await backgroundOf('.sonic-toggle-cap')).toBe(await systemColour(page, 'CanvasText'));
	expect.soft(await backgroundOf('.sonic-toggle-well')).toBe(await systemColour(page, 'Canvas'));

	await page.getByRole('radio', { name: 'Dry' }).click();
	expect.soft(await backgroundOf('.sonic-toggle-well')).toBe(await systemColour(page, 'Highlight'));

	await page.getByRole('radio', { name: 'Wet' }).click();
	expect.soft(await backgroundOf('.sonic-toggle-well')).toBe(await systemColour(page, 'Mark'));
});

test('a hovered or latched cap keeps to system colours, and a disabled latched cap inks in the colour its grey fill is drawn against', async ({
	page,
}) => {
	const [buttonFace, highlight] = [
		await systemColour(page, 'ButtonFace'),
		await systemColour(page, 'Highlight'),
	];
	const button = page.locator('#mute .sonic-button');

	await page.evaluate(() => {
		const loud = {
			'--sonic-cap': 'rgb(255, 0, 0)',
			'--sonic-cap-disabled': 'rgb(0, 255, 0)',
			'--sonic-cap-hover': 'rgb(255, 0, 255)',
			'--sonic-cap-lit': 'rgb(0, 0, 255)',
			'--sonic-cap-lit-hover': 'rgb(255, 255, 0)',
		};

		for (const [name, value] of Object.entries(loud)) document.body.style.setProperty(name, value);
	});
	await page.locator('#level .sonic-dial').hover();
	const dial = await paintOf(page, '#level .sonic-dial-cap');

	await button.hover();
	const hovered = await paintOf(page, '#mute .sonic-button-cap');

	await button.click();
	const latched = await paintOf(page, '#mute .sonic-button-cap');
	const option = await paintOf(page, '#mode [aria-checked="true"] .sonic-segmented-cap');

	const transparentDrop = expect.stringMatching(clear);

	expect({ dial, hovered, latched, option }).toEqual({
		dial: { colour: buttonFace, drop: transparentDrop, image: 'none' },
		hovered: { colour: buttonFace, drop: transparentDrop, image: 'none' },
		latched: { colour: highlight, drop: transparentDrop, image: 'none' },
		option: { colour: highlight, drop: transparentDrop, image: 'none' },
	});

	await page.evaluate(() => {
		for (const id of ['mute', 'mode'])
			document.querySelector(`#${id}`)?.setAttribute('disabled', '');
	});

	const inks = await page.evaluate(() =>
		['#mute .sonic-button-cap', '#mode [aria-checked="true"] .sonic-segmented-cap'].map(
			(selector) => {
				const cap = document.querySelector(selector);

				return cap ? getComputedStyle(cap).color : 'missing';
			},
		),
	);

	expect(inks).toEqual([buttonFace, buttonFace]);

	const grayText = await systemColour(page, 'GrayText');

	const disabledButton = await paintOf(page, '#mute .sonic-button-cap');
	const disabledOption = await paintOf(page, '#mode [aria-checked="true"] .sonic-segmented-cap');

	expect([disabledButton.colour, disabledOption.colour]).toEqual([grayText, grayText]);
});

test('a held button that is off draws no glow and keeps its ink', async ({ page }) => {
	const button = page.locator('#mute .sonic-button');
	const legend = button.locator('.sonic-button-cap > svg');

	await button.hover();

	const ink = await legend.evaluate((element) => getComputedStyle(element).color);

	await page.mouse.down();
	await expect(legend).toHaveCSS('color', ink);
	expect(await button.evaluate((element) => getComputedStyle(element, '::before').content)).toBe(
		'none',
	);
	await page.mouse.up();
});

test('a bare blank cap is edged by its rim alone', async ({ page }) => {
	await page.goto('/fixtures/no-theme/');

	const buttonText = await systemColour(page, 'ButtonText');
	const [, rim, edge] = await page
		.locator('#bare-blank .sonic-button-cap')
		.evaluate((cap) => getComputedStyle(cap).boxShadow.split(/,(?![^(]*\))/));

	expect(rim?.trim()).toContain(buttonText);
	expect(edge?.trim()).toMatch(clear);
});

test('drawn parts opt out of forced colours, and the indicator, the number box and a modulation tick keep to system colours', async ({
	page,
}) => {
	await test.step('every drawn part opts out of forced colours and paints, and every focusable element stays forced', async () => {
		const parts = await page.evaluate((selectors) => {
			return selectors.map((selector) => {
				const [element = '', pseudo] = selector.split('::', 2);
				const found = document.querySelector(element);
				if (!found) return { missing: true, selector };

				const style = getComputedStyle(found, pseudo === undefined ? undefined : `::${pseudo}`);

				return {
					adjust: style.forcedColorAdjust,
					isPainted:
						style.backgroundImage !== 'none' || style.backgroundColor !== 'rgba(0, 0, 0, 0)',
					selector,
				};
			});
		}, drawnParts);
		const adjusts = await page.evaluate(
			(selectors) =>
				selectors.map((selector) => {
					const found = document.querySelector(selector);

					return found ? getComputedStyle(found).forcedColorAdjust : 'missing';
				}),
			focusable,
		);

		expect
			.soft(parts)
			.toEqual(drawnParts.map((selector) => ({ adjust: 'none', isPainted: true, selector })));
		expect.soft(adjusts).toEqual(focusable.map(() => 'auto'));
	});

	await test.step('a slider’s indicator keeps to the ink whatever colour it is given', async () => {
		const colour = await page
			.locator('#edge-strip .sonic-slider-cap')
			.evaluate((cap) => getComputedStyle(cap, '::after').backgroundColor);

		expect.soft(colour).toBe(await systemColour(page, 'ButtonText'));
	});

	await test.step('the number box inks its digits and arrows, grey when disabled', async () => {
		const [buttonText, canvasText, grayText] = [
			await systemColour(page, 'ButtonText'),
			await systemColour(page, 'CanvasText'),
			await systemColour(page, 'GrayText'),
		];
		const read = (): Promise<string> =>
			page
				.locator('#tempo .sonic-number-value')
				.evaluate((digits) => getComputedStyle(digits).color);
		const readArrow = (): Promise<string> =>
			page
				.locator('#tempo .sonic-number-increment')
				.evaluate((arrow) => getComputedStyle(arrow, '::before').backgroundColor);

		expect.soft(await read()).toBe(canvasText);
		expect.soft(await readArrow()).toBe(buttonText);

		await page.locator('#tempo').evaluate((host) => {
			host.setAttribute('disabled', '');
		});
		expect.soft(await read()).toBe(grayText);
		expect.soft(await readArrow()).toBe(grayText);
	});

	await test.step('a live modulation paints its tick in CanvasText', async () => {
		const canvasText = await systemColour(page, 'CanvasText');

		for (const id of ['modulated', 'modulated-slider']) {
			await page.locator(`#${id}`).evaluate((element) => {
				Object.assign(element, { modulationValue: 95 });
			});
		}

		const tick = (selector: string): Promise<{ adjust: string; paint: string }> =>
			page.locator(selector).evaluate((part) => {
				const style = getComputedStyle(part, '::after');

				return {
					adjust: style.forcedColorAdjust,
					paint: `${style.backgroundImage} ${style.backgroundColor}`,
				};
			});
		const [dial, slider] = [
			await tick('#modulated .sonic-dial-modulation'),
			await tick('#modulated-slider .sonic-slider-modulation'),
		];

		expect.soft(dial.adjust).toBe('none');
		expect.soft(dial.paint).toContain(canvasText);
		expect.soft(slider.adjust).toBe('none');
		expect.soft(slider.paint).toContain(canvasText);
	});
});

function readLens(page: Page, selector: string): Promise<{ fill: string; rim: string }> {
	return page.locator(selector).evaluate((led) => {
		const style = getComputedStyle(led, '::after');

		return { fill: style.backgroundColor, rim: style.boxShadow };
	});
}

function readCrosshair(page: Page, id: string): Promise<{ lit: string; unlit: string }> {
	return page.locator(`#${id} .sonic-xy-field`).evaluate((lines) => {
		const style = getComputedStyle(lines, '::before');

		return { lit: style.backgroundImage, unlit: style.backgroundColor };
	});
}

function readPoint(page: Page, selector: string): Promise<{ fill: string; ring: string }> {
	return page.locator(selector).evaluate((element) => {
		const style = getComputedStyle(element);

		return { fill: style.backgroundColor, ring: style.borderTopColor };
	});
}

test('each part at rest paints in its system colours', async ({ page }) => {
	const [buttonText, canvasText, grayText, highlight, mark] = [
		await systemColour(page, 'ButtonText'),
		await systemColour(page, 'CanvasText'),
		await systemColour(page, 'GrayText'),
		await systemColour(page, 'Highlight'),
		await systemColour(page, 'Mark'),
	];

	await test.step('a scale prints in CanvasText and rules its ticks in ButtonText', async () => {
		const printed = await page.locator('#scaled .sonic-slider-scale').evaluate((scale) => ({
			label: getComputedStyle(scale.querySelector('.sonic-scale-label') ?? scale).color,
			tick: getComputedStyle(scale.querySelector('.sonic-scale-tick') ?? scale).backgroundColor,
		}));

		expect.soft(printed).toEqual({ label: canvasText, tick: buttonText });
	});

	await test.step('an endless dial lights its dot in Highlight', async () => {
		const ring = await paintOf(page, '#phase .sonic-dial-ring');

		expect.soft(ring.image).toContain('conic-gradient');
		expect.soft(ring.image).toContain(highlight);
	});

	await test.step('an LED lens is grey at rest, Highlight lit and Mark when ok, ringed in CanvasText', async () => {
		const [unlit, lit, ok] = [
			await readLens(page, '#led'),
			await readLens(page, '#led-lit'),
			await readLens(page, '#led-ok'),
		];
		const [danger, idle] = [await readLens(page, '#led-danger'), await readLens(page, '#led-idle')];

		expect.soft(unlit.fill).toBe(grayText);
		expect.soft(lit.fill).toBe(highlight);
		expect.soft(ok.fill).toBe(mark);
		expect.soft(danger.fill).toBe(mark);
		expect.soft(unlit.rim).toContain(canvasText);
		expect.soft(lit.rim).toContain(canvasText);

		expect.soft(idle.fill).toBe(grayText);
		expect.soft(idle.rim).toContain(highlight);
		expect.soft(idle.rim).not.toBe(unlit.rim);
	});

	await test.step('a ring paints its arc in system colours and leaves the button inside it forced', async () => {
		const arc = await page.locator('#ring-button').evaluate((ring) => {
			const style = getComputedStyle(ring, '::before');

			return { adjust: style.forcedColorAdjust, image: style.backgroundImage };
		});
		const button = await page
			.locator('#ring-button .sonic-button')
			.evaluate((element) => getComputedStyle(element).forcedColorAdjust);

		expect.soft(arc.adjust).toBe('none');
		expect.soft(arc.image).toContain(grayText);
		expect.soft(arc.image).toContain(highlight);
		expect.soft(button).toBe('auto');
	});

	await test.step('a busy spinner runs its light in Highlight', async () => {
		const head = await page
			.locator('#loading-spinner .sonic-button-spinner-glow:last-child')
			.evaluate((head) => getComputedStyle(head, '::before').backgroundImage);

		expect
			.soft(head)
			.toContain(await systemColour(page, 'color-mix(in oklab, Highlight 80%, transparent)'));
	});

	await test.step('a switch draws its bat in CanvasText and a panel keeps its edge', async () => {
		const ball = await page
			.locator('#talk .sonic-switch-bat')
			.evaluate((element) => getComputedStyle(element, '::after').backgroundColor);
		const panel = await page
			.locator('#panel')
			.evaluate((element) => getComputedStyle(element).borderTopColor);

		expect.soft(ball).toBe(canvasText);
		expect.soft(panel).toBe(canvasText);
	});

	await test.step('an XY pad draws its crosshair lit in Highlight over GrayText, grey throughout when disabled', async () => {
		const [pad, locked] = [
			await readCrosshair(page, 'xy'),
			await readCrosshair(page, 'xy-disabled'),
		];

		expect.soft(pad.unlit).toBe(grayText);
		expect.soft(pad.lit).toContain(highlight);
		expect.soft(highlight).not.toBe(grayText);
		expect.soft(locked.lit).toContain(grayText);
		expect.soft(locked.lit).not.toContain(highlight);
	});

	// The graph opts out, so the answer is the same whether or not an engine forces an SVG stroke by itself
	await test.step('an envelope strokes its line in Highlight and drops its fill', async () => {
		const graph = await page.locator('#envelope .sonic-envelope-graph').evaluate((svg) => {
			const line = getComputedStyle(svg.querySelector('.sonic-envelope-line') ?? svg);
			const fill = getComputedStyle(svg.querySelector('.sonic-envelope-fill') ?? svg);

			return {
				adjust: getComputedStyle(svg).forcedColorAdjust,
				fill: fill.fill,
				stroke: line.stroke,
			};
		});

		expect.soft(graph).toEqual({ adjust: 'none', fill: 'none', stroke: highlight });
	});

	await test.step('a curve handle fills in CanvasText, and the puck is a CanvasText disc', async () => {
		expect
			.soft(
				await page
					.locator('#xy .sonic-xy-puck')
					.evaluate((element) => getComputedStyle(element, '::before').backgroundColor),
			)
			.toBe(canvasText);
		expect
			.soft(
				await readPoint(page, '#envelope-curves .sonic-envelope-curve[data-sonic-stage="decay"]'),
			)
			.toEqual({ fill: canvasText, ring: canvasText });
	});
});

test('a held or disabled point keeps a Canvas core under its ring, as does a held puck', async ({
	page,
}) => {
	await stillTransitions(page);

	const [canvas, grayText, highlight] = [
		await systemColour(page, 'Canvas'),
		await systemColour(page, 'GrayText'),
		await systemColour(page, 'Highlight'),
	];
	const points = [
		'#envelope .sonic-envelope-handle[data-sonic-stage="decay"]',
		'#envelope-curves .sonic-envelope-curve[data-sonic-stage="decay"]',
	];

	for (const selector of points) {
		await page.locator(selector).hover();
		await page.mouse.down();

		const held = await readPoint(page, selector);

		await page.mouse.up();
		expect.soft(held, selector).toEqual({ fill: canvas, ring: highlight });
	}

	const puck = page.locator('#xy .sonic-xy-puck');

	await puck.hover();
	await page.mouse.down();

	const heldPuck = await puck.evaluate(
		(element) => getComputedStyle(element, '::before').backgroundColor,
	);

	await page.mouse.up();
	expect.soft(heldPuck).toBe(canvas);

	for (const id of ['env-decay', 'env-sustain', 'env-decay-curve']) {
		await page.locator(`#${id}`).evaluate((dial) => {
			dial.setAttribute('disabled', '');
		});
	}

	for (const selector of points) {
		await expect(page.locator(selector)).toHaveAttribute('data-sonic-disabled', '');
		expect
			.soft(await readPoint(page, selector), selector)
			.toEqual({ fill: canvas, ring: grayText });
	}
});

test('a wavestrip plays in opaque Highlight, a waveform, its RMS body too, and a spectrum paint in opaque CanvasText, and both waves draw minor ticks in GrayText and major ticks in CanvasText', async ({
	page,
}) => {
	const [highlight, canvasText, grayText] = [
		await systemColour(page, 'rgb(from Highlight r g b / 1)'),
		await systemColour(page, 'rgb(from CanvasText r g b / 1)'),
		await systemColour(page, 'rgb(from GrayText r g b / 1)'),
	];
	const wavestrip = page.locator('#wavestrip canvas');
	const waveform = page.locator('#waveform canvas');
	const spectrum = page.locator('#spectrum canvas');

	await wavestrip.scrollIntoViewIfNeeded();
	await page.locator('#wavestrip').evaluate((host: HTMLElementTagNameMap['sonic-wavestrip']) => {
		host.style.setProperty('--sonic-wavestrip-tint-palette', 'rgb(255 0 0)');
		host.style.setProperty('--sonic-wavestrip-played-tint-amount', '1');
		host.peaksRange = [0.01, 1];
		host.style.setProperty('--sonic-wavestrip-tint-dynamics', 'energy');
	});

	const played = await paintedColour(wavestrip, highlight);

	await expect(async () => {
		expectPixel(await pixelAt(wavestrip, 0), played);
	}).toPass();

	const [stripMinor, stripMajor] = [
		await paintedColour(wavestrip, grayText),
		await paintedColour(wavestrip, canvasText),
	];
	const stripColumns = await Promise.all(
		[270, 240].map((seconds) => tickColumn(wavestrip, { duration: 300, seconds })),
	);

	await page.locator('#wavestrip').evaluate((host: HTMLElementTagNameMap['sonic-wavestrip']) => {
		host.peaks = [0.2];
		host.style.setProperty('--sonic-wavestrip-ticks', 'bottom');
	});
	await expect(async () => {
		const [minor, major] = await canvasPixels(wavestrip, stripColumns, 0.99);

		expectPixel(minor, stripMinor);
		expectPixel(major, stripMajor);
	}).toPass();

	await waveform.scrollIntoViewIfNeeded();
	await page.locator('#waveform').evaluate((host: HTMLElementTagNameMap['sonic-waveform']) => {
		host.style.setProperty('--sonic-waveform-tint-palette', 'rgb(255 0 0)');
		host.style.setProperty('--sonic-waveform-tint-dynamics', 'onsets');
		host.style.setProperty('--sonic-waveform-edge-shade', '0.8');
		host.source = {
			bands: { bandCount: 1, framesPerSecond: 10, levels: new Uint8Array(3000).fill(255) },
			peaks: {
				pairsPerSecond: 10,
				rms: new Int8Array(3000).fill(64),
				samples: Int8Array.from({ length: 6000 }, (_sample, index) => (index % 2 ? 127 : -128)),
			},
			pending: () => [],
			request: () => [],
		};
	});

	const wave = await paintedColour(waveform, canvasText);
	const middle = await middleOf(waveform);

	await expect(async () => {
		const [body, peaks] = await Promise.all(
			[0.5, 0.15].map(async (row) => {
				const [pixel] = await canvasPixels(waveform, [middle], row);

				return pixel;
			}),
		);

		expectPixel(body, wave);
		expectPixel(peaks, wave);
	}).toPass();

	const value = 150 + 1 / 140;
	const waveColumns = [
		await tickColumn(waveform, { playhead: value, seconds: 149 }),
		await tickColumn(waveform, { playhead: value, seconds: 150 }),
	];
	const waveMinor = await paintedColour(waveform, grayText);

	await page.locator('#waveform').evaluate((host: HTMLElementTagNameMap['sonic-waveform'], at) => {
		host.value = at;
		host.style.setProperty('--sonic-waveform-ticks', 'bottom');
	}, value);
	await expect(async () => {
		const [minor, major] = await canvasPixels(waveform, waveColumns, 0.99);

		expectPixel(minor, waveMinor);
		expectPixel(major, wave);
	}).toPass();

	await spectrum.scrollIntoViewIfNeeded();

	const bars = await paintedColour(spectrum, canvasText);

	await expect(async () => {
		const [pixel] = await canvasPixels(spectrum, [0], 0.9);

		expectPixel(pixel, bars);
	}).toPass();
});

test('a next wave paints in opaque GrayText, untinted and unfaded, whatever its tokens ask', async ({
	page,
}) => {
	const grayText = await systemColour(page, 'rgb(from GrayText r g b / 1)');
	const waveform = page.locator('#waveform');
	const canvas = waveform.locator('canvas');

	await canvas.scrollIntoViewIfNeeded();
	await waveform.evaluate((host: HTMLElementTagNameMap['sonic-waveform']) => {
		const levels = new Uint8Array(600 * 2).fill(250);

		host.style.setProperty('--sonic-waveform-tint-hue', 'spectral');
		host.style.setProperty('--sonic-waveform-adjacent-tint-palette', 'rgb(255 0 0), rgb(0 0 255)');
		host.style.setProperty('--sonic-waveform-adjacent-opacity', '0.5');
		host.nextWave = {
			durationSeconds: 60,
			source: {
				bands: {
					bandCount: 2,
					framesPerSecond: 10,
					levels,
					medians: [120, 120],
					minDecibels: -48,
				},
				peaks: {
					pairsPerSecond: 10,
					samples: Int8Array.from({ length: 1200 }, (_sample, index) => (index % 2 ? 127 : -128)),
				},
				pending: () => [],
				request: () => [],
			},
		};
		host.value = 299;
	});

	const painted = await paintedColour(canvas, grayText);
	const column = await canvas.evaluate((element) =>
		element instanceof HTMLCanvasElement
			? Math.round(element.width / 2 + 1.5 * 70 * (element.width / element.clientWidth))
			: 0,
	);

	await expect(async () => {
		const [pixel] = await canvasPixels(canvas, [column]);

		expectPixel(pixel, painted);
	}).toPass();
});

test('each focusable element focused by a key paints its outline outside its box', async ({
	page,
}) => {
	for (const [name, selector] of [
		['a dial', '#level .sonic-dial'],
		['a slider', '#send .sonic-slider'],
		['a number box', '#tempo .sonic-number'],
		['a button', '#mute .sonic-button'],
		['a segmented option', '#mode .sonic-segmented-option[tabindex="0"]'],
		['a switch position', '#talk .sonic-switch-position[tabindex="0"]'],
		['a bare switch', '#sync .sonic-switch-position'],
		['a toggle position', '#route .sonic-toggle-position[tabindex="0"]'],
		['a toggle with no positions', '#link .sonic-toggle-position'],
		['a wavestrip', '#wavestrip .sonic-wavestrip-canvas'],
		['a region', '#wavestrip-region .sonic-region'],
		['a waveform', '#waveform .sonic-waveform'],
		['an XY part', '#xy [data-sonic-axis="x"]'],
	] as const) {
		const control = page.locator(selector);

		await control.scrollIntoViewIfNeeded();
		await control.press('Shift');

		const outline = await control.evaluate((element) => {
			const style = getComputedStyle(element);

			return { colour: style.outlineColor, offset: style.outlineOffset, style: style.outlineStyle };
		});

		expect.soft(outline.colour, name).not.toMatch(clear);
		expect.soft(outline, name).toMatchObject({ offset: '2px', style: 'solid' });
	}

	// The XY part is still focused, and its outline is the pad's only focus ring
	const puckRing = await page
		.locator('#xy .sonic-xy-puck')
		.evaluate((puck) => getComputedStyle(puck, '::before').outlineStyle);

	expect.soft(puckRing).toBe('none');
});

function forcedKeyPaint(
	target: Locator,
): Promise<{ dot: string; outline: string; outlineColour: string; top: string }> {
	return target.evaluate((element) => {
		const cap = element.querySelector('.sonic-keyboard-cap');
		const style = getComputedStyle(element);
		const top = cap ? getComputedStyle(cap, '::before') : undefined;

		return {
			dot: top?.backgroundImage.split(/,(?![^(]*\))/, 3)[1]?.trim() ?? '',
			outline: style.outlineStyle,
			outlineColour: style.outlineColor,
			top: top?.backgroundColor ?? '',
		};
	});
}

test('a disabled button takes GrayText, the keyboard outlines only its focused key, and a disabled keyboard keeps full opacity', async ({
	page,
}) => {
	await test.step('a disabled button takes the system colour over the disabled ink', async () => {
		await page.locator('#next').evaluate((element) => {
			element.style.setProperty('--sonic-ink-disabled', 'rgb(1, 2, 3)');
			element.setAttribute('disabled', '');
		});

		await expect(page.locator('#next .sonic-button')).toHaveCSS(
			'color',
			await systemColour(page, 'GrayText'),
		);
	});

	await test.step('forced colours outline only the focused key, and a pressed highlighted key keeps its dot', async () => {
		const key = page.locator('#keyboard [data-sonic-note="52"]');

		await key.focus();
		await page.keyboard.press('ArrowRight');
		await page.keyboard.press('ArrowLeft');
		await page.keyboard.down(' ');

		const pressed = await forcedKeyPaint(key);
		const resting = await forcedKeyPaint(page.locator('#keyboard [data-sonic-note="55"]'));

		await page.keyboard.up(' ');

		expect(pressed.outline).toBe('solid');
		expect(pressed.outlineColour).not.toMatch(clear);
		expect(pressed.top).toBe(await systemColour(page, 'Highlight'));
		expect(pressed.dot).toContain(await systemColour(page, 'HighlightText'));
		expect(resting.outline).toBe('none');
	});

	await test.step('a disabled keyboard dims, and keeps full opacity in forced colours', async () => {
		const keyboard = page.locator('#keyboard');
		const group = keyboard.locator('.sonic-keyboard');

		await page.emulateMedia({ forcedColors: 'none' });
		await keyboard.evaluate((element) => {
			element.toggleAttribute('disabled', true);
		});
		await expect(group).not.toHaveCSS('opacity', '1');

		await page.emulateMedia({ forcedColors: 'active' });
		await expect(group).toHaveCSS('opacity', '1');
	});
});
