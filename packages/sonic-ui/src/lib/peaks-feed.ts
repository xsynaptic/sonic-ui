import type { PeaksSource } from '#lib/peaks-source.ts';

import { createPendingList } from '#lib/time-regions.ts';

interface PeaksFeed {
	ask: (wanted: [number, number] | undefined) => void;
	due: (delayMs: number) => { isWaiting: boolean; spans: Array<[number, number]> };
	follow: (source: PeaksSource | undefined) => void;
}

export function createPeaksFeed(repaint: () => void): PeaksFeed {
	const awaited = new WeakSet<Promise<unknown>>();
	let asked: [number, number] | undefined;
	let askedKey: string | undefined;
	let isAsking = false;
	let pending = createPendingList();
	let source: PeaksSource | undefined;

	function didUpdatePending(): boolean {
		return pending.write(asked && source?.pending(...asked));
	}

	function changed(): void {
		if (!isAsking) askedKey = undefined;
		didUpdatePending();
		repaint();
	}

	async function changedAfter(promise: Promise<unknown>): Promise<void> {
		await Promise.allSettled([promise]);
		changed();
	}

	function awaitEach(promises: Iterable<Promise<unknown>>): void {
		for (const promise of promises) {
			if (awaited.has(promise)) continue;

			awaited.add(promise);
			void changedAfter(promise);
		}
	}

	function request(wanted: [number, number]): Iterable<Promise<unknown>> {
		isAsking = true;
		try {
			const landing = source?.request(...wanted);

			return landing instanceof Promise ? [landing] : (landing ?? []);
		} finally {
			isAsking = false;
		}
	}

	return {
		ask: (wanted) => {
			const key = wanted?.join(':');
			if (!wanted || key === askedKey) return;

			askedKey = key;

			const promises = request(wanted);

			asked = wanted;
			if (didUpdatePending()) repaint();
			awaitEach(promises);
		},
		due: (delayMs) => {
			const spans = pending.due(delayMs);

			return { isWaiting: spans.length < pending.size(), spans };
		},
		follow: (next) => {
			if (next === source) {
				changed();
				return;
			}

			source = next;
			asked = undefined;
			askedKey = undefined;
			pending = createPendingList();
			repaint();
		},
	};
}
