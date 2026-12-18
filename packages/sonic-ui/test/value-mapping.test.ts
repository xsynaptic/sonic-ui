import { describe, expect, test } from 'vitest';

import { mappingOf } from './helpers.ts';

test.each([
	['ArrowRight', 52],
	['ArrowLeft', 48],
	['Home', 10],
	['End', 110],
	['Tab', undefined],
])('%s from 50, stepping by 2 from 10, targets %s', (key, expected) => {
	expect(mappingOf({ max: 110, min: 10, step: 2 }).keyTarget(key, 50)).toBe(expected);
});

test.each([
	['ArrowUp', 1.25],
	['ArrowDown', 0.75],
	['PageUp', 3.5],
	['PageDown', -1.5],
])('%s from 1, stepping by 0.25 from -5, targets %s', (key, expected) => {
	expect(mappingOf({ max: 5, min: -5, step: 0.25 }).keyTarget(key, 1)).toBe(expected);
});

test.each([
	['ArrowUp', 105],
	['ArrowDown', 95],
	['PageUp', 150],
	['PageDown', 50],
])('a key step of 5 over a continuous value takes %s from 100 to %d', (key, expected) => {
	expect(mappingOf({ max: 200, min: 3, step: 0 }).keyTarget(key, 100, 5)).toBe(expected);
});

test.each([
	[-0.3, 3, 0],
	[-1.2, 12, 0],
	[-2.4, 23, -0.1],
])('from min %s, %i arrow steps of 0.1 land exactly on %s', (min, presses, expected) => {
	const mapping = mappingOf({ max: 3, min, step: 0.1 });
	let value = min;

	for (let press = 0; press < presses; press += 1)
		value = mapping.keyTarget('ArrowUp', value) ?? NaN;

	expect(value).toBe(expected);
});

test('an unstepped range steps its keys by a hundredth of the range', () => {
	const mapping = mappingOf({ max: 1.2, min: 0.2, step: 0 });

	expect(mapping.keyTarget('ArrowUp', 0.5)).toBe(0.51);
	expect(mapping.keyTarget('PageDown', 0.51)).toBe(0.41);
});

test.each([
	['PageUp', 340, 10],
	['PageDown', 32.5, 10],
	['PageUp', 10, 85],
	['PageUp', 85, 160],
])(
	'%s from %d on an endless mapping with a detent at the seam targets %d',
	(key, from, expected) => {
		const endless = mappingOf({ detent: 10, isWrapping: true, max: 370, min: 10, step: 7.5 });

		expect(endless.keyTarget(key, from)).toBe(expected);
	},
);

test.each([
	['ArrowDown', 1, 3],
	['ArrowUp', 1, 7],
	['ArrowDown', 3, 1],
	['ArrowUp', 3, 9],
])(
	'%s with a key step of %d on a step of 2 moves by the nearest whole steps, never none, from 5 to %d',
	(key, keyStep, expected) => {
		expect(mappingOf({ max: 21, min: 1, step: 2 }).keyTarget(key, 5, keyStep)).toBe(expected);
	},
);

test.each([
	[{ isNotched: true, max: 7 }, 8],
	[{ isNotched: true, max: 1 }, 2],
	[{ isNotched: true, max: 3, min: -3 }, 7],
	[{ isNotched: true, max: 1, step: 0.25 }, 5],
	[{ isNotched: true, isWrapping: true, max: 370, min: 10, step: 7.5 }, 48],
	[{ isNotched: true, step: 0 }, undefined],
	[{ isNotched: true, max: 0 }, undefined],
	[{ max: 7 }, undefined],
])('%o has %s positions', (spec, expected) => {
	expect(mappingOf(spec).positionCount).toBe(expected);
});

describe('an endless mapping from 10 to 370 in steps of 7.5', () => {
	const endless = mappingOf({ isWrapping: true, max: 370, min: 10, step: 7.5 });

	test.each([
		['ArrowUp', 362.5, 10],
		['ArrowDown', 10, 362.5],
		['PageUp', 325, 40],
		['End', 100, 362.5],
		['Home', 100, 10],
	])('%s from %s targets %s', (key, from, expected) => {
		expect(endless.keyTarget(key, from)).toBe(expected);
	});

	test('max sits on min, and the taper is ignored', () => {
		const logged = mappingOf({ isWrapping: true, max: 370, min: 10, taper: 'log' });

		expect(logged.proportionOf(370)).toBe(0);
		expect(logged.proportionOf(190)).toBe(0.5);
	});
});

