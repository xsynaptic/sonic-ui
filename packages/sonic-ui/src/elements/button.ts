import type { Hint } from '#elements/hint.ts';
import type { BoxProbe } from '#lib/check-styles.ts';
import type { Hold } from '#lib/hold.ts';

import { SonicFormElement } from '#elements/form-element.ts';
import { bindHint } from '#elements/hint.ts';
import { copyNode } from '#lib/copy-node.ts';
import { dirtyBoolean } from '#lib/dirty-boolean.ts';
import { bindHold } from '#lib/hold.ts';
import { bindKeyPress } from '#lib/key-press.ts';
import { capturePointer } from '#lib/pointer.ts';
import { placeChildren, requireChild, template } from '#lib/render.ts';
import { writeAttribute } from '#lib/write-attribute.ts';

declare global {
	interface HTMLElementTagNameMap {
		'sonic-button': SonicButton;
	}
}

const renderButton = template(
	/* HTML */ `
		<button class="sonic-button" type="button"><span class="sonic-button-cap"></span></button>
	`,
	HTMLButtonElement,
);

const holdKeys = new Set([' ', 'Enter']);

const spinnerGlows = 11;

// The head is index 0 and goes last, so it paints over its trail
function renderSpinner(): HTMLSpanElement {
	const spinner = document.createElement('span');
	const path = document.createElement('span');

	spinner.className = 'sonic-button-spinner';
	spinner.setAttribute('aria-hidden', 'true');
	// The head breathes on this child under reduced motion, so a host's reset must spare it too
	path.dataset.sonicEssentialMotion = '';
	spinner.append(path);

	for (let index = spinnerGlows - 1; index >= 0; index -= 1) {
		const glow = document.createElement('span');

		glow.className = 'sonic-button-spinner-glow';
		glow.style.setProperty('--_sonic-button-spinner-index', String(index));
		path.append(glow);
	}

	return spinner;
}

const popupAttributes = {
	controls: 'aria-controls',
	expanded: 'aria-expanded',
	popup: 'aria-haspopup',
} as const;

const pressWhens = new Set(['pressed', 'released']);

function legendKind(part: Element): 'icon' | 'stacked' | 'text' | undefined {
	if (part.matches('.sonic-led, .sonic-button-spinner')) return undefined;
	if (part.matches('[data-sonic-stacked]')) return 'stacked';

	return part.localName === 'svg' ? 'icon' : 'text';
}

function markLegends(button: HTMLElement, cap: HTMLElement): void {
	const parts = [...cap.children];
	let isBlank = true;

	for (const part of parts) {
		const kind = legendKind(part);

		if (kind) isBlank = false;
		writeAttribute(part, 'data-_sonic-legend', kind);
	}
	button.toggleAttribute('data-_sonic-blank', isBlank);
	cap.toggleAttribute(
		'data-_sonic-led',
		parts.some((part) => part.classList.contains('sonic-led')),
	);
}

export class SonicButton extends SonicFormElement {
	static override readonly observedAttributes = [
		...SonicFormElement.observedAttributes,
		...Object.keys(popupAttributes),
		'busy',
		'hint',
		'legend',
		'momentary',
		'popovertarget',
		'pressed',
		'soft-disabled',
		'latching',
		'value',
	];

	get armed(): boolean {
		return this.hasAttribute('armed');
	}

	set armed(isArmed: boolean) {
		this.reflect('armed', isArmed);
	}

	get busy(): boolean {
		return this.hasAttribute('busy');
	}

	set busy(isBusy: boolean) {
		this.reflect('busy', isBusy);
	}

	get defaultPressed(): boolean {
		return this.hasAttribute('pressed');
	}

	set defaultPressed(isPressed: boolean) {
		this.reflect('pressed', isPressed);
	}

	get hint(): string | undefined {
		return this.getAttribute('hint') ?? undefined;
	}

	set hint(words: string | undefined) {
		this.reflect('hint', words);
	}

	get latching(): boolean {
		return this.hasAttribute('latching');
	}

	set latching(isLatching: boolean) {
		this.reflect('latching', isLatching);
	}

	/** Shows the legend child whose `data-sonic-when` has this name */
	get legend(): string | undefined {
		return this.getAttribute('legend') ?? undefined;
	}

	set legend(name: string | undefined) {
		this.reflect('legend', name);
	}

	get momentary(): boolean {
		return this.hasAttribute('momentary');
	}

