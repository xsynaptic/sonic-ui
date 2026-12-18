import { expect, test } from 'vitest';

import { hatchPitch, stripRepeat } from '#lib/waveform-scene.ts';

test('hardness repeats each colour more as it nears 1, never past the pixels a group covers', () => {
	expect(stripRepeat(0, 14)).toBe(1);
	expect(stripRepeat(0.5, 14)).toBe(2);
	expect(stripRepeat(0.9, 14)).toBe(10);
	expect(stripRepeat(0.95, 14)).toBe(14);
	expect(stripRepeat(0.9, 0.7)).toBe(1);
	expect(stripRepeat(1, 14)).toBe(1);
});

test('the hatch opens out by the square root of the zoom past the widest view, and never closes up', () => {
	expect(hatchPitch(6, 30, 30)).toBe(6);
	expect(hatchPitch(6, 120, 30)).toBe(12);
	expect(hatchPitch(6, 270, 30)).toBe(18);
	expect(hatchPitch(6, 10, 30)).toBe(6);
});
