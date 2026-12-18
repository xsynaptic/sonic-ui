import { setImmediate } from 'node:timers/promises';
import { afterAll, afterEach } from 'vitest';

const methods = ['error', 'warn'] as const;
const unasserted: Array<string> = [];

for (const method of methods) {
	const real = console[method].bind(console);

	console[method] = (...data: Array<unknown>) => {
		unasserted.push(`console.${method}: ${data.map(String).join(' ')}`);
		real(...data);
	};
}

async function failOnUnasserted(): Promise<void> {
	// happy-dom runs frame callbacks as Node immediates, so waiting for two of them charges a late warning to the test that caused it
	await setImmediate();
	await setImmediate();

	const messages = unasserted.splice(0);
	if (messages.length === 0) return;

	throw new Error(`Unasserted console output:\n${messages.join('\n')}`);
}

afterEach(failOnUnasserted);
afterAll(failOnUnasserted);
