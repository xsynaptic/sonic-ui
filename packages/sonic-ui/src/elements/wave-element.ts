import type { ValueNotation } from '#elements/value-element.ts';
import type { Surface, SurfaceComputed, SurfaceFrame } from '#lib/canvas-surface.ts';
import type { BoxProbe } from '#lib/check-styles.ts';
import type { Point } from '#lib/marker-band.ts';
import type { Rgb } from '#lib/oklch.ts';
import type { Seconds } from '#lib/units.ts';
import type { TintCell, TintPalette } from '#lib/wave-tint.ts';

import { SonicValueElement } from '#elements/value-element.ts';
import { bindControlSurface } from '#lib/canvas-surface.ts';
import { formatClock, parseClock } from '#lib/clock.ts';
import { oklchOf } from '#lib/oklch.ts';
import { spokenDuration } from '#lib/spoken-duration.ts';
import { parseTintDynamics, parseTintHue, tintCellOf } from '#lib/wave-tint.ts';

declare const __DEV__: boolean;

declare global {
	interface HTMLElementEventMap {
		'sonic-marker': Event;
	}
}

export interface WaveMarker {
	// Open to a consumer's own keys, which `renderLabel` draws from
	[key: string]: unknown;
	dimmed?: boolean;
	/** Makes the marker a region */
	end?: Seconds;
	/** Lowercase letters, digits and hyphens; colours the marker through `--sonic-marker-<kind>` */
	kind?: string;
	label?: string;
	start: Seconds;
}

export type TintKeyword = 'tintDynamics' | 'tintHue';

type ReadPalette = Pick<TintPalette, 'stops' | 'surfaceLightness'>;

interface ReadyTint<Ready> {
	canvas: CanvasRenderingContext2D;
	palette: ReadPalette;
	ready: Ready;
}

// Painting a pixel is the only reliable way to turn any CSS colour syntax into channels
export function paintedChannels(
	strip: CanvasRenderingContext2D,
	...colours: Array<string>
): Rgb | undefined {
	strip.clearRect(0, 0, 1, 1);
	for (const colour of colours) {
		strip.fillStyle = colour;
		strip.fillRect(0, 0, 1, 1);
	}

	const [red = 0, green = 0, blue = 0, alpha = 0] = strip.getImageData(0, 0, 1, 1).data;

	return alpha === 0 ? undefined : [red, green, blue];
}

function markerKey(marker: undefined | WaveMarker): string {
	return marker ? [marker.start, marker.end, marker.kind, marker.label].join('|') : '';
}

export abstract class SonicWaveElement<
	Colour extends string,
	Length extends string = never,
	Numeric extends string = never,
	Time extends string = never,
