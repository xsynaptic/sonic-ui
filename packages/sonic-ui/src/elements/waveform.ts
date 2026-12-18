import type { LineTravel } from '#elements/value-drag.ts';
import type { WaveKeyword, WaveMarker } from '#elements/wave-element.ts';
import type { WaveTint } from '#elements/wave-tint-slot.ts';
import type { SurfaceComputed, SurfaceFrame } from '#lib/canvas-surface.ts';
import type { Drawn } from '#lib/frame-timeline.ts';
import type { Point } from '#lib/marker-band.ts';
import type { RiderLabel } from '#lib/marker-rider.ts';
import type { PeaksSource } from '#lib/peaks-source.ts';
import type { Milliseconds, PixelsPerSecond, Seconds } from '#lib/units.ts';
import type { EnvelopeCache } from '#lib/waveform-envelope.ts';
import type { AdjacentDrawn } from '#lib/waveform-scene.ts';
import type { WaveformTint, ZoomRange } from '#lib/waveform-tint.ts';
import type { ZoomGesture } from '#lib/zoom-gesture.ts';

import { entryInput } from '#elements/value-entry.ts';
import { SonicWaveElement } from '#elements/wave-element.ts';
import { lazyTinter } from '#elements/wave-tint-slot.ts';
import { frameTimeline, overlap } from '#lib/frame-timeline.ts';
import { queueLayout } from '#lib/layout-batch.ts';
import { isKind, writeKind } from '#lib/marker-band.ts';
import { createLabelRider } from '#lib/marker-rider.ts';
import { clamp } from '#lib/math.ts';
import { parseNumberList } from '#lib/number-list.ts';
import { createPeaksFeed } from '#lib/peaks-feed.ts';
import { requireChild, template } from '#lib/render.ts';
import { createTrackingClock } from '#lib/tracking-clock.ts';
import { createEnvelopeCache } from '#lib/waveform-envelope.ts';
import {
	paintWaveform,
	waveformColours,
	waveformKeywords,
	waveformLengths,
	waveformNumbers,
	waveformTimes,
} from '#lib/waveform-scene.ts';
import { bindZoom, bindZoomKeys, settleZoom, steppedZoom } from '#lib/zoom-gesture.ts';

declare global {
	interface HTMLElementEventMap {
		'sonic-zoom': Event;
	}

	interface HTMLElementTagNameMap {
		'sonic-waveform': SonicWaveform;
	}
}

type Colour = keyof typeof colours;

type Length = keyof typeof lengths;

type Numeric = keyof typeof numbers;

type Time = keyof typeof waveformTimes;

type ColourList = keyof typeof colourLists;

export type LabelRender = (marker: WaveMarker, element: HTMLElement) => void;

/** Every time is the adjacent wave's own, from 0 */
export interface AdjacentWave {
	durationSeconds: Seconds;
	markers?: ReadonlyArray<WaveMarker>;
	source?: PeaksSource;
}

type Side = 'next' | 'previous';

type PeaksFeed = ReturnType<typeof createPeaksFeed>;

interface AdjacentSide {
	envelopes: EnvelopeCache;
	feed: PeaksFeed;
	markers: Array<WaveMarker>;
	tint: ReturnType<typeof lazyWaveformTinter>;
	wave: AdjacentWave | undefined;
}

interface PlacedAdjacent extends Omit<AdjacentDrawn, 'tint'> {
	side: AdjacentSide;
}

const defaultZoom = 70;
const defaultZoomMin = 20;
const defaultZoomMax = 280;
const lineReachPx = 4;

const repaintAttributes = new Set(['hide-pending', 'zoom-max', 'zoom-min', 'zoom-steps']);

const colours = {
	...waveformColours,
	kind1: '--_sonic-waveform-kind-1',
	kind2: '--_sonic-waveform-kind-2',
	kind3: '--_sonic-waveform-kind-3',
	kind4: '--_sonic-waveform-kind-4',
	kind5: '--_sonic-waveform-kind-5',
	kind6: '--_sonic-waveform-kind-6',
	kind7: '--_sonic-waveform-kind-7',
	kind8: '--_sonic-waveform-kind-8',
	unlitSolid: '--_sonic-waveform-unlit-solid',
} as const;

