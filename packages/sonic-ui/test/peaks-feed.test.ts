import { fc, test } from '@fast-check/vitest';
import { expect, vi } from 'vitest';

import type { PeaksSource } from '#lib/peaks-source.ts';

import { createPeaksFeed } from '#lib/peaks-feed.ts';
import { staticPeaks } from '#lib/peaks-source.ts';

import { nextTask } from './helpers.ts';

function mountFeed(): { feed: ReturnType<typeof createPeaksFeed>; repaint: () => void } {
	const repaint = vi.fn();

	return { feed: createPeaksFeed(repaint), repaint };
}

test('an ask reads what is pending once per window, and repaints only when the list changed', () => {
	const { feed, repaint } = mountFeed();
	const pending = vi.fn((from: number): Array<[number, number]> => [[from < 100 ? 0 : 80, 200]]);

	feed.follow({ ...staticPeaks(), pending });
	expect(repaint).toHaveBeenCalledTimes(1);

	feed.ask([10, 20]);
	feed.ask([10, 20]);
	expect(pending.mock.calls).toEqual([[10, 20]]);
	expect(feed.due(0).spans).toEqual([[0, 200]]);
	expect(repaint).toHaveBeenCalledTimes(2);

	feed.ask([30, 40]);
	expect(repaint).toHaveBeenCalledTimes(2);

	feed.ask([110, 120]);
	expect(feed.due(0).spans).toEqual([[80, 200]]);
	expect(repaint).toHaveBeenCalledTimes(3);
});

test('a settled request reads what is pending before the repaint, so no frame draws a placeholder over peaks', async () => {
	const { promise, resolve: land } = Promise.withResolvers<undefined>();
	const drawn: Array<number> = [];
	let spans: Array<[number, number]> = [[0, 80]];
	const feed = createPeaksFeed(() => {
		drawn.push(feed.due(0).spans.length);
	});

	feed.follow({ pending: () => spans, request: () => promise });
	feed.ask([0, 10]);

	spans = [];
	land(undefined);
	await vi.waitFor(() => {
		expect(drawn).toEqual([0, 1, 0]);
	});
});

test('a span waits out the delay from when it was first listed, through other windows and the same source again', () => {
	const now = vi.spyOn(performance, 'now').mockReturnValue(1000);
	const { feed } = mountFeed();
	const source = staticPeaks({ pending: [[0, 80]] });

	feed.follow(source);
	feed.ask([0, 10]);
	expect(feed.due(400)).toEqual({ isWaiting: true, spans: [] });

	now.mockReturnValue(1300);
	feed.follow(source);
	feed.ask([5, 15]);

	now.mockReturnValue(1400);
	expect(feed.due(400)).toEqual({ isWaiting: false, spans: [[0, 80]] });
});

test('another source starts with nothing pending, and its same span waits out the delay afresh', () => {
	const now = vi.spyOn(performance, 'now').mockReturnValue(1000);
	const { feed } = mountFeed();

	feed.follow(staticPeaks({ pending: [[0, 80]] }));
	feed.ask([0, 10]);

	now.mockReturnValue(2000);
	feed.follow(staticPeaks({ pending: [[0, 80]] }));
	expect(feed.due(0).spans).toEqual([]);

	feed.ask([0, 10]);
	expect(feed.due(400)).toEqual({ isWaiting: true, spans: [] });
});

test('the same source written again is asked again for the window, and no source asks for nothing', () => {
	const { feed } = mountFeed();
	const request = vi.fn<PeaksSource['request']>();
	const source = { ...staticPeaks(), request };

	feed.follow(source);
	feed.ask([0, 10]);
	feed.follow(source);
	feed.ask([0, 10]);
	expect(request).toHaveBeenCalledTimes(2);

	feed.follow(undefined);
	feed.ask([0, 10]);
	expect(request).toHaveBeenCalledTimes(2);
	expect(feed.due(0).spans).toEqual([]);
});

const near: [number, number] = [79, 137];
const far: [number, number] = [120, 190];

type Request = PeaksSource['request'];

function followRequest(request: Request): {
	changed: () => void;
	feed: ReturnType<typeof createPeaksFeed>;
	repaints: () => number;
	reset: () => void;
} {
	let repaints = 0;
	let source: PeaksSource = { pending: () => [], request };
	const feed = createPeaksFeed(() => {
		repaints += 1;
	});

	feed.follow(source);
	repaints = 0;

	return {
		changed: () => {
			feed.follow(source);
		},
		feed,
		repaints: () => repaints,
		reset: () => {
			source = { ...source };
			feed.follow(source);
		},
	};
}

function mountRequest(respond: (ask: number) => ReturnType<Request>): {
	asked: Array<[number, number]>;
	changed: () => void;
	frame: (wanted?: [number, number]) => void;
	repaints: () => number;
	reset: () => void;
} {
	const asked: Array<[number, number]> = [];
	const { feed, ...followed } = followRequest((from, to) => {
		asked.push([from, to]);

		return respond(asked.length);
	});

	return {
		...followed,
		asked,
		frame: (wanted = near) => {
			feed.ask(wanted);
		},
	};
}

