import { expect, test, vi } from 'vitest';

import { bindHold } from '#lib/hold.ts';
import { letGo } from '#lib/let-go.ts';

import { pointerAt } from './helpers.ts';

type Bound = ReturnType<typeof bindTarget>;

function bindTarget(leave: 'blur' | 'focusout' = 'focusout') {
	const target = document.createElement('div');
	const child = document.createElement('button');
	const connection = new AbortController();
	const canHold = vi.fn(() => true);
	const log: Array<string> = [];

	target.append(child);

	const hold = bindHold(
		target,
		{
			canHold,
			leave,
			onHold: () => {
				log.push('hold');
			},
			onRelease: () => {
				log.push('release');
			},
		},
		connection.signal,
	);

	return { canHold, child, connection, hold, log, target };
}

function keyUp(target: HTMLElement, key: string): void {
	target.dispatchEvent(new KeyboardEvent('keyup', { bubbles: true, key }));
}

function leaveFor({ child }: Bound, relatedTarget: EventTarget): void {
	child.dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget }));
}

test.each<[string, number | string, (bound: Bound) => void]>([
	[
		'a pointer by its own lift',
		1,
		({ child }) => {
			pointerAt(child, 'pointerup');
		},
	],
	[
		'a pointer by its cancel',
		1,
		({ child }) => {
			pointerAt(child, 'pointercancel');
		},
	],
	[
		'a pointer by its lost capture',
		1,
		({ target }) => {
			pointerAt(target, 'lostpointercapture');
		},
	],
	[
		'a key by its own keyup',
		'Enter',
		({ child }) => {
			keyUp(child, 'Enter');
		},
	],
	[
		'a key by a Meta keyup',
		'Enter',
		({ child }) => {
			keyUp(child, 'Meta');
		},
	],
	[
		'a key by focus leaving',
		'Enter',
		(bound) => {
			leaveFor(bound, document.body);
		},
	],
	[
		'either by a disconnect',
		1,
		({ connection }) => {
			connection.abort();
		},
	],
	[
		'either by its control letting go',
		'Enter',
		({ connection }) => {
			letGo(connection.signal);
		},
	],
	[
		'either by its owner',
		1,
		({ hold }) => {
			hold.release();
		},
	],
])('lets go of %s, once', (_case, holder, finish) => {
	const bound = bindTarget();

	expect(bound.hold.hold(holder)).toBe(true);
	expect(bound.log).toEqual(['hold']);

	finish(bound);
	expect(bound.log).toEqual(['hold', 'release']);

	bound.hold.release();
	expect(bound.log).toEqual(['hold', 'release']);
});

test.each<[string, number | string, (bound: Bound) => void]>([
	[
		'a pointer through another pointer lifting',
		1,
		({ target }) => {
			pointerAt(target, 'pointerup', { pointerId: 2 });
		},
	],
	[
		'a pointer through a Meta keyup',
		1,
		({ target }) => {
			keyUp(target, 'Meta');
		},
	],
	[
		'a pointer through focus leaving',
		1,
		(bound) => {
			leaveFor(bound, document.body);
		},
	],
	[
		'a key through another keyup',
		'Enter',
		({ target }) => {
			keyUp(target, ' ');
		},
	],
	[
		'a key through a pointer lifting',
		'Enter',
		({ target }) => {
			pointerAt(target, 'pointerup');
		},
	],
	[
		'a key through focus moving inside',
		'Enter',
		(bound) => {
			leaveFor(bound, bound.child);
		},
	],
])('keeps hold of %s', (_case, holder, disturb) => {
	const bound = bindTarget();

	bound.hold.hold(holder);
	disturb(bound);

	expect(bound.log).toEqual(['hold']);
});

test('one holder at a time, and a refused hold has nothing to let go', () => {
	const { canHold, hold, log, target } = bindTarget();

	canHold.mockReturnValueOnce(false);
	expect(hold.hold(1)).toBe(false);
	pointerAt(target, 'pointerup');
	expect(log).toEqual([]);

	hold.hold(1);
	expect(hold.hold('Enter')).toBe(false);
	keyUp(target, 'Enter');
	expect(log).toEqual(['hold']);

	pointerAt(target, 'pointerup');
	expect(hold.hold('Enter')).toBe(true);
	expect(log).toEqual(['hold', 'release', 'hold']);
});

test('a target that takes focus itself lets go of a key on `blur`, which does not bubble', () => {
	const { hold, log, target } = bindTarget('blur');

	hold.hold('Enter');
	target.dispatchEvent(new FocusEvent('blur'));

	expect(log).toEqual(['hold', 'release']);
});

test('a release that lets go again, as a `change` listener disabling the control does, runs once', () => {
	const onRelease = vi.fn(() => {
		hold.release();
	});
	const hold = bindHold(
		document.createElement('div'),
		{ canHold: () => true, leave: 'blur', onHold: vi.fn(), onRelease },
		new AbortController().signal,
	);

	hold.hold(1);
	hold.release();

	expect(onRelease).toHaveBeenCalledOnce();
});
