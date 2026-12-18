interface Rebinder {
	bind: () => void;
	isBound: () => boolean;
}

type Arrives = (rebind: () => void) => void;

export function createRebindOnce({
	bind,
	isBound,
}: Rebinder): (key: unknown, arrives: Arrives) => void {
	const waiting = new Set<unknown>();

	return (key, arrives) => {
		if (waiting.has(key)) return;

		waiting.add(key);
		arrives(() => {
			waiting.delete(key);
			if (isBound()) bind();
		});
	};
}