const kindSlots = [
	'kind1',
	'kind2',
	'kind3',
	'kind4',
	'kind5',
	'kind6',
	'kind7',
	'kind8',
] as const satisfies ReadonlyArray<Colour>;

const colourLists = {
	adjacentTintPalette: '--_sonic-waveform-adjacent-tint-palette',
	tintPalette: '--_sonic-waveform-tint-palette',
} as const;

const keywords = {
	...waveformKeywords,
	tintDynamics: '--_sonic-waveform-tint-dynamics',
	tintHue: '--_sonic-waveform-tint-hue',
} as const;

const lengths = {
	...waveformLengths,
	labelInset: '--_sonic-waveform-label-inset',
	labelPark: '--_sonic-waveform-label-park',
} as const;

const numbers = {
	...waveformNumbers,
	labelFadeEnd: '--_sonic-waveform-label-fade-end',
	labelFadeStart: '--_sonic-waveform-label-fade-start',
} as const;

const renderWaveform = template(
	/* HTML */ `
		<div class="sonic-waveform" role="slider" tabindex="0">
			<canvas class="sonic-waveform-canvas" aria-hidden="true"></canvas>
			<div class="sonic-waveform-scrim" aria-hidden="true"></div>
			<div class="sonic-waveform-ghost" aria-hidden="true" hidden></div>
			<div class="sonic-waveform-playhead" aria-hidden="true"></div>
			<div class="sonic-waveform-label" aria-hidden="true" hidden></div>
			<div class="sonic-waveform-label" aria-hidden="true" hidden></div>
			<div class="sonic-waveform-readout" popover="manual">
				<span></span>
				${entryInput('sonic-waveform-entry')}
			</div>
		</div>
	`,
	HTMLDivElement,
);

function lazyWaveformTinter(localName: string) {
	return lazyTinter(pickWaveformTint, localName);
}

function pickWaveformTint(tint: WaveTint): WaveTint['waveform'] {
	return tint.waveform;
}

function placeLine(line: HTMLElement, at: number | undefined): void {
	const isHidden = at === undefined || at < 0 || at > 1;

	if (line.hidden !== isHidden) line.hidden = isHidden;
	if (isHidden) return;

	const translate = `${String(at * 100)}cqi`;

	if (line.style.getPropertyValue('translate') !== translate) {
		line.style.setProperty('translate', translate);
	}
}

export class SonicWaveform extends SonicWaveElement<Colour, Length, Numeric, Time, ColourList> {
	static override readonly observedAttributes = [
		...SonicWaveElement.observedAttributes,
		'hide-pending',
		'pending-delay',
		'playing',
		'playback-rate',
		'reduced-motion',
		'wheel-zoom',
		'zoom',
		'zoom-max',
		'zoom-min',
		'zoom-steps',
		'zoomable',
	];

	get hidePending(): boolean {
		return this.hasAttribute('hide-pending');
	}

	set hidePending(isHiding: boolean) {
		this.reflect('hide-pending', isHiding);
	}

	get nextWave(): AdjacentWave | undefined {
		return this.#adjacent.next.wave;
	}

	set nextWave(wave: AdjacentWave | undefined) {
		this.#setAdjacent('next', wave);
	}

	/** How long a span stays pending before its placeholder draws */
	get pendingDelay(): Milliseconds {
		return Math.max(0, this.numberAttribute('pending-delay', 0));
	}

	set pendingDelay(value: Milliseconds | undefined) {
		this.reflect('pending-delay', value);
	}

	get playbackRate(): number {
		const playbackRate = this.numberAttribute('playback-rate', 1);

		return playbackRate > 0 ? playbackRate : 1;
	}

	set playbackRate(value: number | undefined) {
		this.reflect('playback-rate', value);
	}

	get playing(): boolean {
		return this.hasAttribute('playing');
	}

	set playing(isPlaying: boolean) {
		this.reflect('playing', isPlaying);
	}

	get previousWave(): AdjacentWave | undefined {
		return this.#adjacent.previous.wave;
	}

	set previousWave(wave: AdjacentWave | undefined) {
		this.#setAdjacent('previous', wave);
	}

