import type { View } from '#lib/frame-timeline.ts';
import type { TintSettings, TintSources, TintStrip } from '#lib/waveform-bands.ts';
import type { WaveformPeaks } from '#lib/waveform-buckets.ts';

import { isKind } from '#lib/marker-band.ts';
import { clamp } from '#lib/math.ts';
import { tintStrip } from '#lib/waveform-bands.ts';
import { waveformBuckets } from '#lib/waveform-buckets.ts';

type Colour = keyof typeof waveformColours;

type Numeric = keyof typeof waveformNumbers;

type Time = keyof typeof waveformTimes;

interface Scene extends View {
	colours: Record<Colour, string>;
	numbers: Record<Numeric, number>;
	times: Record<Time, ReadonlyArray<number>>;
}

export interface WaveformTint {
	settings: TintSettings;
	sources: TintSources;
	strip: CanvasRenderingContext2D;
}

interface Envelope {
	body: Path2D | undefined;
	wave: Path2D;
}

type MarkerLine = Readonly<{ dimmed?: boolean; kind?: string; start: number }>;

export interface AdjacentDrawn {
	markers: ReadonlyArray<MarkerLine>;
	offset: number;
	peaks: undefined | WaveformPeaks;
	span: [number, number];
}

interface Drawn {
	adjacent: ReadonlyArray<AdjacentDrawn>;
	kindColours: ReadonlyMap<string, string>;
	markers: ReadonlyArray<MarkerLine>;
	peaks: undefined | WaveformPeaks;
	range: [number, number];
	tint: undefined | WaveformTint;
}

export const waveformColours = {
	adjacentBase: '--_sonic-waveform-adjacent-base',
	adjacentPeaks: '--_sonic-waveform-adjacent-peaks',
	base: '--_sonic-waveform-base',
	ends: '--_sonic-waveform-ends',
	grid: '--_sonic-waveform-grid',
	marker: '--_sonic-waveform-marker',
	peaks: '--_sonic-waveform-peaks',
	placeholder: '--_sonic-waveform-placeholder',
	shade: '--_sonic-waveform-shade',
	shadeClear: '--_sonic-waveform-shade-clear',
} as const;

export const waveformNumbers = {
	adjacentOpacity: '--_sonic-waveform-adjacent-opacity',
	edgeShade: '--_sonic-waveform-edge-shade',
	outlineCurve: '--_sonic-waveform-outline-curve',
	peaksDepth: '--_sonic-waveform-peaks-depth',
	tintHardness: '--_sonic-waveform-tint-hardness',
	tintOff: '--_sonic-waveform-tint-off',
	tintOnsetEdge: '--_sonic-waveform-tint-onset-edge',
	tintSensitivity: '--_sonic-waveform-tint-sensitivity',
	tintSteps: '--_sonic-waveform-tint-steps',
} as const;

export const waveformTimes = {
	peaksSpread: '--_sonic-waveform-peaks-spread',
	tintSmoothing: '--_sonic-waveform-tint-smoothing',
} as const;

const amplitudeMargin = 0.94;
const pastTheWave = 2;

const hatchPitchPx = 8;
const placeholderWavelengthPx = 48;
const placeholderAmplitude = 0.2;

function paintHatch(
	context: CanvasRenderingContext2D,
	scene: Scene,
	[from, to]: [number, number],
): void {
	if (to <= from) return;

	const { dpr, height } = scene;
	const pitch = Math.max(2, Math.round(hatchPitchPx * dpr));
	const offset = scene.startSeconds * scene.pixelsPerSecond;

	context.save();
	context.beginPath();
	context.rect(from, 0, to - from, height);
	context.clip();
	context.beginPath();
	for (let x = Math.floor((from - height + offset) / pitch) * pitch - offset; x < to; x += pitch) {
		context.moveTo(x, height);
		context.lineTo(x + height, 0);
	}
	context.lineWidth = Math.max(1, Math.round(dpr));
	context.strokeStyle = scene.colours.ends;
	context.stroke();
	context.restore();
}

function paintPlaceholders(
	context: CanvasRenderingContext2D,
	scene: Scene,
	pending: ReadonlyArray<[number, number]>,
): void {
	if (pending.length === 0) return;

	const { dpr, height, pixelsPerSecond, startSeconds } = scene;
	const wavelength = placeholderWavelengthPx * dpr;
	const center = height / 2;
	const origin = startSeconds * pixelsPerSecond;
	const waveY = (x: number): number =>
		center -
		Math.sin(((x + origin) / wavelength + scene.phase) * 2 * Math.PI) *
			center *
			placeholderAmplitude;

	context.beginPath();
	for (const [from, to] of pending) {
		const opening = (from - startSeconds) * pixelsPerSecond;
		const closing = (to - startSeconds) * pixelsPerSecond;

		context.moveTo(opening, waveY(opening));
		for (let x = opening + dpr; x < closing; x += dpr) context.lineTo(x, waveY(x));
		context.lineTo(closing, waveY(closing));
	}
	context.lineWidth = Math.max(1, Math.round(dpr));
	context.strokeStyle = scene.colours.placeholder;
	context.stroke();
}

