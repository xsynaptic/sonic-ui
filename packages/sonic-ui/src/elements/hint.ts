import { isUnanchored, Readout } from '#elements/readout.ts';
import { onLetGo } from '#lib/let-go.ts';
import { readMsProperty } from '#lib/read-ms-property.ts';
import { readPxProperty } from '#lib/read-px-property.ts';
import { template } from '#lib/render.ts';

export interface Hint {
	dismiss: () => void;
	refresh: () => void;
}

interface HintSource {
	cap: HTMLElement;
	element: HTMLElement;
	name: () => string | undefined;
	opensOnPress?: () => boolean;
}

type Opener = 'focus' | 'hover' | 'press';

const delayMs = 700;

const skipDelayMs = 300;

const renderBubble = template(
	'<span aria-hidden="true" class="sonic-button-hint" popover="hint"><span></span></span>',
	HTMLSpanElement,
);

const swallowed = ['click', 'mousedown', 'pointerdown'];

const pressKeys = new Set([' ', 'Enter']);

class SharedHint {
	leftAt = -Infinity;

	opener: Opener | undefined;

	// Without `popover="hint"` the bubble would fall back to `manual`, and Escape would close a dialog under it instead
	get isSupported(): boolean {
		if (this.#isSupported === undefined) {
			this.#isSupported =
				!isUnanchored && 'popover' in HTMLElement.prototype && renderBubble().popover === 'hint';
		}

		return this.#isSupported;
	}

	#drawn: undefined | { bubble: HTMLElement; readout: Readout };

	#isSupported: boolean | undefined;

	close(): void {
		this.#drawn?.readout.close();
	}

	isShowing({ element }: HintSource): boolean {
		const bubble = this.#drawn?.bubble;

		return bubble?.parentElement === element && bubble.matches(':popover-open');
	}

	show({ cap, element }: HintSource, name: string): void {
		if (!this.#drawn) this.#drawn = drawHint();

		const { bubble, readout } = this.#drawn;

		if (bubble.parentElement !== element) {
			readout.close();
			element.append(bubble);
		}
		bubble.toggleAttribute('data-_sonic-below', !hasRoomAbove(cap, bubble));
		readout.show({ anchor: cap, isOpen: true, text: name });
	}
}

const shared = new SharedHint();

// Measured here because Firefox can leave a bubble flipped by `position-try-fallbacks` stuck partway through its fade
function hasRoomAbove(cap: HTMLElement, bubble: HTMLElement): boolean {
	const styles = getComputedStyle(bubble);
	const needed = ['height', 'margin-top', 'margin-bottom'].reduce(
		(total, property) => total + readPxProperty(styles, property, 0),
		0,
	);

	return cap.getBoundingClientRect().top >= needed;
}

function drawHint(): { bubble: HTMLElement; readout: Readout } {
	const bubble = renderBubble();

	for (const type of swallowed) {
		bubble.addEventListener(type, (event) => {
			event.stopPropagation();
			if (type !== 'pointerdown') event.preventDefault();
		});
	}

	return { bubble, readout: new Readout(bubble) };
}

export function bindHint(source: HintSource, signal: AbortSignal): Hint | undefined {
	const { element, opensOnPress = () => false } = source;
	if (!shared.isSupported) return undefined;

	let wait: ReturnType<typeof setTimeout> | undefined;
	let wasOpenByPress = false;

	const isShowing = (): boolean => shared.isShowing(source);
	const open = (by: Opener): void => {
		clearTimeout(wait);

		const name = source.name();
		if (name === undefined) return;

		shared.opener = by;
		shared.show(source, name);
	};
	const dismiss = (): void => {
		clearTimeout(wait);
		if (isShowing()) shared.close();
	};
	// Light dismiss closes the bubble as the press goes down, so whether it was open is noted now, or the click would open it again
	const pressDown = (): void => {
		if (!opensOnPress()) {
			dismiss();
			return;
		}

		clearTimeout(wait);
		wasOpenByPress = isShowing() && shared.opener === 'press';
	};

	element.addEventListener(
		'pointerenter',
		({ buttons, pointerType }) => {
			if (pointerType === 'touch' || buttons !== 0 || isShowing()) return;

			const styles = getComputedStyle(element);

			if (
				performance.now() - shared.leftAt <=
				readMsProperty(styles, '--_sonic-button-hint-skip-delay', skipDelayMs)
			) {
				open('hover');
				return;
			}

			clearTimeout(wait);
			wait = setTimeout(
				() => {
					open('hover');
				},
				readMsProperty(styles, '--_sonic-button-hint-delay', delayMs),
			);
		},
		{ signal },
	);
	element.addEventListener(
		'pointerleave',
		() => {
			clearTimeout(wait);
			if (shared.opener !== 'hover' || !isShowing()) return;

			shared.leftAt = performance.now();
			dismiss();
		},
		{ signal },
	);
	// Opened on the Tab key rather than on focus, so focus moved by a script opens nothing
	element.addEventListener(
		'keyup',
		({ key }) => {
			if (key === 'Tab' && element.matches(':focus-visible')) open('focus');
		},
		{ signal },
	);
	element.addEventListener(
		'blur',
		() => {
			if (shared.opener !== 'hover') dismiss();
		},
		{ signal },
	);
	element.addEventListener(
		'keydown',
		({ key }) => {
			if (pressKeys.has(key)) pressDown();
		},
		{ signal },
	);
	element.addEventListener('pointerdown', pressDown, { signal });
	element.addEventListener(
		'click',
		() => {
			if (wasOpenByPress || !opensOnPress()) dismiss();
			else open('press');

			wasOpenByPress = false;
		},
		{ signal },
	);
	signal.addEventListener('abort', dismiss, { once: true });
	onLetGo(signal, dismiss);

	return {
		dismiss,
		refresh: () => {
			if (!isShowing()) return;

			const name = source.name();

			if (name === undefined) dismiss();
			else shared.show(source, name);
		},
	};
}

const watched = new WeakSet<Document>();

const bound = new WeakSet<Element>();

function nameOf(element: HTMLElement): string | undefined {
	if (element.dataset.sonicHint === undefined) return undefined;

	const name = element.dataset.sonicHint.trim();

	return name === '' ? undefined : name;
}

// This signal never aborts, because the listeners and the observer go away with the element
function bindAttribute(element: HTMLElement): void {
	const hint = bindHint(
		{
			cap: element,
			element,
			name: () => nameOf(element),
			opensOnPress: () => element.dataset.sonicHintPress !== undefined,
		},
		new AbortController().signal,
	);
	if (!hint) return;

	new MutationObserver(hint.refresh).observe(element, {
		attributeFilter: ['data-sonic-hint'],
	});
}

function bindFrom({ target }: Event): void {
	if (!(target instanceof Element)) return;

	const element = target.closest('[data-sonic-hint]');
	if (!(element instanceof HTMLElement) || bound.has(element)) return;

	bound.add(element);
	bindAttribute(element);
}

// An element is bound on the first pointer or focus event to reach it, which arrives before its `pointerenter` and its Tab `keyup`
export function watchHints(document: Document): void {
	if (watched.has(document) || !shared.isSupported) return;

	watched.add(document);
	document.addEventListener('pointerover', bindFrom, { capture: true });
	document.addEventListener('focusin', bindFrom, { capture: true });
}
