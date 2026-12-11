import type { Locator, Page } from '@playwright/test';

import { expect, test } from '@playwright/test';

import { centerOf, mouseOnly } from './pointer.ts';

test.beforeEach(async ({ page }) => {
	await page.goto('/fixtures/');
});

async function setTokens(page: Page, tokens: Record<string, string>): Promise<void> {
	await page.evaluate((entries) => {
		for (const [name, value] of entries) document.body.style.setProperty(name, value);
	}, Object.entries(tokens));
}

async function holdOn(page: Page, target: Locator): Promise<void> {
	const at = await centerOf(target);

	await page.mouse.move(at.x, at.y);
	await page.mouse.down();
}

test('a latched button and a chosen option rest at the latched scale and dip to the press scale while held', async ({
	isMobile,
	page,
}) => {
	test.skip(isMobile, mouseOnly);

	await test.step('a latched button rests at the latched scale and dips to the press scale while held', async () => {
		const button = page.locator('#mute .sonic-button');
		const cap = page.locator('#mute .sonic-button-cap');

		await setTokens(page, { '--sonic-button-press-scale': '0.9' });
		await button.click();
		await expect(button).toHaveAttribute('aria-pressed', 'true');
		await expect(cap).toHaveCSS('scale', '0.9');

		await setTokens(page, { '--sonic-button-latched-scale': '1' });
		await expect(cap).toHaveCSS('scale', '1');

		await holdOn(page, button);
		await expect(cap).toHaveCSS('scale', '0.9');
		await page.mouse.up();
	});

	await test.step('a chosen option rests at the latched scale and dips to the press scale while held', async () => {
		const chosen = page.locator('#mode .sonic-segmented-option[aria-checked="true"]');
		const cap = chosen.locator('.sonic-segmented-cap');

		await setTokens(page, { '--sonic-segmented-press-scale': '0.9' });
		await expect(cap).toHaveCSS('scale', '0.9');

		await setTokens(page, { '--sonic-segmented-latched-scale': '1' });
		await expect(cap).toHaveCSS('scale', '1');

		await holdOn(page, chosen);
		await expect(cap).toHaveCSS('scale', '0.9');
		await page.mouse.up();
	});
});

test('keyboard focus draws a transparent outline until a focus width is set, then one in the focus colour, and no glow at strength 0', async ({
	isMobile,
	page,
}) => {
	test.skip(isMobile, mouseOnly);

	const option = page.locator('#mode .sonic-segmented-option[tabindex="0"]');

	await setTokens(page, { '--sonic-focus': 'rgb(1, 2, 3)' });
	await option.focus();
	await expect(option.locator(':scope > .sonic-segmented-cap')).toHaveCSS(
		'outline-color',
		'rgba(0, 0, 0, 0)',
	);

	await setTokens(page, {
		'--sonic-focus-glow': '0',
		'--sonic-focus-offset': '4px',
		'--sonic-focus-width': '3px',
	});

	for (const [selector, ringed] of [
		['#next .sonic-button', '.sonic-button-cap'],
		['#mode .sonic-segmented-option[tabindex="0"]', '.sonic-segmented-cap'],
		['#level .sonic-dial', '.sonic-dial-cap'],
		['#send .sonic-slider', undefined],
		['#route .sonic-toggle-position[tabindex="0"]', undefined],
		['#talk .sonic-switch-position[tabindex="0"]', undefined],
	] as const) {
		const target = page.locator(selector);
		const ring = ringed === undefined ? target : target.locator(`:scope > ${ringed}`);

		await target.focus();
		await expect(target).toBeFocused();
		await expect(ring, selector).toHaveCSS('outline-color', 'rgb(1, 2, 3)');
		await expect(ring, selector).toHaveCSS('outline-width', '3px');
		await expect(ring, selector).toHaveCSS('outline-offset', '4px');
		if (ringed !== undefined) {
			await expect(target, selector).not.toHaveCSS('outline-color', 'rgb(1, 2, 3)');
		}
	}

	const cap = page.locator('#next .sonic-button-cap');
	const glow = (): Promise<string> =>
		cap.evaluate((element) => {
			const shadow = getComputedStyle(element).boxShadow;

			return shadow.slice(shadow.search(/[a-z]+\([^(]*$/));
		});

	await page.locator('#next .sonic-button').focus();
	await expect.poll(glow).not.toMatch(/ 0px 0px 0px 0px$/);
	expect(await glow()).toMatch(/[/,] 0\)/);

	await setTokens(page, { '--sonic-focus-glow': '1' });
	await expect.poll(glow).not.toMatch(/[/,] 0\)/);
});

test('the focus radius rounds the focus of a box with no corner, a toggle position takes its well’s, and a drawn corner is left alone', async ({
	page,
}) => {
	const button = page.locator('#next .sonic-button');
	const corner = await button.evaluate((element) => getComputedStyle(element).borderTopLeftRadius);

	await setTokens(page, { '--sonic-focus-radius': '5px' });
	await expect(button).toHaveCSS('border-top-left-radius', corner);

	for (const selector of [
		'.sonic-number',
		'.sonic-slider',
		'.sonic-switch-position',
		'.sonic-waveform',
		'.sonic-wavestrip-canvas',
	]) {
		await expect(page.locator(selector).first(), selector).toHaveCSS(
			'border-top-left-radius',
			'5px',
		);
	}

	const position = page.locator('#route .sonic-toggle-position[tabindex="0"]');
	const well = await page
		.locator('#route .sonic-toggle-well')
		.evaluate((element) => getComputedStyle(element).borderTopLeftRadius);

	await position.focus();
	expect(well).not.toBe('0px');
	await expect(position).toHaveCSS('border-top-left-radius', well);
});