	/** Read every frame for the playback time, so the waveform scrolls smoother than writes to `value` arrive */
	get readTime(): (() => Seconds | undefined) | undefined {
		return this.#readTime;
	}

	set readTime(read: (() => Seconds | undefined) | undefined) {
		this.#readTime = read;
		this.render();
	}

	get reducedMotion(): 'page' | 'scroll' {
		return this.getAttribute('reduced-motion') === 'scroll' ? 'scroll' : 'page';
	}

	set reducedMotion(motion: 'page' | 'scroll' | undefined) {
		this.reflect('reduced-motion', motion);
	}

	get renderLabel(): LabelRender | undefined {
		return this.#renderLabel;
	}

	set renderLabel(render: LabelRender | undefined) {
		this.#renderLabel = render;
		if (this.isBound()) this.renderMarkers();
	}

	get source(): PeaksSource | undefined {
		return this.#source;
	}

	set source(source: PeaksSource | undefined) {
		this.#source = source;
		this.#bandsWrite = {};
		this.#feed.follow(source);
	}

	get wheelZoom(): boolean {
		return this.hasAttribute('wheel-zoom');
	}

	set wheelZoom(isWheelZoom: boolean) {
		this.reflect('wheel-zoom', isWheelZoom);
	}

	get zoom(): PixelsPerSecond {
		const zoom = this.numberAttribute('zoom', defaultZoom);

		return zoom > 0 ? zoom : defaultZoom;
	}

	set zoom(value: PixelsPerSecond | undefined) {
		this.reflect('zoom', value);
	}

	get zoomable(): boolean {
		return this.hasAttribute('zoomable');
	}

	set zoomable(isZoomable: boolean) {
		this.reflect('zoomable', isZoomable);
	}

	get zoomMax(): PixelsPerSecond {
		const fallback = this.zoomSteps?.at(-1) ?? defaultZoomMax;
		const zoomMax = this.numberAttribute('zoom-max', fallback);

		return Math.max(this.zoomMin, zoomMax > 0 ? zoomMax : fallback);
	}

	set zoomMax(value: PixelsPerSecond | undefined) {
		this.reflect('zoom-max', value);
	}

	get zoomMin(): PixelsPerSecond {
		const fallback = this.zoomSteps?.[0] ?? defaultZoomMin;
		const zoomMin = this.numberAttribute('zoom-min', fallback);

		return zoomMin > 0 ? zoomMin : fallback;
	}

	set zoomMin(value: PixelsPerSecond | undefined) {
		this.reflect('zoom-min', value);
	}

	get zoomSteps(): Array<PixelsPerSecond> | undefined {
		return parseNumberList(this.getAttribute('zoom-steps'))?.filter((step) => step > 0);
	}

	set zoomSteps(steps: Array<PixelsPerSecond> | undefined) {
		this.reflect('zoom-steps', steps?.join(' '));
	}

	protected override readonly control = renderWaveform();

	protected readonly canvas = requireChild(
		this.control,
		'.sonic-waveform-canvas',
		HTMLCanvasElement,
	);

	protected override readonly sheet = 'waveform.css';

	protected readonly surfaceSpec = {
		colourLists,
		colours,
		keywords,
		lengths,
		numbers,
		sizeProperty: '--_sonic-waveform-size',
		times: waveformTimes,
	} as const;

