class FakeElementInternals {
	formValue: unknown;

	role: string | undefined;

	get form(): HTMLFormElement | null {
		return this.#host.closest('form');
	}

	// happy-dom offers no way to construct a `NodeList`
	get labels(): NodeList {
		const host = this.#host;
		const labels = [...host.ownerDocument.querySelectorAll('label')].filter((label) =>
			label.htmlFor === '' ? label.contains(host) : host.id !== '' && label.htmlFor === host.id,
		);

		return labels as unknown as NodeList;
	}

	readonly #host: HTMLElement;

	constructor(host: HTMLElement) {
		this.#host = host;
	}

	setFormValue(value: unknown): void {
		this.formValue = value;
	}
}

HTMLElement.prototype.attachInternals = function (this: HTMLElement) {
	return new FakeElementInternals(this) as unknown as ElementInternals;
};

interface FormControl extends HTMLElement {
	formDisabledCallback: (isDisabled: boolean) => void;
}

function isFormControl(element: HTMLElement): element is FormControl {
	return 'formDisabledCallback' in element;
}

function reportDisabled(element: HTMLElement, wasDisabled: boolean): void {
	const isDisabled = element.hasAttribute('disabled');

	if (isDisabled !== wasDisabled && isFormControl(element))
		element.formDisabledCallback(isDisabled);
}

HTMLElement.prototype.setAttribute = function (this: HTMLElement, name, value) {
	const wasDisabled = this.hasAttribute('disabled');

	Element.prototype.setAttribute.call(this, name, value);
	reportDisabled(this, wasDisabled);
};

HTMLElement.prototype.removeAttribute = function (this: HTMLElement, name) {
	const wasDisabled = this.hasAttribute('disabled');

	Element.prototype.removeAttribute.call(this, name);
	reportDisabled(this, wasDisabled);
};

HTMLElement.prototype.toggleAttribute = function (this: HTMLElement, name, force) {
	const isShown = force ?? !this.hasAttribute(name);

	if (!isShown) this.removeAttribute(name);
	else if (!this.hasAttribute(name)) this.setAttribute(name, '');

	return isShown;
};

const openPopovers = new WeakSet<HTMLElement>();

HTMLElement.prototype.togglePopover = function (
	this: HTMLElement,
	options?: boolean | TogglePopoverOptions,
) {
	const force = typeof options === 'boolean' ? options : options?.force;
	const isOpen = force ?? !openPopovers.has(this);

	if (isOpen) openPopovers.add(this);
	else openPopovers.delete(this);

	return isOpen;
};

Object.defineProperty(navigator, 'userActivation', {
	configurable: true,
	value: { hasBeenActive: false, isActive: false },
});

const realComputedStyle = globalThis.getComputedStyle;

function readComputedStyle(element: Element, pseudoElement?: null | string): CSSStyleDeclaration {
	const style = realComputedStyle.call(globalThis, element, pseudoElement);
	const read = style.getPropertyValue.bind(style);

	style.getPropertyValue = (name) => read(name) || (name === 'anchor-name' ? 'none' : '');

	return style;
}

Object.defineProperty(globalThis, 'getComputedStyle', {
	configurable: true,
	value: readComputedStyle,
	writable: true,
});