	set momentary(isMomentary: boolean) {
		this.reflect('momentary', isMomentary);
	}

	get popoverTargetElement(): Element | null {
		return this.control.popoverTargetElement;
	}

	set popoverTargetElement(target: Element | null) {
		this.control.popoverTargetElement = target;
		this.#followPopover();
	}

	get pressed(): boolean {
		return this.#pressed.isOn;
	}

	set pressed(isPressed: boolean | undefined) {
		this.#pressed.set(isPressed === true);
		this.render();
	}

	get softDisabled(): boolean {
		return this.hasAttribute('soft-disabled');
	}

	set softDisabled(isSoftDisabled: boolean) {
		this.reflect('soft-disabled', isSoftDisabled);
	}

	/** Submitted with the form while a latching button is pressed */
	get value(): string {
		return this.getAttribute('value') ?? 'on';
	}

	set value(value: string | undefined) {
		this.reflect('value', value);
	}

	protected override readonly boxProbe: BoxProbe = {
		property: 'padding-inline-start',
		ratio: '--_sonic-button-padding-ratio',
		selector: ".sonic-button-cap > [data-_sonic-legend='text']",
	};

	protected override readonly control = renderButton();

	protected override readonly mirror = {
		copy: copyNode,
		place: (copies: Array<Node>) => {
			const cap = this.#cap;

			placeChildren(cap, this.#spinner ? [...copies, this.#spinner] : copies);
			markLegends(this.control, cap);
			this.#showLegend();
		},
	};

	protected override readonly sheet = 'button.css';

	readonly #cap = requireChild(this.control, '.sonic-button-cap', HTMLSpanElement);

	#hint: Hint | undefined;

	#holding: Hold | undefined;

	readonly #pressed = dirtyBoolean(this, 'pressed');

	#spinner: HTMLSpanElement | undefined;

	attributeChangedCallback(name: string): void {
		if (name === 'pressed') this.#pressed.attributeChanged();
		else if (name === 'popovertarget') this.#forwardPopoverTarget();
		if (this.#isSoftDisabled()) this.#holding?.release();
		this.render();
	}

	// A moved button never gets `pointerleave`, so its hint is closed here
	override connectedMoveCallback(): void {
		this.#hint?.dismiss();
	}

	protected override activate(): void {
		this.control.click();
	}

	protected connect(signal: AbortSignal): void {
		const button = this.control;

		this.upgradeProperties(
			'armed',
			'busy',
			'defaultPressed',
			'hint',
			'legend',
			'momentary',
			'popoverTargetElement',
			'softDisabled',
			'latching',
			'pressed',
			'value',
		);
		this.render();
		this.#hint = bindHint(
			{ cap: this.#cap, element: button, name: () => this.#hintName() },
			signal,
		);

		button.addEventListener(
			'click',
			(event) => {
				delete button.dataset._sonicPressedFrom;
				// A native disabled button fires no click at all
				if (this.#isSoftDisabled()) {
					event.preventDefault();
					event.stopImmediatePropagation();
					return;
				}
				if (!this.latching) return;

				this.pressed = !this.pressed;
				this.dispatchEvent(new Event('change', { bubbles: true }));
			},
			{ signal },
		);
		this.#bindPressedFrom(button, signal);
		this.#bindMomentary(button, signal);
		bindKeyPress(button, signal);
		// Listen on the document, because `toggle` doesn't bubble and the popover may be added after the button
		document.addEventListener(
			'toggle',
			({ target }) => {
				if (target === button.popoverTargetElement) this.#followPopover();
			},
			{ capture: true, signal },
		);
		this.#followPopover();
	}

	protected override focusTarget(): HTMLElement {
		return this.control;
	}

	protected render(): void {
		if (!this.isBound()) return;

		const button = this.control;

		writeAttribute(button, 'disabled', this.isDisabled() ? '' : undefined);
		writeAttribute(button, 'aria-disabled', this.#isSoftDisabled() ? 'true' : undefined);
		writeAttribute(button, 'aria-busy', this.busy ? 'true' : undefined);
		this.#drawSpinner(button);
		writeAttribute(button, 'aria-pressed', this.latching ? String(this.pressed) : undefined);
		this.toggleState('pressed', this.pressed);
		this.#forwardNames(button);
		this.#showLegend();

		// eslint-disable-next-line unicorn/no-null -- `null` submits nothing
		const submitted = this.latching && this.pressed ? this.value : null;

		this.writeFormValue(submitted, String(this.pressed));
	}

	protected reset(): void {
		this.#pressed.reset();
		this.render();
	}

	protected restoreState(state: string): void {
		if (this.latching) this.pressed = state === 'true';
	}

	#bindMomentary(button: HTMLButtonElement, signal: AbortSignal): void {
		const holding = bindHold(
			button,
			{
				canHold: () => !this.isDisabled() && !this.#isSoftDisabled(),
				leave: 'blur',
				onHold: () => {
					this.#press(true);
				},
				onRelease: () => {
					this.#press(false);
				},
			},
			signal,
		);

		this.#holding = holding;
		button.addEventListener(
			'pointerdown',
			(event) => {
				if (event.button !== 0 || !this.#isMomentary()) return;

				capturePointer(button, event.pointerId);
				holding.hold(event.pointerId);
			},
			{ signal },
		);
		button.addEventListener(
			'keydown',
			(event) => {
				if (event.repeat || event.defaultPrevented) return;
				if (!holdKeys.has(event.key) || !this.#isMomentary()) return;

				holding.hold(event.key);
			},
			{ signal },
		);
	}

	// Remember the state a press started from, because the host may change it mid-press and Chrome keeps `:active` for a while after a tap's click
	#bindPressedFrom(button: HTMLButtonElement, signal: AbortSignal): void {
		const press = (): void => {
			if (!button.matches('[aria-pressed], [aria-expanded]')) return;

			button.dataset._sonicPressedFrom = this.#isOn(button) ? 'on' : 'off';
		};

		button.addEventListener('pointerdown', press, { signal });
		button.addEventListener(
			'keydown',
			(event) => {
				if (event.key === ' ' && !event.repeat) press();
			},
			{ signal },
		);
	}

	#drawSpinner(button: HTMLButtonElement): void {
		const isLoading = this.busy && !this.isDisabled() && !this.#isSoftDisabled();

		if (!isLoading && !this.#spinner) return;

		if (!this.#spinner) {
			this.#spinner = renderSpinner();
			requireChild(button, '.sonic-button-cap', HTMLSpanElement).append(this.#spinner);
		}

		this.#spinner.toggleAttribute('data-sonic-essential-motion', isLoading);
	}

	// The browser doesn't write `aria-expanded` for an open popover, and the lit look and the hint both read it
	#followPopover(): void {
		const target = this.control.popoverTargetElement;
		if (!target || !this.isBound()) return;

		const expanded = String(target.matches(':popover-open'));

		if (this.getAttribute('expanded') !== expanded) this.setAttribute('expanded', expanded);
	}

	#forwardNames(button: HTMLButtonElement): void {
		this.forwardNaming(button, true);
		for (const [name, aria] of Object.entries(popupAttributes)) {
			writeAttribute(button, aria, this.getAttribute(name) ?? undefined);
		}
		this.#hint?.refresh();
	}

	// Forward the attribute only when it changes, because writing it in `render` would clear a target set through the property
	#forwardPopoverTarget(): void {
		writeAttribute(this.control, 'popovertarget', this.getAttribute('popovertarget') ?? undefined);
		this.#followPopover();
	}

	#hintName(): string | undefined {
		if (this.getAttribute('expanded') === 'true') return undefined;

		const words = this.hint?.trim();

		return words === '' ? undefined : words;
	}

	#isMomentary(): boolean {
		return this.momentary && !this.latching;
	}

	#isOn(button: HTMLButtonElement): boolean {
		return (
			button.getAttribute('aria-pressed') === 'true' ||
			button.getAttribute('aria-expanded') === 'true' ||
			(this.momentary && this.pressed)
		);
	}

	#isSoftDisabled(): boolean {
		return this.softDisabled && !this.isDisabled();
	}

	#press(isPressed: boolean): void {
		this.pressed = isPressed;
		this.dispatchEvent(new Event('change', { bubbles: true }));
	}

	#showLegend(): void {
		const button = this.control;
		const legend = this.legend;
		const pressed = this.#isOn(button) ? 'pressed' : 'released';

		for (const part of button.querySelectorAll<HTMLElement | SVGElement>(
			':scope > .sonic-button-cap > [data-sonic-when]',
		)) {
			const when = part.dataset.sonicWhen ?? '';
			const isShown = pressWhens.has(when) ? when === pressed : when === legend;

			part.toggleAttribute('data-sonic-hidden', !isShown);
		}
	}
}
