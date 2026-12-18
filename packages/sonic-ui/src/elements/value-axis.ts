import type { ValueMapping, ValueSpec } from '#lib/value-mapping.ts';
import type { ValueModel } from '#lib/value-model.ts';

import { trimFloat } from '#lib/math.ts';
import { numberAttribute } from '#lib/number-attribute.ts';
import { createValueModel } from '#lib/value-model.ts';
import { writeAttribute } from '#lib/write-attribute.ts';

type AxisPrefix = '' | 'x-' | 'y-';

type ValueName = 'value' | 'x' | 'y';

type Speak = (value: number) => string;

interface AxisOptions {
	isWrapping?: () => boolean;
	speak: () => Speak | undefined;
	stops?: () => Partial<Pick<ValueSpec, 'detent' | 'isNotched' | 'positions'>>;
}

interface Spoken {
	now: number;
	text: string | undefined;
}

type ValueRange = Pick<ValueSpec, 'max' | 'midpoint' | 'min' | 'step' | 'taper'>;

export interface ValueAxis {
	attributeValue: () => number;
	default: () => number | undefined;
	detent: () => number | undefined;
	keyTarget: (key: string, from?: number) => number | undefined;
	readonly model: ValueModel;
	range: () => ValueRange;
	spoken: () => Spoken;
}

interface SliderAria {
	bounds: ValueMapping['bounds'];
	isDisabled: boolean;
	isHidden?: boolean;
	orientation?: 'horizontal' | 'vertical' | undefined;
	spoken: Spoken;
	tabStop: '0' | '-1';
}

export function axisAttributes(prefix: AxisPrefix): Array<string> {
	return ['default', 'key-step', 'max', 'midpoint', 'min', 'spoken-step', 'step', 'taper'].map(
		(name) => `${prefix}${name}`,
	);
}

export function valueAxis(
	element: HTMLElement,
	valueName: ValueName,
	{ isWrapping, speak, stops }: AxisOptions,
): ValueAxis {
	const prefix: AxisPrefix = valueName === 'value' ? '' : `${valueName}-`;
	const read = (name: string): number | undefined => numberAttribute(element, `${prefix}${name}`);
	const range = (): ValueRange => {
		const midpoint = read('midpoint');

		return {
			max: read('max') ?? 100,
			...(midpoint === undefined ? {} : { midpoint }),
			min: read('min') ?? 0,
			step: read('step') ?? 1,
			taper: element.getAttribute(`${prefix}taper`) === 'log' ? 'log' : 'linear',
		};
	};
	const model = createValueModel(() => ({
		isNotched: false,
		...stops?.(),
		isWrapping: isWrapping?.() === true,
		...range(),
	}));
	let said: (Spoken & { format: Speak | undefined }) | undefined;

	const spokenNow = (): number => {
		const step = read('spoken-step') ?? 0;

		return step > 0 ? trimFloat(Math.round(model.value / step) * step) : model.value;
	};

	return {
		attributeValue: () => numberAttribute(element, valueName) ?? range().min,
		default: () => read('default'),
		detent: () => stops?.().detent,
		keyTarget: (key, from = model.value) => model.mapping().keyTarget(key, from, read('key-step')),
		model,
		range,
		spoken: () => {
			const format = speak();
			const now = spokenNow();

			if (said?.format !== format || said?.now !== now) said = { format, now, text: format?.(now) };

			return said;
		},
	};
}

export function writeSliderAria(
	part: HTMLElement,
	{ bounds, isDisabled, isHidden, orientation, spoken, tabStop }: SliderAria,
): void {
	const [low, high] = bounds;

	writeAttribute(part, 'aria-valuemin', String(low));
	writeAttribute(part, 'aria-valuemax', String(high));
	writeAttribute(part, 'aria-valuenow', String(spoken.now));
	writeAttribute(part, 'aria-valuetext', spoken.text);
	writeAttribute(part, 'aria-orientation', orientation);
	writeAttribute(part, 'aria-hidden', isHidden === true ? 'true' : undefined);
	writeAttribute(part, 'aria-disabled', isDisabled ? 'true' : undefined);
	writeAttribute(part, 'tabindex', isDisabled ? undefined : tabStop);
}
