import { requireChild } from '#lib/render.ts';
import { writeText } from '#lib/write-text.ts';

interface ReadoutView {
	anchor: HTMLElement;
	isOpen: boolean;
	text: string | undefined;
}

interface ReadoutDrawing {
	of: ReadonlyArray<unknown>;
	write: (element: HTMLElement) => void;
}

export interface ReadoutOptions {
	drawing?: () => ReadoutDrawing | undefined;
	place?: () => void;
}

// Without anchor positioning the bubble opens away from its control
export const isUnanchored = !CSS.supports('anchor-name', '--a');

let readoutCount = 0;

export class Readout {
	#anchor: HTMLElement | undefined;

	#anchorOwnName = '';

	readonly #bubble: HTMLElement;

	#drawn: ReadonlyArray<unknown> | undefined;

	readonly #name = `--sonic-readout-${String((readoutCount += 1))}`;

	readonly #options: ReadoutOptions;

	readonly #text: HTMLElement;

	constructor(bubble: HTMLElement, options: ReadoutOptions = {}) {
		this.#bubble = bubble;
		this.#options = options;
		this.#text = requireChild(bubble, 'span', HTMLElement);
		if (!isUnanchored) bubble.style.setProperty('position-anchor', this.#name);
	}

	close(): void {
		this.#toggle(false);
	}

	show({ anchor, isOpen, text }: ReadoutView): void {
		this.#follow(anchor);
		if (!isOpen) this.#drawn = undefined;
		this.#text.hidden = text === undefined;

		const isShown = isOpen && (text === undefined || this.#hasDrawn(text));

		if (isShown) this.#options.place?.();
		this.#toggle(isShown);
	}

	#follow(anchor: HTMLElement): void {
		if (isUnanchored || anchor === this.#anchor) return;

		this.#anchor?.style.setProperty('anchor-name', this.#anchorOwnName);
		this.#anchorOwnName = anchor.style.getPropertyValue('anchor-name');

		const ownName = getComputedStyle(anchor).getPropertyValue('anchor-name');

		anchor.style.setProperty(
			'anchor-name',
			ownName === 'none' ? this.#name : `${ownName}, ${this.#name}`,
		);
		this.#anchor = anchor;
	}

	#hasDrawn(text: string): boolean {
		const drawing = this.#options.drawing?.();

		if (!drawing) {
			this.#drawn = undefined;
			if (text !== '') writeText(this.#text, text);

			return text !== '';
		}

		const drawn = this.#drawn;

		if (!drawn || drawing.of.some((entry, index) => entry !== drawn[index])) {
			this.#drawn = drawing.of;
			drawing.write(this.#text);
		}

		return this.#text.textContent !== '';
	}

	#toggle(isOpen: boolean): void {
		if (!isUnanchored && this.#bubble.isConnected) this.#bubble.togglePopover(isOpen);
	}
}