test('an endless mapping with a step far below its range still lands on the step', () => {
	expect(
		mappingOf({ isWrapping: true, max: 0.9, min: -0.1, step: 0.0000001 }).snap(-0.0000005),
	).toBe(-5e-7);
});

describe('a value list', () => {
	const positions = [0.25, 0.5, 1, 2, 4];
	const listed = mappingOf({ positions });

	test('a value snaps to the nearest entry, and the ends bound the range', () => {
		expect(listed.snap(2.9)).toBe(2);
		expect(listed.snap(3.1)).toBe(4);
		expect(listed.bounds).toEqual([0.25, 4]);
	});

	test.each([
		['ArrowUp', 1, 2],
		['ArrowDown', 1, 0.5],
		['PageUp', 1, 4],
		['PageDown', 2, 0.25],
		['Home', 2, 0.25],
		['End', 0.5, 4],
		['ArrowUp', 4, 4],
	])('%s from %f targets %f, one entry per step', (key, from, expected) => {
		expect(listed.keyTarget(key, from)).toBe(expected);
	});

	test('notched, each listed value is a position, and a value between two sits between their proportions', () => {
		const notched = mappingOf({ isNotched: true, positions });

		expect(notched.positionCount).toBe(5);
		expect(notched.proportionOf(1.5)).toBe(0.625);
		expect(notched.proportionOf(1)).toBe(0.5);
	});

	test('positions past max still map by position', () => {
		const high = mappingOf({ positions: [100, 200, 400] });

		expect([200, 400].map((value) => high.proportionOf(value))).toEqual([0.5, 1]);
	});

	test('an endless list above zero measures the gap past its last position by the turn', () => {
		const ring = mappingOf({ isWrapping: true, max: 370, min: 10, positions: [40, 130, 220, 310] });

		expect([355, 25].map((value) => ring.proportionOf(value))).toEqual([0.875, 0.9583333333333334]);
	});
});

test('an endless value that rounds onto max wraps to min', () => {
	expect(mappingOf({ isWrapping: true, max: 30, min: 20, step: 0 }).snap(-5.000444502915e-12)).toBe(
		20,
	);
});

describe('a taper', () => {
	test('a midpoint sits at half the travel, both ways', () => {
		const skewed = mappingOf({ max: 20_000, midpoint: 1000, min: 20 });

		expect(skewed.proportionOf(1000)).toBeCloseTo(0.5, 9);
		expect(skewed.snap(skewed.valueAt(0.5))).toBe(1000);
	});

	test.each([
		['an invalid midpoint', { midpoint: 200 }, 0.3],
		['a notched mapping', { isNotched: true, midpoint: 10 }, 0.3],
		['a log taper reaching zero', { taper: 'log' }, 0.3],
		['a log taper reaching zero, with a midpoint', { midpoint: 25, taper: 'log' }, Math.sqrt(0.3)],
	] as const)('%s falls back as it should', (_case, spec, expected) => {
		expect(mappingOf(spec).proportionOf(30)).toBeCloseTo(expected, 9);
	});

	test('log wins over a midpoint where the range allows it', () => {
		expect(
			mappingOf({ max: 10_000, midpoint: 5000, min: 1, taper: 'log' }).proportionOf(100),
		).toBeCloseTo(0.5, 9);
	});

	test('keys on a log taper move by the travel, snapped to the step', () => {
		const logged = mappingOf({ max: 10_000, min: 1, taper: 'log' });

		expect(logged.keyTarget('PageUp', 100)).toBe(251);
		expect(logged.keyTarget('ArrowUp', 100)).toBe(110);
	});

	test.each([
		[{ max: 20_000, min: 20, taper: 'log' }, 'ArrowUp', 1500],
		[{ max: 20_000, midpoint: 1000, min: 20 }, 'ArrowDown', 500],
	] as const)(
		'on %o, a key step of 500 is added to the value, so %s takes 1000 to %d',
		(spec, key, expected) => {
			expect(mappingOf(spec).keyTarget(key, 1000, 500)).toBe(expected);
		},
	);

	test('a midpoint at the center is linear, so each arrow moves one step', () => {
		expect(mappingOf({ max: 20_000, midpoint: 10_010, min: 20 }).keyTarget('ArrowUp', 1000)).toBe(
			1001,
		);
	});
});