// The engine blends only between neighbouring texels, so more copies of a colour leave less of its group blended
export function stripRepeat(hardness: number, groupWidth: number): number {
	if (!(hardness > 0) || hardness >= 1) return 1;

	return Math.max(1, Math.min(Math.floor(groupWidth), Math.round(1 / (1 - hardness))));
}

function repeatedPixels(
	pixels: Uint8ClampedArray<ArrayBuffer>,
	[count, repeat]: [number, number],
): Uint8ClampedArray<ArrayBuffer> {
	if (repeat === 1) return pixels;

	const repeated = new Uint8ClampedArray(count * repeat * 4);

	for (let index = 0; index < count; index += 1) {
		const colour = pixels.subarray(index * 4, index * 4 + 4);

		for (let copy = 0; copy < repeat; copy += 1) repeated.set(colour, (index * repeat + copy) * 4);
	}

	return repeated;
}

function drawStrip(
	context: CanvasRenderingContext2D,
	scene: Scene,
	[strip, placed, pixels]: [CanvasRenderingContext2D, TintStrip, Uint8ClampedArray<ArrayBuffer>],
): void {
	const { canvas } = strip;
	const { count, groupWidth, x } = placed;
	const hardness = scene.numbers.tintHardness;
	const repeat = stripRepeat(hardness, groupWidth);
	const width = count * repeat;

	if (canvas.width < width) canvas.width = width;
	strip.putImageData(new ImageData(repeatedPixels(pixels, [count, repeat]), width, 1), 0, 0);
	context.imageSmoothingEnabled = hardness < 1;
	context.drawImage(canvas, 0, 0, width, 1, x, 0, count * groupWidth, scene.height);
	context.imageSmoothingEnabled = true;
}

// Painting each zone over the last is cheaper on the GPU than cutting out the peaks zone with an even-odd ring
function paintZones(
	context: CanvasRenderingContext2D,
	scene: Scene,
	[tint, { body, wave }]: [undefined | WaveformTint, Envelope],
): void {
	const placed = tint && tintStrip(tint.sources, tint.settings, scene);

	context.fillStyle = body ? scene.colours.peaks : scene.colours.base;
	context.fill(wave);
	// The flat envelope is the mask: from here only the pixels it covers take colour
	context.globalCompositeOperation = 'source-atop';
	if (!tint || !placed) {
		if (!body) return;

		context.fillStyle = scene.colours.base;
		context.fill(body);
		return;
	}
	if (!body) {
		drawStrip(context, scene, [tint.strip, placed, placed.base]);
		return;
	}

	drawStrip(context, scene, [tint.strip, placed, placed.peaks]);
	context.save();
	context.clip(body);
	drawStrip(context, scene, [tint.strip, placed, placed.base]);
	context.restore();
}

function paintEdgeShade(context: CanvasRenderingContext2D, scene: Scene): void {
	const { shade, shadeClear } = scene.colours;
	const gradient = context.createLinearGradient(0, 0, 0, scene.height);

	gradient.addColorStop(0, shade);
	gradient.addColorStop(0.5, shadeClear);
	gradient.addColorStop(1, shade);
	context.globalAlpha = scene.numbers.edgeShade;
	context.fillStyle = gradient;
	context.fillRect(0, 0, scene.width, scene.height);
}

function trace(path: Path2D, points: ReadonlyArray<[number, number]>, isCurved: boolean): void {
	if (!isCurved) {
		for (const [x, y] of points) path.lineTo(x, y);
		return;
	}

	for (const [index, [x, y]] of points.entries()) {
		const [nextX, nextY] = points[index + 1] ?? [x, y];

		path.quadraticCurveTo(x, y, (x + nextX) / 2, (y + nextY) / 2);
	}
}

function outline(
	buckets: ReadonlyArray<{ high: number; low: number; x: number }>,
	[center, amplitudePx, isCurved]: [number, number, boolean],
): Path2D {
	const path = new Path2D();
	const [first] = buckets;
	if (!first) return path;

	path.moveTo(first.x, center);
	trace(
		path,
		buckets.map(({ high, x }) => [x, center - high * amplitudePx]),
		isCurved,
	);
	trace(
		path,
		buckets.toReversed().map(({ low, x }) => [x, center - low * amplitudePx]),
		isCurved,
	);
	path.closePath();

	return path;
}

function envelope(peaks: undefined | WaveformPeaks, scene: Scene): Envelope | undefined {
	const [spreadMs] = scene.times.peaksSpread;
	const buckets = peaks ? waveformBuckets(peaks, scene, spreadMs) : [];
	if (buckets.length === 0) return undefined;

	const center = scene.height / 2;
	const scale: [number, number, boolean] = [
		center,
		center * amplitudeMargin,
		scene.numbers.outlineCurve > 0,
	];
	const wave = outline(buckets, scale);
	// Where the body meets the wave's edge it runs past it, or the edge keeps a rim of the peaks colour
	const body = buckets.some((bucket) => bucket.body)
		? outline(
				buckets.map(({ body: span, high, low, x }) => ({
					high: span && span.high < high ? span.high : pastTheWave,
					low: span && span.low > low ? span.low : -pastTheWave,
					x,
				})),
				scale,
			)
		: undefined;

	return { body, wave };
}

