import type { Locator, Page } from '@playwright/test';

import { expect, test } from '@playwright/test';

async function mount(page: Page, markup: string): Promise<void> {
	await page.goto('/fixtures/solo/button/');
	await page.evaluate((html) => {
		document.body.innerHTML = html;
	}, markup);
}

const sortMenu =
	'<div style="padding: 80px"><sonic-button aria-label="Sort" hint="Sort" id="sort" popovertarget="menu"></sonic-button><div id="menu" popover>Sort by</div></div><p id="away">Away</p>';

function isOpen(menu: Locator): Promise<boolean> {
	return menu.evaluate((element) => element.matches(':popover-open'));
}

test('a button with `popovertarget` opens and closes its popover, and keeps `expanded` in step', async ({
	page,
}) => {
	await mount(page, sortMenu);

	const [host, button, menu] = [
		page.locator('#sort'),
		page.locator('#sort > .sonic-button'),
		page.locator('#menu'),
	];

	await expect(host).toHaveAttribute('expanded', 'false');
	await button.click();
	expect(await isOpen(menu)).toBe(true);
	await expect(host).toHaveAttribute('expanded', 'true');
	await expect(button).toHaveAttribute('aria-expanded', 'true');

	await button.click();
	expect(await isOpen(menu)).toBe(false);
	await expect(button).toHaveAttribute('aria-expanded', 'false');
});

test('light dismiss closes the popover and puts `expanded` back', async ({ page }) => {
	await mount(page, sortMenu);

	const menu = page.locator('#menu');

	await page.locator('#sort > .sonic-button').click();
	expect(await isOpen(menu)).toBe(true);

	await page.locator('#away').click();
	expect(await isOpen(menu)).toBe(false);
	await expect(page.locator('#sort')).toHaveAttribute('expanded', 'false');

	await page.locator('#sort > .sonic-button').click();
	await page.keyboard.press('Escape');
	expect(await isOpen(menu)).toBe(false);
	await expect(page.locator('#sort')).toHaveAttribute('expanded', 'false');
});

test('`popoverTargetElement` opens a popover added to the page after it was set', async ({
	page,
}) => {
	await mount(
		page,
		'<div style="padding: 80px"><sonic-button aria-label="Sort" id="sort"></sonic-button></div>',
	);
	await page.evaluate(() => {
		const menu = document.createElement('div');
		const sort = document.querySelector('sonic-button');
		if (!sort) throw new Error('No button');

		menu.id = 'menu';
		menu.popover = 'auto';
		menu.textContent = 'Sort by';
		sort.popoverTargetElement = menu;
		document.body.append(menu);
	});

	await page.locator('#sort > .sonic-button').click();
	expect(await isOpen(page.locator('#menu'))).toBe(true);
	await expect(page.locator('#sort')).toHaveAttribute('expanded', 'true');
});
