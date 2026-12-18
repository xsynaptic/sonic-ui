import { fc } from '@fast-check/vitest';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';

import type { SonicKeyboard } from '#elements/keyboard.ts';

import '#define/keyboard.ts';

import { mountControl, pointerAt, pressKey } from './helpers.ts';

interface Board {
	control: HTMLElement;
	down: Down;
	faults: Array<string>;
	keyboard: SonicKeyboard;
	sounding: Set<number>;
	tally: Tally;
}

interface Down {
	elapsedMs: number;
	key: undefined | { name: string; note: number };
	pointers: Map<number, number | undefined>;
	tapEnds: Map<number, number>;
}

interface Step {
	holdKey: string;
	kind: StepKind;
	pointerId: number;
	step: number;
}

type StepKind = keyof typeof stepActions;

type Tally = Record<'glided' | 'octaveMovedWhileHeld' | 'sharedHolds' | 'silenced', number>;

const keyWidthPx = 10;

const tapMs = 250;

function keysOf({ control }: Pick<Board, 'control'>): Array<HTMLElement> {
	return [...control.querySelectorAll<HTMLElement>('.sonic-keyboard-key')];
}

function keyAt(board: Board, step: number): HTMLElement {
	const keys = keysOf(board);
	const key = keys[step % keys.length];
	if (!key) throw new Error('The keyboard drew no keys');

	return key;
}

function letGoAll({ down }: Board): void {
	down.key = undefined;
	down.pointers.clear();
	down.tapEnds.clear();
}

function notesHeld({ down }: Board): Array<number> {
	const tapped = [...down.tapEnds].filter(([, endMs]) => endMs > down.elapsedMs);
	const held = [down.key?.note, ...down.pointers.values(), ...tapped.map(([note]) => note)];

	return [...new Set(held.filter((note) => note !== undefined))].toSorted(
		(first, second) => first - second,
	);
}

const stepActions = {
	blur: ({ control, down }) => {
		down.key = undefined;
		control.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
	},
	'key-down': (board, { holdKey, step }) => {
		const key = keyAt(board, step);

		if (board.sounding.size > 0) board.tally.sharedHolds += 1;
		if (!board.keyboard.disabled)
			board.down.key = board.down.key ?? { name: holdKey, note: Number(key.dataset.sonicNote) };
		pressKey(key, holdKey);
	},
	'key-up': (board, { holdKey, step }) => {
		if (board.down.key?.name === holdKey) board.down.key = undefined;
		keyAt(board, step).dispatchEvent(
			new KeyboardEvent('keyup', { bubbles: true, cancelable: true, key: holdKey }),
		);
	},
	octave: (board, { step }) => {
		if (board.sounding.size > 0) board.tally.octaveMovedWhileHeld += 1;
		letGoAll(board);
		board.keyboard.octave = 2 + (step % 3);
	},
	'pointer-cancel': ({ control, down }, { pointerId }) => {
		down.pointers.delete(pointerId);
		pointerAt(control, 'pointercancel', { pointerId });
	},
	'pointer-down': (board, { pointerId, step }) => {
		const key = keyAt(board, step);

		if (board.sounding.size > 0) board.tally.sharedHolds += 1;
		if (!board.keyboard.disabled) board.down.pointers.set(pointerId, Number(key.dataset.sonicNote));
		pointerAt(key, 'pointerdown', { pointerId });
	},
	// Step 12 lands to the right of the last key, where a glide plays nothing
	'pointer-move': (board, { pointerId, step }) => {
		const before = [...board.sounding].join(' ');
		const under = keysOf(board)[step % 13];

		if (board.down.pointers.has(pointerId))
			board.down.pointers.set(pointerId, under && Number(under.dataset.sonicNote));

		pointerAt(board.control, 'pointermove', {
			clientX: ((step % 13) + 0.5) * keyWidthPx,
			clientY: 5,
			pointerId,
		});
		if ([...board.sounding].join(' ') !== before) board.tally.glided += 1;
	},
	'pointer-up': ({ control, down }, { pointerId }) => {
		down.pointers.delete(pointerId);
		pointerAt(control, 'pointerup', { pointerId });
	},
	tap: (board, { step }) => {
		const key = keyAt(board, step);

		if (!board.keyboard.disabled)
			board.down.tapEnds.set(Number(key.dataset.sonicNote), board.down.elapsedMs + tapMs);
		key.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 0 }));
	},
	'toggle-disabled': (board) => {
		const wasSounding = board.sounding.size > 0;

		letGoAll(board);
		board.keyboard.disabled = !board.keyboard.disabled;
		if (wasSounding && board.sounding.size === 0) board.tally.silenced += 1;
	},
	wait: ({ down }, { step }) => {
		down.elapsedMs += step * 20;
		vi.advanceTimersByTime(step * 20);
	},
} satisfies Record<string, (board: Board, step: Step) => void>;

