import fs from 'fs';

import { describe, it, expect } from 'vitest';

const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));
const agents = fs.readFileSync('AGENTS.md', 'utf8');

const fromPackage = Object.entries(pkg.overrides).flatMap(([name, value]) =>
	typeof value === 'string'
		? [`${name} ${value}`]
		: Object.entries(value).map(([dep, range]) => `${name} › ${dep} ${range}`),
);

const start = agents.indexOf('Current overrides and why:');
const end = agents.indexOf('- **Accepted', start);
const fromDocs = [
	...agents.slice(start, end).matchAll(/^ {2}- `([^`]+)`/gm),
].map((m) => m[1]);

describe('AGENTS.md overrides list', () => {
	it('lists each override in package.json with its exact range', () => {
		expect(fromDocs.sort()).toEqual(fromPackage.sort());
	});
});