function deferred(): { promise: Promise<void>; reject: () => void; resolve: () => void } {
	let settle: undefined | { reject: () => void; resolve: () => void };

	const promise = new Promise<void>((resolve, reject) => {
		settle = { reject, resolve };
	});

	return {
		promise,
		reject: () => {
			settle?.reject();
		},
		resolve: () => {
			settle?.resolve();
		},
	};
}

test('a request still out when a later window is asked for repaints as it settles', async () => {
	const first = deferred();
	const { asked, frame, repaints } = mountRequest((ask) => (ask === 1 ? first.promise : undefined));

	frame(near);
	frame(far);
	first.resolve();
	await nextTask();
	frame(far);

	expect(asked).toEqual([near, far, far]);
	expect(repaints()).toBe(1);
});

type Response = 'again' | 'inside' | 'none' | 'one' | 'throw' | 'two';

type Window = [number, number];

type Step =
	| { kind: 'ask'; response: Response; wanted: undefined | Window }
	| { kind: 'changed' | 'reset' }
	| { kind: 'settle'; pick: number };

interface Expected {
	asks: number;
	lastAsked: undefined | Window;
	repaints: number;
}

const window = fc.tuple(fc.constantFrom(0.1, 0.12, 1.2), fc.constantFrom(2.3, 3, 23));
const step = fc.oneof(
	{
		arbitrary: fc.record(
			{
				kind: fc.constant('ask' as const),
				response: fc.constantFrom<Response>('again', 'inside', 'none', 'one', 'throw', 'two'),
				wanted: fc.option(window, { freq: 8, nil: undefined }),
			},
			{ noNullPrototype: true },
		),
		weight: 6,
	},
	fc.record(
		{ kind: fc.constantFrom('changed' as const, 'reset' as const) },
		{ noNullPrototype: true },
	),
	{
		arbitrary: fc.record(
			{ kind: fc.constant('settle' as const), pick: fc.nat() },
			{ noNullPrototype: true },
		),
		weight: 2,
	},
);

function mountScenario(): {
	ask: (response: Response, wanted: undefined | Window) => void;
	asked: Array<Window>;
	changed: () => void;
	repaints: () => number;
	reset: () => void;
	settle: (pick: number) => Promise<boolean>;
} {
	const asked: Array<Window> = [];
	const pending: Array<ReturnType<typeof deferred>> = [];
	const returned: Array<Promise<void>> = [];
	let response: Response = 'none';
	const fresh = (): Promise<void> => {
		const next = deferred();

		pending.push(next);
		returned.push(next.promise);

		return next.promise;
	};
	const replies: Record<Response, () => ReturnType<Request>> = {
		again: () => returned.at(-1),
		inside: () => {
			followed.changed();

			return;
		},
		none: () => [],
		one: fresh,
		throw: () => {
			throw new Error('The consumer threw');
		},
		two: () => [fresh(), fresh()],
	};
	const { feed, ...followed } = followRequest((from, to) => {
		asked.push([from, to]);

		return replies[response]();
	});

	return {
		...followed,
		ask: (reply, wanted) => {
			response = reply;
			try {
				feed.ask(wanted);
			} catch (error) {
				if (reply !== 'throw') throw error;
			}
		},
		asked,
		settle: async (pick) => {
			const settling = pending.splice(pick % Math.max(1, pending.length), 1)[0];
			if (!settling) return false;

			if (pick % 2 === 0) settling.resolve();
			else settling.reject();
			await nextTask();

			return true;
		},
	};
}

function afterAsk(
	expected: Expected,
	{ response, wanted }: { response: Response; wanted: undefined | Window },
): Expected {
	const [from, to] = expected.lastAsked ?? [];
	if (!wanted || (wanted[0] === from && wanted[1] === to)) return expected;

	return {
		asks: expected.asks + 1,
		lastAsked: wanted,
		repaints: expected.repaints + (response === 'inside' ? 1 : 0),
	};
}

function afterWrite(expected: Expected): Expected {
	return { ...expected, lastAsked: undefined, repaints: expected.repaints + 1 };
}

test.prop([fc.array(step, { maxLength: 30, minLength: 1 })], { numRuns: 300 })(
	'a window is asked for again only after a write from outside the call, a reset or the settling of a promise not seen before',
	async (steps: Array<Step>) => {
		const scenario = mountScenario();
		let expected: Expected = { asks: 0, lastAsked: undefined, repaints: 0 };

		for (const next of steps) {
			if (next.kind === 'ask') {
				scenario.ask(next.response, next.wanted);
				expected = afterAsk(expected, next);
			} else if (next.kind === 'settle') {
				if (await scenario.settle(next.pick)) expected = afterWrite(expected);
			} else {
				scenario[next.kind]();
				expected = afterWrite(expected);
			}

			expect([scenario.asked.length, scenario.repaints()]).toEqual([
				expected.asks,
				expected.repaints,
			]);
		}
	},
);
