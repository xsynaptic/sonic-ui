import type { SonicValueElement } from '#elements/value-element.ts';

import { linkValue } from '#elements/value-element.ts';
import { copyNode } from '#lib/copy-node.ts';
import { mirrorChildren } from '#lib/mirror-children.ts';
import { placeChildren } from '#lib/render.ts';

type ScaleMark = HTMLElement | SVGElement;

function isScaleMark(child: Node): boolean {
	return child instanceof Element && child.matches('[data-sonic-value]');
}

function isScaleLed(child: Node): boolean {
	return child instanceof Element && child.matches('.sonic-led');
}

export function isScaleChild(child: Node): boolean {
	return isScaleMark(child) || isScaleLed(child);
}

function scaleValue(mark: ScaleMark): number {
	const text = mark.dataset.sonicValue?.trim();

	return text ? Number(text) : NaN;
}

function scaleMark(original: ChildNode): ScaleMark | undefined {
	const mark = copyNode(original);
	if (!(mark instanceof HTMLElement || mark instanceof SVGElement)) return undefined;
	if (!Number.isFinite(scaleValue(mark))) return undefined;

	const isTick = mark.childElementCount === 0 && mark.textContent.trim() === '';

	mark.classList.add(isTick ? 'sonic-scale-tick' : 'sonic-scale-label');

	return mark;
}

export function bindScale(
	element: SonicValueElement,
	{ control, marks }: { control: HTMLElement; marks: HTMLElement },
	signal: AbortSignal,
): void {
	const { model } = linkValue(element);
	const render = (): void => {
		const { proportionOf } = model.mapping();

		for (const mark of marks.children) {
			if (!(mark instanceof HTMLElement || mark instanceof SVGElement)) continue;

			const at = String(proportionOf(scaleValue(mark)));

			if (mark.style.getPropertyValue('--_sonic-scale-at') !== at) {
				mark.style.setProperty('--_sonic-scale-at', at);
			}
		}
	};

	mirrorChildren(
		element,
		{
			control,
			copy: scaleMark,
			isCopied: isScaleMark,
			isPassed: isScaleLed,
			place: (copies) => {
				placeChildren(marks, copies);
				control.toggleAttribute('data-_sonic-scale', copies.length > 0);
				render();
			},
		},
		signal,
	);
	signal.addEventListener('abort', model.watch(render), { once: true });
}