function paintWave(context: CanvasRenderingContext2D, scene: Scene, drawn: Drawn): void {
	const shape = envelope(drawn.peaks, scene);
	if (!shape) return;

	paintZones(context, scene, [drawn.tint, shape]);
	if (scene.numbers.edgeShade > 0) paintEdgeShade(context, scene);
	context.globalAlpha = 1;
}

function clipTo(
	context: CanvasRenderingContext2D,
	scene: Scene,
	[from, to]: [number, number],
): void {
	context.beginPath();
	context.rect(from, 0, to - from, scene.height);
	context.clip();
}

// Painted opaque then faded once, so the opacity never stacks where body meets peaks
function paintAdjacent(
	context: CanvasRenderingContext2D,
	scene: Scene,
	[adjacent, inView]: [AdjacentDrawn, (seconds: number) => number],
): void {
	const [from, to] = [inView(adjacent.span[0]), inView(adjacent.span[1])];
	if (to <= from) return;

	const shape = envelope(adjacent.peaks, {
		...scene,
		startSeconds: scene.startSeconds - adjacent.offset + from / scene.pixelsPerSecond,
		width: to - from,
	});
	if (!shape) return;

	const { adjacentBase, adjacentPeaks } = scene.colours;

	context.save();
	clipTo(context, scene, [from, to]);
	context.translate(from, 0);
	context.fillStyle = shape.body ? adjacentPeaks : adjacentBase;
	context.fill(shape.wave);
	if (shape.body) {
		context.globalCompositeOperation = 'source-atop';
		context.fillStyle = adjacentBase;
		context.fill(shape.body);
	}
	context.globalCompositeOperation = 'destination-in';
	context.globalAlpha = scene.numbers.adjacentOpacity;
	context.fillRect(0, 0, to - from, scene.height);
	context.restore();
}

function paintMarkers(
	context: CanvasRenderingContext2D,
	scene: Scene,
	[markers, kindColours, offset]: [ReadonlyArray<MarkerLine>, ReadonlyMap<string, string>, number],
): void {
	const line = Math.max(1, Math.round(scene.dpr));

	for (const { dimmed, kind, start } of markers) {
		const x = (start + offset - scene.startSeconds) * scene.pixelsPerSecond;

		context.fillStyle = (isKind(kind) ? kindColours.get(kind) : undefined) ?? scene.colours.marker;
		context.globalAlpha = dimmed === true ? 0.5 : 1;
		context.fillRect(x - line / 2, 0, line, scene.height);
	}
	context.globalAlpha = 1;
}

// Laid under the wave, so the nearest is painted first
function paintUnder(
	context: CanvasRenderingContext2D,
	scene: Scene,
	[from, to]: [number, number],
): void {
	const { height, width } = scene;
	const line = Math.max(1, Math.round(scene.dpr));

	context.globalCompositeOperation = 'destination-over';
	paintPlaceholders(context, scene, [...scene.pending, ...scene.adjacentPending]);
	context.fillStyle = scene.colours.grid;
	if (to > from) context.fillRect(from, Math.round((height - line) / 2), to - from, line);
	paintHatch(context, scene, [0, from]);
	paintHatch(context, scene, [to, width]);
	context.globalCompositeOperation = 'source-over';
}

export function paintWaveform(context: CanvasRenderingContext2D, scene: Scene, drawn: Drawn): void {
	const { dpr, height, pixelsPerSecond, startSeconds, width } = scene;
	const x = (seconds: number): number => (seconds - startSeconds) * pixelsPerSecond;
	const line = Math.max(1, Math.round(dpr));
	const inView = (at: number): number => clamp(at, 0, width);
	const [opening, closing] = [x(drawn.range[0]), x(drawn.range[1])];
	const [first, last] = [
		Math.min(opening, ...drawn.adjacent.map(({ span }) => x(span[0]))),
		Math.max(closing, ...drawn.adjacent.map(({ span }) => x(span[1]))),
	];
	const edges = new Set([closing, first, last, opening]);

	context.clearRect(0, 0, width, height);
	context.save();
	clipTo(context, scene, [inView(opening), inView(closing)]);
	paintWave(context, scene, drawn);
	context.restore();
	for (const adjacent of drawn.adjacent) {
		paintAdjacent(context, scene, [adjacent, (seconds) => inView(x(seconds))]);
	}
	paintUnder(context, scene, [inView(first), inView(last)]);
	// Scrolling lines sit at fractional x; rounding them judders
	context.fillStyle = scene.colours.ends;
	for (const edge of edges) context.fillRect(edge - line / 2, 0, line, height);
	paintMarkers(context, scene, [drawn.markers, drawn.kindColours, 0]);
	for (const { markers, offset } of drawn.adjacent) {
		paintMarkers(context, scene, [markers, drawn.kindColours, offset]);
	}
}
