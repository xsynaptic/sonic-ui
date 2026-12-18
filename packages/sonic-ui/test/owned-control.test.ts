import { readdirSync } from 'node:fs';
import path from 'node:path';
import { assert, expect, test } from 'vitest';

import '#define.ts';

import { mountControl, nextTask } from './helpers.ts';

const definitions = readdirSync(path.join(import.meta.dirname, '../src/define'));

function drawnPart(host: HTMLElement): Element | null {
	return host.querySelector(`:scope > .sonic-${host.dataset.sonicElement ?? ''}`);
}

const drawnTags = definitions
	.map((file) => `sonic-${path.basename(file, '.ts')}`)
	.filter(
		(tag) =>
			customElements.get(tag) !== undefined &&
			Reflect.get(document.createElement(tag), 'control') instanceof HTMLElement,
	);

function styleOf(selector: string, name: string): string | undefined {
	return document.querySelector<HTMLElement>(selector)?.style.getPropertyValue(name);
}

function optionsOf(root: Element): Array<[string, boolean]> {
	return [...root.querySelectorAll('.sonic-segmented-cap')].map((cap) => [
		cap.textContent.trim(),
		cap.closest('button')?.getAttribute('aria-checked') === 'true',
	]);
}

test('a meter whose control is removed puts it back and draws on it', async () => {
	const { control, host } = mountControl('sonic-meter', 'min="20" max="120"');

	control.remove();
	await nextTask();
	host.value = 45;

	expect(host.querySelector('.sonic-meter')).toBe(control);
	expect(styleOf('sonic-meter > .sonic-meter', '--_sonic-meter-bar')).toBe('0.25');
});

test.each([
	['sonic-xy', 'xy'],
	['sonic-segmented', 'segmented'],
] as const)(
	'a morph that strips the attributes of %s puts back its element attribute',
	async (tag, kind) => {
		const { host } = mountControl(tag, '');

		delete host.dataset.sonicElement;
		await nextTask();

		expect(host.dataset.sonicElement).toBe(kind);
	},
);

test('a morph that replaces the options of a segmented control leaves one group, redrawn', async () => {
	const { control, host } = mountControl(
		'sonic-segmented',
		'value="bp"',
		'<span data-sonic-value="lp">LP</span><span data-sonic-value="bp">BP</span>',
	);

	await nextTask();
	host.innerHTML =
		'<span data-sonic-value="bp">Band</span><span data-sonic-value="hp">High</span><div class="sonic-segmented"></div>';
	await nextTask();

	expect([...host.querySelectorAll('.sonic-segmented')]).toEqual([control]);
	expect(optionsOf(control)).toEqual([
		['Band', true],
		['High', false],
	]);
});

test('a number box parsed from its own outerHTML holds one control showing its value', async () => {
	const { host } = mountControl('sonic-number', 'min="10" max="90" step="5" value="35"');

	document.body.innerHTML = host.outerHTML;
	await nextTask();

	const controls = document.querySelectorAll('.sonic-number');

	expect(controls).toHaveLength(1);
	expect(controls[0]?.getAttribute('aria-valuenow')).toBe('35');
	expect(controls[0]).not.toBe(host.querySelector('.sonic-number'));
});

test('a segmented control parsed from its own outerHTML holds one group and one copy of each option', async () => {
	const { host } = mountControl(
		'sonic-segmented',
		'value="hp"',
		'<span data-sonic-value="lp">LP</span><span data-sonic-value="hp">HP</span>',
	);

	await nextTask();
	document.body.innerHTML = host.outerHTML;
	await nextTask();

	expect(document.querySelectorAll('.sonic-segmented')).toHaveLength(1);
	expect(optionsOf(document.body)).toEqual([
		['LP', false],
		['HP', true],
	]);
});

test.each(drawnTags)(
	'%s puts back its control and its element attribute after a morph deletes both',
	async (tag) => {
		document.body.innerHTML = `<${tag}></${tag}>`;
		const host = document.querySelector<HTMLElement>(tag);
		const control = host && drawnPart(host);
		const kind = host?.dataset.sonicElement;
		assert(host && control, `The ${tag} drew no control`);

		delete host.dataset.sonicElement;
		host.replaceChildren();
		await nextTask();

		expect(host.dataset.sonicElement).toBe(kind);
		expect(drawnPart(host)).toBe(control);
	},
);