test('the proportion clamps to the bounds', () => {
	const bounded = mappingOf({ max: 6, min: -60 });

	expect([-60, -27, -80, 6].map((value) => bounded.proportionOf(value))).toEqual([0, 0.5, 0, 1]);
});

test.each([
	[{ max: 1, min: 0.05, step: 0.1 }, 0.3, 0.35],
	[{ max: 0, min: 10 }, 5, 10],
])('on %o, %d snaps to %d', (spec, value, expected) => {
	expect(mappingOf(spec).snap(value)).toBe(expected);
});

test('two arrows on a step of 1e-7 land on 2e-7', () => {
	const mapping = mappingOf({ max: 1, step: 1e-7 });

	expect(mapping.keyTarget('ArrowRight', mapping.keyTarget('ArrowRight', 0) ?? NaN)).toBe(2e-7);
});

test.each([10, 0])('an endless mapping from 10 to %d holds min', (max) => {
	const collapsed = mappingOf({ isWrapping: true, max, min: 10 });

	expect(collapsed.snap(5)).toBe(10);
	expect(collapsed.keyTarget('End', 5)).toBe(10);
	expect(collapsed.keyTarget('ArrowUp', 10)).toBe(10);
});

test('End on a continuous endless mapping lands a hundredth of the turn short of min', () => {
	expect(mappingOf({ isWrapping: true, max: 370, min: 10, step: 0 }).keyTarget('End', 100)).toBe(
		366.4,
	);
});

test('an endless mapping wraps a value a float short of max to min', () => {
	expect(mappingOf({ isWrapping: true, max: 370, min: 10, step: 0 }).snap(370 - 1e-13)).toBe(10);
});

test.each([
	[{ max: 10, step: 3 }, 12, 9],
	[{ max: 15, min: 1, step: 2.5 }, 15, 13.5],
	[{ max: 10, step: 25 }, 240, 0],
	[{ max: 0.55, min: -0.3, step: 0.1 }, 0.55, 0.5],
])('on %o, the top is the last step, so %d snaps to %d', (spec, value, expected) => {
	const mapping = mappingOf(spec);

	expect(mapping.snap(value)).toBe(expected);
	expect(mapping.bounds[1]).toBe(expected);
	expect(mapping.keyTarget('End', mapping.bounds[0])).toBe(expected);
});

describe('an endless mapping whose step of 7 does not divide its 360', () => {
	const uneven = mappingOf({ isWrapping: true, max: 360, step: 7 });

	test.each([
		['PageUp', 322, 28],
		['End', 14, 357],
	])('%s from %d targets %d, through a short seam', (key, from, expected) => {
		expect(uneven.keyTarget(key, from)).toBe(expected);
	});
});

test('End on an endless mapping lands on the last step despite float residue in its range', () => {
	expect(mappingOf({ isWrapping: true, max: -6.1, min: -7, step: 0.1 }).keyTarget('End', -7)).toBe(
		-6.2,
	);
});

test.each([
	[{ max: 360, step: 7 }, 52],
	[{ max: 370, min: 10, step: 7.5 }, 48],
	[{ max: 3.3, step: 0.25 }, 14],
	[{ max: 0.7, min: -0.2, step: 0.1 }, 9],
	[{ max: 10, step: 3 }, 4],
])('on an endless %o, snap and the keys land on one grid of %d', (spec, count) => {
	const endless = mappingOf({ isWrapping: true, ...spec });
	const [min, max] = endless.bounds;
	const grid = [min];

	for (let turn = 0; turn < 2 * count; turn += 1) {
		const next = endless.keyTarget('ArrowUp', grid.at(-1) ?? min);
		if (next === undefined || next === min) break;

		grid.push(next);
	}

	expect(grid).toHaveLength(count);
	for (const value of grid) {
		expect(endless.snap(value)).toBe(value);
		expect(endless.keyTarget('ArrowDown', endless.keyTarget('ArrowUp', value) ?? NaN)).toBe(value);
	}
	for (let sample = -37; sample <= 74; sample += 1) {
		expect(grid).toContain(endless.snap(min + (sample * (max - min)) / 37));
	}
});
