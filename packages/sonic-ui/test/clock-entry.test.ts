import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { expect, test } from 'vitest';

test('the clock entry loads in Node, which has no DOM', () => {
	const entry = path.join(import.meta.dirname, '../dist/default/clock.js');
	const script = `const { formatClock } = await import(${JSON.stringify(entry)}); process.stdout.write(formatClock(299.6));`;

	expect(
		execFileSync(process.execPath, ['--input-type=module', '--eval', script], { encoding: 'utf8' }),
	).toBe('4:59');
});
