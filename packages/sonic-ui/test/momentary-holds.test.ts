import { fc } from '@fast-check/vitest';
import { afterEach, expect, test } from 'vitest';

import type { SonicButton } from '#elements/button.ts';
import type { SonicSwitch } from '#elements/switch.ts';
import type { SonicToggle } from '#elements/toggle.ts';

import '#define/button.ts';
import '#define/switch.ts';
import '#define/toggle.ts';

import { mountControl, nextTask, pointerAt } from './helpers.ts';

interface Held {
	control: HTMLElement;
	down: Set<number | string>;
	host: SonicButton | SonicSwitch | SonicToggle;
	isOn: () => boolean;
	targets: () => Array<HTMLElement>;
}

interface Step {
	at: number;
	key: string;
	kind: StepKind;
	pointerId: number;
}

type StepKind = keyof typeof stepActions;

const pointerIds = [1, 2];

const keysByTag = {
	'sonic-button': [' ', 'Enter'],
	'sonic-switch': ['ArrowUp', 'ArrowDown', 'Home'],
	'sonic-toggle': ['ArrowLeft', 'ArrowRight', 'Home'],
} as const;

function targetAt({ targets }: Held, at: number): HTMLElement {
	const all = targets();
	const target = all[at % all.length];
	if (!target) throw new Error('The control drew nothing to press');

	return target;
}

function keyEvent(type: string, key: string): KeyboardEvent {
	return new KeyboardEvent(type, { bubbles: true, cancelable: true, key });
}

function letGoOfKeys(down: Held['down']): void {
	for (const holder of down) if (typeof holder === 'string') down.delete(holder);
}

const stepActions = {
	'focus-leaves': (held, { at }) => {
		const target = targetAt(held, at);

		letGoOfKeys(held.down);
		target.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
		target.dispatchEvent(new FocusEvent('blur'));
	},
	'key-down': (held, { at, key }) => {
		if (!held.host.disabled) held.down.add(key);
		targetAt(held, at).dispatchEvent(keyEvent('keydown', key));
	},
	'key-up': ({ control, down }, { key }) => {
		down.delete(key);
		control.dispatchEvent(keyEvent('keyup', key));
	},
	'meta-up': ({ control, down }) => {
		letGoOfKeys(down);
		control.dispatchEvent(keyEvent('keyup', 'Meta'));
	},
	'pointer-cancel': ({ control, down }, { pointerId }) => {
		down.delete(pointerId);
		pointerAt(control, 'pointercancel', { pointerId });
	},
	'pointer-down': (held, { at, pointerId }) => {
		if (!held.host.disabled) held.down.add(pointerId);
		pointerAt(targetAt(held, at), 'pointerdown', { pointerId });
	},
	'pointer-up': ({ control, down }, { pointerId }) => {
		down.delete(pointerId);
		pointerAt(control, 'pointerup', { pointerId });
	},
	'toggle-disabled': ({ down, host }) => {
		down.clear();
		host.disabled = !host.disabled;
	},
} satisfies Record<string, (held: Held, step: Step) => void>;

const stepKinds = Object.keys(stepActions) as Array<StepKind>;

function stepsFor(tag: keyof typeof keysByTag) {
	return fc.array(
		fc.record({
			at: fc.nat({ max: 2 }),
			key: fc.constantFrom(...keysByTag[tag]),
			kind: fc.oneof(
				{ arbitrary: fc.constantFrom<StepKind>('key-down', 'pointer-down'), weight: 3 },
				fc.constantFrom(...stepKinds),
			),
			pointerId: fc.constantFrom(...pointerIds),
		}),
		{ maxLength: 20, minLength: 1, size: 'max' },
	);
}

function mountButton(): Held {
	const { control, host } = mountControl('sonic-button', 'momentary', 'Hold');

	return { control, down: new Set(), host, isOn: () => host.pressed, targets: () => [control] };
}

function mountPositions(tag: 'sonic-switch' | 'sonic-toggle'): Held {
	const { control, host } = mountControl(
		tag,
		'value="off"',
		/* HTML */ `
			<span data-sonic-momentary data-sonic-value="duck">Duck</span>
			<span data-sonic-value="off">Off</span>
			<span data-sonic-value="on">On</span>
		`,
	);

	return {
		control,
		down: new Set(),
		host,
		isOn: () => host.value === 'duck',
		targets: () => [...control.querySelectorAll('button')],
	};
}

function letGoOfEverything({ control }: Held, tag: keyof typeof keysByTag): void {
	for (const pointerId of pointerIds) pointerAt(control, 'pointerup', { pointerId });
	const keys = keysByTag[tag];

	for (const key of keys) control.dispatchEvent(keyEvent('keyup', key));
}

afterEach(() => {
	document.body.replaceChildren();
});

test.each([
	{ mountHeld: mountButton, tag: 'sonic-button' },
	{ mountHeld: () => mountPositions('sonic-switch'), tag: 'sonic-switch' },
	{ mountHeld: () => mountPositions('sonic-toggle'), tag: 'sonic-toggle' },
] as const)(
	'a momentary $tag is on only while something holds it, whatever else is pressed',
	async ({ mountHeld, tag }) => {
		let holds = 0;

		await fc.assert(
			fc.asyncProperty(stepsFor(tag), async (sessionSteps) => {
				const held = mountHeld();

				await nextTask();
				for (const step of sessionSteps) {
					stepActions[step.kind](held, step);
					if (held.isOn()) holds += 1;
					expect(held.isOn() && held.down.size === 0, 'it is on with nothing down').toBe(false);
				}

				letGoOfEverything(held, tag);
				expect(held.isOn(), 'it stayed on once everything let go').toBe(false);
			}),
			{ numRuns: 200 },
		);

		expect(holds, 'no run ever held it').toBeGreaterThan(0);
	},
);
