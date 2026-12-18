import type { PressOwner } from '#lib/press-arbiter.ts';

import { SonicValueElement } from '#elements/value-element.ts';
import { entryInput } from '#elements/value-entry.ts';
import { requireChild, template } from '#lib/render.ts';
import { writeText } from '#lib/write-text.ts';

declare global {
	interface HTMLElementTagNameMap {
		'sonic-number': SonicNumber;
	}
}

const renderNumber = template(
	/* HTML */ `
		<div class="sonic-number" role="spinbutton" tabindex="0">
			<span aria-hidden="true" class="sonic-number-decrement"></span>
			<span aria-hidden="true" class="sonic-number-value"></span>
			${entryInput('sonic-number-entry')}
			<span aria-hidden="true" class="sonic-number-increment"></span>
		</div>
	`,
	HTMLDivElement,
);

export class SonicNumber extends SonicValueElement {
	static override readonly observedAttributes = [...SonicValueElement.observedAttributes, 'arrows'];

	get arrows(): boolean {
		return this.hasAttribute('arrows');
	}

	set arrows(isShown: boolean) {
		this.reflect('arrows', isShown);
	}

	get press(): 'none' | 'step' {
		return this.getAttribute('press') === 'step' ? 'step' : 'none';
	}

	set press(gesture: 'none' | 'step' | undefined) {
		this.reflect('press', gesture);
	}

	protected override readonly control = renderNumber();

	protected override readonly sheet = 'number.css';

	readonly #decrement = requireChild(this.control, '.sonic-number-decrement', HTMLSpanElement);

	readonly #digits = requireChild(this.control, '.sonic-number-value', HTMLSpanElement);

	readonly #increment = requireChild(this.control, '.sonic-number-increment', HTMLSpanElement);

	override connectedCallback(): void {
		this.upgradeProperties('arrows', 'press');
		super.connectedCallback();
	}

	protected connect(signal: AbortSignal): void {
		this.render();
		this.bindGestures(signal, () => this.upwardTravel('--_sonic-number-travel'));
	}

	protected override controlRole(): 'spinbutton' {
		return 'spinbutton';
	}

	protected draw(): void {
		this.control.toggleAttribute('data-_sonic-arrows', this.arrows);
		writeText(this.#digits, this.valueText);
	}

	protected override pressOwners(): Array<PressOwner<unknown>> {
		return this.arrowOwners([
			[this.#decrement, 'ArrowDown'],
			[this.#increment, 'ArrowUp'],
		]);
	}

	protected override tapTarget(): number | undefined {
		if (this.press !== 'step') return undefined;

		const mapping = this.mapping();
		const next = mapping.keyTarget('ArrowUp', this.value);

		return next === undefined || next === this.value ? mapping.bounds[0] : next;
	}
}
