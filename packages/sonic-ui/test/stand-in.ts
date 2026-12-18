import { expect } from 'vitest';

// happy-dom computes no rule inside a layer, so the real sheets never pass the controls' style check

const hosts = [
	'button',
	'dial',
	'envelope',
	'keyboard',
	'meter',
	'number',
	'segmented',
	'slider',
	'spectrum',
	'switch',
	'ticker',
	'toggle',
	'waveform',
	'wavestrip',
	'xy',
];

// Zero specificity, so a test's own rules win
const standIn = `
	:where([data-sonic-element]) { display: contents; }
	:where(${hosts.map((host) => `.sonic-${host}`).join(', ')}) { --_sonic-unit: 1px; --_sonic-unlit: #000; }
	:where(.sonic-led) { --_sonic-led-lens-ratio: 1; }
	:where(.sonic-ticker) { --_sonic-ticker-fade: 12px; }
`;

// `check-styles.test.ts` tests the warnings this sheet would silence
const isStyleCheckTest = expect.getState().testPath?.endsWith('check-styles.test.ts') === true;

if (!isStyleCheckTest) {
	const sheet = new CSSStyleSheet();

	sheet.replaceSync(standIn);
	document.adoptedStyleSheets = [sheet];
}
