import { expect, test } from 'vitest';

import { formatPercent, parsePercent } from '#lib/percent.ts';

import { mappingOf } from './helpers.ts';

test.each(['50', '50%', ' 50 % '])('%j reads as 0.5', (text) => {
	expect(parsePercent(text)).toBe(0.5);
});

test.each(['', '  ', '%', 'loud', '5 0'])('%j reads as NaN', (text) => {
	expect(parsePercent(text)).toBeNaN();
});

test('every position of a 0.01 step survives a format and parse unchanged', () => {
	const { snap } = mappingOf({ max: 1, step: 0.01 });

	for (let position = 0; position <= 100; position += 1) {
		const stepped = snap(position / 100);

		expect(parsePercent(formatPercent(stepped))).toBe(stepped);
	}
});