test('a lit cap takes the lit colours, a disabled one the disabled colour over them, and the fill fades between states', async ({
	isMobile,
	page,
}) => {
	test.skip(isMobile, mouseOnly);

	const capOf = (selector: string): Promise<string> =>
		page
			.locator(selector)
			.evaluate((element) => getComputedStyle(element).getPropertyValue('--_sonic-cap').trim());
	const button = '#mute .sonic-button';
	const chosen = '#mode .sonic-segmented-option[aria-checked="true"]';

	await setTokens(page, {
		'--sonic-cap': 'rgb(1, 1, 1)',
		'--sonic-cap-disabled': 'rgb(5, 5, 5)',
		'--sonic-cap-hover': 'rgb(2, 2, 2)',
		'--sonic-cap-lit': 'rgb(3, 3, 3)',
		'--sonic-cap-lit-hover': 'rgb(4, 4, 4)',
		'--sonic-fade-duration': '0s',
	});

	await page.locator(button).click();
	await expect.poll(() => capOf(button)).toBe('rgb(4, 4, 4)');
	await page.locator(chosen).hover();
	await expect.poll(() => capOf(chosen)).toBe('rgb(4, 4, 4)');
	await expect.poll(() => capOf(button)).toBe('rgb(3, 3, 3)');

	await page.evaluate(() => {
		for (const id of ['mute', 'mode'])
			document.querySelector(`#${id}`)?.setAttribute('disabled', '');
	});
	await page.locator(button).hover({ force: true });
	await expect.poll(() => capOf(button)).toBe('rgb(5, 5, 5)');
	await expect.poll(() => capOf(chosen)).toBe('rgb(5, 5, 5)');

	await setTokens(page, {
		'--sonic-cap-disabled': 'rgb(255, 255, 255)',
		'--sonic-fade-duration': '10s',
	});
	await expect.poll(() => capOf(button)).toMatch(/^rgb\((?!5, 5, 5\))(?!255, 255, 255\))/);
});

async function disable(page: Page): Promise<void> {
	await setTokens(page, { '--sonic-disabled-opacity': '0.4' });
	for (const id of ['#next', '#send', '#route', '#talk', '#mode']) {
		await page.locator(id).evaluate((element) => {
			element.setAttribute('disabled', '');
		});
	}
}

test('a press focuses a slider without the focus outline, and a disabled control fades to the disabled opacity', async ({
	isMobile,
	page,
}) => {
	test.skip(isMobile, mouseOnly);

	await test.step('a press focuses a slider without the focus outline', async () => {
		const slider = page.locator('#send .sonic-slider');

		await setTokens(page, { '--sonic-focus': 'rgb(1, 2, 3)', '--sonic-focus-width': '3px' });
		await holdOn(page, slider);
		await expect(slider).toBeFocused();
		await expect(slider).not.toHaveCSS('outline-color', 'rgb(1, 2, 3)');
		await page.mouse.up();
	});

	await test.step('a disabled control fades to the disabled opacity', async () => {
		await disable(page);
		for (const selector of [
			'#next .sonic-button',
			'#send .sonic-slider',
			'#route .sonic-toggle',
			'#talk .sonic-switch',
			'#mode .sonic-segmented-option[aria-checked="true"]',
		]) {
			await expect(page.locator(selector)).toHaveCSS('opacity', '0.4');
		}
		await expect(page.locator('#mute .sonic-button')).toHaveCSS('opacity', '1');
	});
});

test.describe('forced colours', () => {
	test.use({ forcedColors: 'active' });

	test('a disabled control keeps full opacity', async ({ page }) => {
		await disable(page);
		await expect(page.locator('#next .sonic-button')).toHaveCSS('opacity', '1');
	});
});

const controls = [
	{ focused: '#phase .sonic-dial', lit: '#phase .sonic-dial', property: '--_sonic-focus-shadow' },
	{
		focused: '#xy .sonic-xy-axis[tabindex="0"]',
		lit: '#xy .sonic-xy-puck',
		property: '--_sonic-xy-puck-ring',
	},
];

test('a press focuses a dial or an XY pad without the focus glow, a shortcut leaves it off, and the next key lights it', async ({
	isMobile,
	page,
}) => {
	test.skip(isMobile, mouseOnly);

	for (const { focused, lit, property } of controls) {
		await test.step(`a press focuses without the focus glow, a shortcut leaves it off, and the next key lights it: ${focused}`, async () => {
			const readGlow = () =>
				page
					.locator(lit)
					.evaluate(
						(element, name) => getComputedStyle(element).getPropertyValue(name).trim(),
						property,
					);
			const rest = await readGlow();

			await page.locator(lit).scrollIntoViewIfNeeded();

			const at = await centerOf(page.locator(lit));

			await page.mouse.move(at.x, at.y);
			await page.mouse.down();
			await expect(page.locator(focused)).toBeFocused();
			expect(await readGlow()).toBe(rest);

			await page.mouse.move(at.x + 6, at.y - 6, { steps: 2 });
			await page.mouse.up();
			expect(await readGlow()).toBe(rest);

			await page.keyboard.press('ControlOrMeta+c');
			await page.keyboard.press('Alt+F6');
			expect(await readGlow()).toBe(rest);

			await page.keyboard.press('ArrowUp');
			expect(await readGlow()).not.toBe(rest);
		});
	}
});