const steps = fc.array(
	fc.record({
		holdKey: fc.constantFrom(' ', 'Enter'),
		kind: fc.oneof(
			{
				arbitrary: fc.constantFrom<StepKind>('pointer-down', 'pointer-move', 'key-down', 'tap'),
				weight: 3,
			},
			{
				arbitrary: fc.constantFrom<StepKind>('key-up', 'pointer-cancel', 'pointer-up', 'wait'),
				weight: 2,
			},
			fc.constantFrom<StepKind>('blur', 'octave', 'toggle-disabled'),
		),
		pointerId: fc.integer({ max: 3, min: 1 }),
		step: fc.nat({ max: 12 }),
	}),
	{ maxLength: 30, minLength: 1, size: 'max' },
);

function openBoard(tally: Tally): Board {
	const { control, host } = mountControl('sonic-keyboard', 'octave="3" octaves="1"');
	const faults: Array<string> = [];
	const sounding = new Set<number>();

	// Faults are collected because an error thrown inside a listener would not fail the test
	host.addEventListener('sonic-noteon', ({ detail: { note } }) => {
		if (sounding.has(note)) faults.push(`note ${String(note)} started twice`);

		sounding.add(note);
	});
	host.addEventListener('sonic-noteoff', ({ detail: { note } }) => {
		if (!sounding.delete(note)) faults.push(`note ${String(note)} stopped without starting`);
	});

	return {
		control,
		down: { elapsedMs: 0, key: undefined, pointers: new Map(), tapEnds: new Map() },
		faults,
		keyboard: host,
		sounding,
		tally,
	};
}

function notesDrawnDown(board: Board): Array<number> {
	return keysOf(board)
		.filter((key) => key.dataset.sonicPressed !== undefined)
		.map((key) => Number(key.dataset.sonicNote));
}

beforeEach(() => {
	vi.useFakeTimers();
	vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
		this: HTMLElement,
	) {
		const { sonicNote } = this.dataset;
		if (sonicNote === undefined) return new DOMRect(0, 0, 0, 0);

		return new DOMRect((Number(sonicNote) % 12) * keyWidthPx, 0, keyWidthPx, 10);
	});
});

afterEach(() => {
	document.body.replaceChildren();
	vi.useRealTimers();
});

test('fingers, keys and taps in any order sound exactly the notes they hold, each started and stopped in turn', () => {
	const tally: Tally = { glided: 0, octaveMovedWhileHeld: 0, sharedHolds: 0, silenced: 0 };

	fc.assert(
		fc.property(steps, (sessionSteps) => {
			const board = openBoard(tally);

			for (const step of sessionSteps) {
				stepActions[step.kind](board, step);
				const held = notesHeld(board);

				expect(
					[...board.sounding].toSorted((first, second) => first - second),
					'the notes sounding are not the notes held',
				).toEqual(held);
				expect(notesDrawnDown(board), 'the keys drawn down are not the notes held').toEqual(held);
			}

			expect(board.faults).toEqual([]);
		}),
		{ numRuns: 300 },
	);

	for (const [name, count] of Object.entries(tally)) {
		expect(count, `no run reached ${name}`).toBeGreaterThan(0);
	}
});