> extends SonicValueElement {
	static override readonly observedAttributes = [...SonicValueElement.observedAttributes, 'fill'];

	get currentMarker(): undefined | WaveMarker {
		return this.#current ? { ...this.#current } : undefined;
	}

	get fill(): boolean {
		return this.hasAttribute('fill');
	}

	set fill(isFilling: boolean) {
		this.reflect('fill', isFilling);
	}

	get markers(): Array<WaveMarker> {
		return this.#markers.map((marker) => ({ ...marker }));
	}

	set markers(list: Iterable<WaveMarker> | undefined) {
		this.#markers = [...(list ?? [])]
			.filter((marker) => Number.isFinite(marker.start))
			.map((marker) => ({ ...marker }))
			.toSorted((first, second) => first.start - second.start);
		this.#inRange = undefined;
		if (!this.isBound()) return;

		this.renderMarkers();
		this.render();
	}

	protected override readonly boxProbe: BoxProbe = {
		property: 'margin-bottom',
		selector: '[popover]',
	};

	protected abstract readonly canvas: HTMLCanvasElement;

	protected abstract readonly colours: Record<Colour, `--_sonic-${string}`>;

	protected abstract readonly keywords: Record<TintKeyword, `--_sonic-${string}`>;

	protected abstract readonly lengths: Record<Length, `--_sonic-${string}`>;

	protected override readonly notation: ValueNotation = {
		format: formatClock,
		parse: parseClock,
		speak: (seconds) => spokenDuration(seconds, this.closest<HTMLElement>('[lang]')?.lang),
	};

	protected abstract readonly numbers: Record<Numeric, `--_sonic-${string}`>;

	protected abstract readonly paletteProperty: `--_sonic-${string}`;

	protected abstract override readonly sheet: string;

	protected abstract readonly sizeProperty: `--_sonic-${string}`;

	protected abstract readonly times: Record<Time, `--_sonic-${string}`>;

	#current: undefined | WaveMarker;

	#inRange: undefined | { high: number; list: Array<WaveMarker>; low: number };

	#markers: Array<WaveMarker> = [];

	#palette: undefined | { key: string; palette: ReadPalette };

	#surface: Surface | undefined;

	#tintCanvas: CanvasRenderingContext2D | undefined;

	readonly #warned = new WeakSet<object>();

	override attributeChangedCallback(name: string): void {
		super.attributeChangedCallback(name);
		if (name === 'fill') this.#surface?.setFill(this.fill);
	}

	abstract clientXOf(value: Seconds): number;

	override connectedCallback(): void {
		this.upgradeProperties('fill', 'markers');
		super.connectedCallback();
	}

	/** Copies; none outside the canvas */
	markersFromPoint(clientX: number, clientY: number): Array<WaveMarker> {
		const box = this.canvas.getBoundingClientRect();
		const isInside =
			clientX >= box.left && clientX <= box.right && clientY >= box.top && clientY <= box.bottom;
		if (!isInside) return [];

		return this.markersInReach({ x: clientX - box.left, y: clientY - box.top }, box.width).flatMap(
			(index) => {
				const marker = this.markerList()[index];

				return marker ? [{ ...marker }] : [];
			},
		);
	}

	repaint(): void {
		this.renderMarkers();
		this.#surface?.rebuild();
	}

	/** The time at a viewport x, clamped to the bounds and not snapped to the step */
	abstract valueFromPoint(clientX: number, clientY: number): Seconds;

	protected connect(signal: AbortSignal): void {
		const control = this.control;

		this.keepControl(signal);
		this.renderEmpty();
		this.#surface = bindControlSurface({
			canvas: this.canvas,
			colourList: this.paletteProperty,
			colours: this.colours,
			control,
			fill: this.fill,
			keywords: this.keywords,
			lengths: this.lengths,
			numbers: this.numbers,
			paint: (context, frame) => {
				this.paint(context, frame);
			},
			resize: () => {
				this.renderMarkers();
			},
			signal,
			sizeProperty: this.sizeProperty,
			times: this.times,
		});
		this.render();
	}

	protected abstract isEmpty(): boolean;

	protected markerList(): ReadonlyArray<WaveMarker> {
		const [low, high] = this.mapping().bounds;
		if (this.#inRange?.low !== low || this.#inRange.high !== high) {
			const kept = this.#markers.filter(({ start }) => start >= low && start <= high);

			// The wavestrip keeps its marker parts while the array is the same
			this.#inRange = {
				high,
				list: kept.length === this.#markers.length ? this.#markers : kept,
				low,
			};
		}

		return this.#inRange.list;
	}

	protected markerProportions(): Array<[number, number]> {
		const mapping = this.mapping();

		return this.markerList().map(({ end, start }) => {
			const at = mapping.proportionOf(start);
			const to = end === undefined ? at : mapping.proportionOf(end);

			return [Math.min(at, to), Math.max(at, to)];
		});
	}

	protected abstract markersInReach(point: Point, widthPx: number): Array<number>;

	protected abstract paint(
		context: CanvasRenderingContext2D,
		frame: SurfaceFrame<Colour, Length, Numeric, Time, TintKeyword>,
	): void;

	protected override proportionsChanged(): void {
		this.renderMarkers();
	}

	/** Returns nothing until the tint has its data, and warns once for each data object whose reference is missing */
	protected readyTint<Ready extends { isReady: true }, Missing extends string>(
		computed: SurfaceComputed<'unlitSolid', never, 'tintOff', never, TintKeyword>,
		readinessOf: (cell: TintCell) => Ready | { isReady: false; missing: Missing | undefined },
		sourceOf: Record<Missing, object | undefined>,
	): ReadyTint<Ready> | undefined {
		if (computed.numbers.tintOff > 0) return undefined;

		const { keywords } = computed;
		const cell = tintCellOf(
			parseTintHue(keywords.tintHue),
			parseTintDynamics(keywords.tintDynamics),
		);
		if (!cell) return undefined;

		const readiness = readinessOf(cell);
		if (!readiness.isReady) {
			if (readiness.missing) this.#warnTint(readiness.missing, sourceOf[readiness.missing]);

			return undefined;
		}

		if (!this.#tintCanvas) {
			this.#tintCanvas =
				document.createElement('canvas').getContext('2d', { willReadFrequently: true }) ??
				undefined;
		}
		if (!this.#tintCanvas) return undefined;

		return {
			canvas: this.#tintCanvas,
			palette: this.#tintPalette(this.#tintCanvas, [
				computed.colourList,
				computed.colours.unlitSolid,
			]),
			ready: readiness,
		};
	}

	protected renderEmpty(): void {
		this.toggleState('empty', this.isEmpty());
	}

	protected abstract renderMarkers(): void;

	protected override scrubChanged(): void {
		this.render();
	}

	protected showCurrentMarker(seconds: number): void {
		const current = this.markerList().findLast((marker) => marker.start <= seconds);
		if (markerKey(current) === markerKey(this.#current)) return;

		this.#current = current;
		this.dispatchEvent(new Event('sonic-marker', { bubbles: true }));
	}

	protected surface(): Surface | undefined {
		return this.#surface;
	}

	#tintPalette(
		strip: CanvasRenderingContext2D,
		[stops, unlitSolid]: [ReadonlyArray<string>, string],
	): ReadPalette {
		const key = [...stops, unlitSolid].join('|');
		if (this.#palette?.key === key) return this.#palette.palette;

		strip.canvas.height = 1;

		const surface = paintedChannels(strip, unlitSolid);
		const palette = {
			stops: stops.flatMap((colour) => {
				const channels = paintedChannels(strip, colour);

				return channels ? [oklchOf(channels)] : [];
			}),
			surfaceLightness: surface ? oklchOf(surface).lightness : 0,
		};

		this.#palette = { key, palette };

		return palette;
	}

	#warnTint(missing: string, source: object | undefined): void {
		if (!__DEV__ || !source) return;
		if (this.#warned.has(source)) return;

		this.#warned.add(source);
		console.warn(`<${this.localName}> draws untinted until \`${missing}\` is set`);
	}
}