	readonly #adjacent: Record<Side, AdjacentSide> = {
		next: this.#adjacentSide(),
		previous: this.#adjacentSide(),
	};

	#bandsWrite = {};

	readonly #clock = createTrackingClock();

	#drawn: (Drawn & { zoom: PixelsPerSecond }) | undefined;

	readonly #envelopes = createEnvelopeCache();

	readonly #feed = createPeaksFeed(() => {
		this.#peaksLanded();
	});

	readonly #ghost = requireChild(this.control, '.sonic-waveform-ghost', HTMLDivElement);

	#grabbed: Drawn | undefined;

	#kindColours = new Map<string, string>();

	#paintedKey = '';

	readonly #playhead = requireChild(this.control, '.sonic-waveform-playhead', HTMLDivElement);

	#readTime: (() => number | undefined) | undefined;

	#renderLabel: LabelRender | undefined;

	readonly #rider = createLabelRider(this.control, {
		className: 'sonic-waveform-label',
		colourProperty: '--_sonic-waveform-marker',
	});

	#source: PeaksSource | undefined;

	readonly #tinter = lazyWaveformTinter(this.localName);

	#zoomGesture: undefined | ZoomGesture;

	override attributeChangedCallback(name: string): void {
		super.attributeChangedCallback(name);
		if (name === 'zoomable') this.#zoomGesture?.sync();
		else if (repaintAttributes.has(name)) this.surface()?.invalidate();
	}

	canStepZoom(steps: number): boolean {
		return this.#steppedZoom(steps) !== undefined;
	}

	/** Viewport x of a time as last drawn; not clamped to the window */
	clientXOf(value: Seconds): number {
		const { left, width } = this.canvas.getBoundingClientRect();

		return left + this.#drawnX(value, width);
	}

	override connectedCallback(): void {
		this.upgradeProperties(
			'hidePending',
			'nextWave',
			'pendingDelay',
			'playing',
			'playbackRate',
			'previousWave',
			'readTime',
			'reducedMotion',
			'renderLabel',
			'source',
			'wheelZoom',
			'zoom',
			'zoomable',
			'zoomMax',
			'zoomMin',
			'zoomSteps',
		);
		super.connectedCallback();
	}

	stepZoom(steps: number): void {
		const next = this.#steppedZoom(steps);

		if (next !== undefined) this.#zoomTo(next);
	}

	/** The time at a viewport x as last drawn */
	valueFromPoint(clientX: number, _clientY: number): Seconds {
		const { left, width } = this.canvas.getBoundingClientRect();
		const { startSeconds, zoom } = this.#drawnWindow(width);

		return clamp(startSeconds + (clientX - left) / zoom, ...this.mapping().bounds);
	}

	protected override connect(signal: AbortSignal): void {
		super.connect(signal);

		const zoomTarget = {
			claim: () => {
				this.presses()?.abandon();
			},
			isDisabled: () => this.isDisabled(),
			isWheelZoom: () => this.wheelZoom,
			isZoomable: () => this.zoomable,
			stepZoom: (steps: number) => {
				this.stepZoom(steps);
			},
			zoom: () => this.zoom,
			zoomTo: (target: number) => {
				this.#zoomTo(target);
			},
		};

		this.#zoomGesture = bindZoom(this.control, zoomTarget, signal);
		this.bindGestures(signal, () => this.#grab());
		// After the value keys, which stand down once a key is taken
		bindZoomKeys(this.control, zoomTarget, signal);
		if (!('fonts' in document)) return;

		document.fonts.addEventListener(
			'loadingdone',
			() => {
				this.renderMarkers();
			},
			{ signal },
		);
	}

	protected draw(): void {
		const surface = this.surface();

		surface?.requestFrame();
		// No frame follows the position out of view, or before the first one paints
		if (surface?.isVisible === false || !this.#drawn) this.showCurrentMarker(this.#sourceSeconds());
	}

	protected isEmpty(): boolean {
		const samples = this.#source?.peaks?.samples;

		return !samples || samples.length === 0;
	}

	// The canvas paints a region as its start line alone
	protected markersInReach({ x }: Point, widthPx: number): Array<number> {
		return this.markerList()
			.map(({ start }, index) => ({
				distance: Math.abs(this.#drawnX(start, widthPx) - x),
				index,
			}))
			.filter(({ distance }) => distance <= lineReachPx)
			.toSorted((first, second) => first.distance - second.distance)
			.map(({ index }) => index);
	}

	protected paint(
		context: CanvasRenderingContext2D,
		{
			computed,
			frameMs,
			isDirty,
			isRebuilt,
			size,
		}: SurfaceFrame<Colour, Length, Numeric, Time, WaveKeyword, ColourList>,
	): void {
		const held = this.#held();
		const isPaged = computed.isReducedMotion && this.reducedMotion === 'page';
		const pending = this.#due(this.#feed);
		const range = this.#range();
		const adjacent = this.#placedAdjacent(range);
		const timeline = frameTimeline({
			adjacentPending: adjacent.flatMap((placed) => this.#dueAdjacentPending(placed)),
			clockSeconds: this.#clock.read(frameMs, {
				isPlaying: this.playing,
				playbackRate: this.playbackRate,
				seconds: this.#sourceSeconds(),
			}),
			frameMs,
			...(held ? { held } : {}),
			isPaged,
			isPlaying: this.playing,
			isStill: computed.isReducedMotion,
			pending,
			range,
			size,
			zoom: this.zoom,
		});
		const { seconds, view } = timeline;

		this.#drawn = { seconds, startSeconds: view.startSeconds, zoom: this.zoom };
		placeLine(this.#playhead, timeline.playheadAt);
		placeLine(this.#ghost, timeline.ghostAt);
		this.showCurrentMarker(seconds);
		this.toggleState('pending', view.pending.length > 0);
		this.#rider.place({
			fadeEnd: computed.numbers.labelFadeEnd,
			fadeStart: computed.numbers.labelFadeStart,
			insetPx: computed.lengths.labelInset,
			isPaged,
			parkPx: computed.lengths.labelPark,
			playheadSeconds: seconds,
			startSeconds: view.startSeconds,
			widthPx: view.width / view.dpr,
			windowSeconds: view.width / view.pixelsPerSecond,
		});
		if (isDirty || timeline.paintKey !== this.#paintedKey) {
			this.#paintedKey = timeline.paintKey;
			this.#paintScene(context, { computed, isDirty, isRebuilt }, [timeline, adjacent, range]);
		}
		if (timeline.isMoving) this.surface()?.requestFrame();
	}

	protected override renderMarkers(): void {
		this.#writeKindSlots();
		queueLayout(this, () => this.#rider.measure(this.#riderLabels()));
		this.surface()?.rebuild();
	}

	protected override scrubChanged(): void {
		const isScrubbing = this.scrubState().from !== undefined;

		this.#grabbed = isScrubbing ? (this.#grabbed ?? this.#lastDrawn()) : undefined;
		super.scrubChanged();
	}

	#adjacentSide(): AdjacentSide {
		return {
			envelopes: createEnvelopeCache(),
			feed: createPeaksFeed(() => {
				this.surface()?.invalidate();
			}),
			markers: [],
			tint: lazyWaveformTinter(this.localName),
			wave: undefined,
		};
	}

	#adjacentTint(
		computed: SurfaceComputed<Colour, Length, Numeric, Time, WaveKeyword, ColourList>,
		side: AdjacentSide,
	): undefined | WaveformTint {
		const { wave } = side;
		if (!wave) return undefined;

		return side.tint(
			{
				bands: wave.source?.bands,
				bandsWrite: wave,
				computed,
				palette: computed.colourLists.adjacentTintPalette,
				peaks: wave.source?.peaks,
				range: this.#zoomRange(),
			},
			computed.keywords,
		);
	}

	#askPeaks(
		{ reach, wanted }: { reach: [number, number]; wanted?: [number, number] },
		adjacent: ReadonlyArray<PlacedAdjacent>,
	): void {
		this.#feed.ask(wanted);
		for (const placed of adjacent) askAdjacent(placed, reach);
	}

	#clearEnvelopes(): void {
		this.#envelopes.clear();
		this.#adjacent.previous.envelopes.clear();
		this.#adjacent.next.envelopes.clear();
	}

	#drawnWindow(widthPx: number): { startSeconds: Seconds; zoom: PixelsPerSecond } {
		const zoom = this.#drawn?.zoom ?? this.zoom;

		return { startSeconds: this.#drawn?.startSeconds ?? this.value - widthPx / zoom / 2, zoom };
	}

	#drawnX(value: Seconds, widthPx: number): number {
		const { startSeconds, zoom } = this.#drawnWindow(widthPx);

		return (clamp(value, ...this.mapping().bounds) - startSeconds) * zoom;
	}

	#due(feed: PeaksFeed): Array<[number, number]> {
		if (this.hidePending) return [];

		const { isWaiting, spans } = feed.due(this.pendingDelay);

		if (isWaiting) this.surface()?.requestFrame();

		return spans;
	}

	#dueAdjacentPending({ offset, side, span }: PlacedAdjacent): Array<[number, number]> {
		return this.#due(side.feed).flatMap(([start, end]) => {
			const inSpan = overlap([start + offset, end + offset], span);

			return inSpan ? [inSpan] : [];
		});
	}

	#grab(): LineTravel | undefined {
		if (this.#zoomGesture?.isPinching() === true) return undefined;

		const drawn = this.#lastDrawn();

		this.#grabbed = drawn;

		const mapping = this.mapping();
		const [low, high] = mapping.bounds;

		return {
			fromProportion: mapping.proportionOf(drawn.seconds),
			isKeptOnCancel: true,
			position: (event) => -event.clientX,
			travelPx: Math.max(1, (high - low) * this.zoom),
		};
	}

	#held(): undefined | { grabbed: Drawn; seconds: number } {
		const grabbed = this.#grabbed;
		const { from } = this.scrubState();
		if (!grabbed || from === undefined) return undefined;

		return { grabbed, seconds: this.value === from ? grabbed.seconds : this.value };
	}

	#kinds(): Array<string> {
		const adjacent = [this.#adjacent.previous, this.#adjacent.next].flatMap(
			({ markers }) => markers,
		);

		return [
			...new Set(
				[...this.markerList(), ...adjacent].flatMap(({ kind }) => (isKind(kind) ? [kind] : [])),
			),
		];
	}

	#lastDrawn(): Drawn {
		return this.#drawn ?? { seconds: this.value, startSeconds: this.value };
	}

	#paintScene(
		context: CanvasRenderingContext2D,
		{
			computed,
			isDirty,
			isRebuilt,
		}: Pick<
			SurfaceFrame<Colour, Length, Numeric, Time, WaveKeyword, ColourList>,
			'computed' | 'isDirty' | 'isRebuilt'
		>,
		[timeline, adjacent, range]: [
			ReturnType<typeof frameTimeline>,
			Array<PlacedAdjacent>,
			[number, number],
		],
	): void {
		if (isRebuilt) this.#kindColours = this.#readKindColours(computed.colours);
		// An in-place peaks change is signalled only by a dirty frame
		if (isDirty) this.#clearEnvelopes();
		paintWaveform(
			context,
			{
				...timeline.view,
				colours: computed.colours,
				keywords: computed.keywords,
				lengths: computed.lengths,
				numbers: computed.numbers,
				times: computed.times,
				widestZoom: this.zoomable ? this.zoomMin : this.zoom,
			},
			{
				adjacent: adjacent.map((placed) => ({
					...placed,
					tint: this.#adjacentTint(computed, placed.side),
				})),
				envelopes: this.#envelopes,
				kindColours: this.#kindColours,
				markers: this.markerList(),
				peaks: this.#source?.peaks,
				range,
				tint: this.#tint(computed),
			},
		);
		this.#askPeaks(timeline, adjacent);
	}

	#peaksLanded(): void {
		this.renderEmpty();
		this.surface()?.invalidate();
	}

	#placedAdjacent([low, high]: [number, number]): Array<PlacedAdjacent> {
		const placed: Array<PlacedAdjacent> = [];
		const { next, previous } = this.#adjacent;

		if (previous.wave) {
			placed.push(placedSide(previous, previous.wave, low - previous.wave.durationSeconds));
		}
		if (next.wave) placed.push(placedSide(next, next.wave, high));

		return placed;
	}

	#probeKinds(kinds: ReadonlyArray<string>): Array<string> {
		if (kinds.length === 0) return [];

		const probes = kinds.map((kind) => {
			const probe = document.createElement('div');

			probe.className = 'sonic-waveform-label';
			writeKind(probe, kind, '--_sonic-waveform-marker');

			return probe;
		});

		this.control.append(...probes);

		const read = probes.map((probe) => getComputedStyle(probe).color);

		for (const probe of probes) probe.remove();

		return read;
	}

	#range(): [Seconds, Seconds] {
		return [this.min, Math.max(this.min, this.max)];
	}

	#readKindColours(read: Record<Colour, string>): Map<string, string> {
		const kinds = this.#kinds();
		const probed = this.#probeKinds(kinds.slice(kindSlots.length));

		return new Map(
			kinds.map((kind, index) => {
				const slot = kindSlots[index];

				return [kind, slot ? read[slot] : (probed[index - kindSlots.length] ?? '')];
			}),
		);
	}

	#riderLabels(): Array<Omit<RiderLabel, 'widthPx'>> {
		const render = this.#renderLabel;
		const markers = [
			...this.markerList(),
			...this.#placedAdjacent(this.#range()).flatMap(({ offset, side }) =>
				side.markers.map((marker) => ({ ...marker, start: marker.start + offset })),
			),
		];

		return markers.flatMap((marker) =>
			marker.label === undefined || marker.label === ''
				? []
				: [
						{
							isDimmed: marker.dimmed === true,
							...(marker.kind === undefined ? {} : { kind: marker.kind }),
							start: marker.start,
							text: marker.label,
							...(render
								? {
										write: (element: HTMLElement) => {
											render(marker, element);
										},
									}
								: {}),
						},
					],
		);
	}

	#setAdjacent(sideName: Side, wave: AdjacentWave | undefined): void {
		const side = this.#adjacent[sideName];
		const labelsBefore = labelsKey(side);

		writeSide(side, wave);
		if (this.isBound() && labelsKey(side) !== labelsBefore) this.renderMarkers();
	}

	#sourceSeconds(): number {
		return this.#readTime?.() ?? this.scrubState().played;
	}

	#steppedZoom(steps: number): PixelsPerSecond | undefined {
		return steppedZoom(this.zoom, steps, {
			bounds: [this.zoomMin, this.zoomMax],
			levels: this.zoomSteps,
		});
	}

	#tint(
		computed: SurfaceComputed<Colour, Length, Numeric, Time, WaveKeyword, ColourList>,
	): undefined | WaveformTint {
		return this.#tinter(
			{
				bands: this.#source?.bands,
				bandsWrite: this.#bandsWrite,
				computed,
				palette: computed.colourLists.tintPalette,
				peaks: this.#source?.peaks,
				range: this.#zoomRange(),
			},
			computed.keywords,
		);
	}

	#writeKindSlots(): void {
		const kinds = this.#kinds();
		const { style } = this.canvas;

		for (const [index, slot] of kindSlots.entries()) {
			const kind = kinds[index];

			if (kind === undefined) {
				style.removeProperty(colours[slot]);
				continue;
			}
			style.setProperty(
				colours[slot],
				`var(--_sonic-waveform-kind-override, var(--sonic-marker-${kind}, var(--_sonic-waveform-marker)))`,
			);
		}
	}

	#zoomRange(): ZoomRange {
		return { max: this.zoomMax, min: this.zoomMin, zoom: this.zoom };
	}

	#zoomTo(target: number): void {
		const next = settleZoom(target, [this.zoomMin, this.zoomMax]);
		if (next === this.zoom) return;

		this.zoom = next;
		this.dispatchEvent(new Event('sonic-zoom', { bubbles: true }));
	}
}

function askAdjacent({ offset, side, span }: PlacedAdjacent, reach: [number, number]): void {
	const wanted = overlap(reach, span);

	side.feed.ask(wanted && [wanted[0] - offset, wanted[1] - offset]);
}

// A previous wave's labels sit at min less its duration
function labelsKey({ markers, wave }: AdjacentSide): string {
	return `${String(wave?.durationSeconds)}:${JSON.stringify(markers)}`;
}

function markersWithin({ durationSeconds, markers = [] }: AdjacentWave): Array<WaveMarker> {
	return markers
		.filter(({ start }) => start >= 0 && start <= durationSeconds)
		.toSorted((first, second) => first.start - second.start);
}

function placedSide(side: AdjacentSide, wave: AdjacentWave, offset: Seconds): PlacedAdjacent {
	return {
		envelopes: side.envelopes,
		markers: side.markers,
		offset,
		peaks: wave.source?.peaks,
		side,
		span: [offset, offset + wave.durationSeconds],
	};
}

function writeSide(side: AdjacentSide, wave: AdjacentWave | undefined): void {
	side.wave = wave;
	side.markers = wave ? markersWithin(wave) : [];
	side.feed.follow(wave?.source);
}
