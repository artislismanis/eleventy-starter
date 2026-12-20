import { spawnSync } from 'child_process';
import { mkdtempSync, rmSync, symlinkSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { fileURLToPath } from 'url';

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const send = vi.fn(async () => ({ jobSummary: { jobId: '1' } }));
const sync = vi.fn();

vi.mock('dotenv/config', () => ({}));
vi.mock('git-branch', () => ({ default: async () => 'main' }));
vi.mock('fs', async (orig) => ({ ...(await orig()), existsSync: () => true }));
vi.mock('@aws-sdk/client-s3', () => ({ S3Client: class {} }));
vi.mock('@aws-sdk/client-amplify', () => ({
	AmplifyClient: class {
		send = send;
	},
	StartDeploymentCommand: class {},
}));
vi.mock('s3-sync-client', () => ({
	S3SyncClient: class {
		sync = sync;
	},
}));

const files = (...ids) => ids.map((id) => ({ id }));

const runDeploy = async (result, { flags = [], appId = 'app' } = {}) => {
	sync.mockResolvedValue(result);
	vi.stubEnv('S3_BUCKET', 'bucket');
	vi.stubEnv('AMPLIFY_APP_ID', appId);
	process.argv = ['node', 'deploy.mjs', ...flags];
	vi.resetModules();
	const lines = [];
	vi.spyOn(console, 'log').mockImplementation((m) => lines.push(m));
	const { main } = await import('../scripts/deploy.mjs');
	await main();
	return lines.join('\n');
};

describe('deploy script', () => {
	const argv = process.argv;
	beforeEach(() => {
		send.mockClear();
		sync.mockReset();
	});
	afterEach(() => {
		process.argv = argv;
		vi.unstubAllEnvs();
		vi.restoreAllMocks();
	});

	it('lists changed files under Uploaded in a dry run', async () => {
		const out = await runDeploy(
			{ updated: files('a.html', 'b.html') },
			{ flags: ['--dry-run'] },
		);
		expect(out).toContain('✓ a.html');
		expect(out).toContain('✓ b.html');
	});

	it('counts changed files in Total uploaded', async () => {
		const out = await runDeploy({ updated: files('a.html', 'b.html') });
		expect(out).toContain('Total uploaded: 2 file(s)');
	});

	it('lists new and changed files once each', async () => {
		const out = await runDeploy({
			created: files('new.html'),
			updated: files('old.html'),
		});
		expect(out.match(/✓ new\.html/g)).toHaveLength(1);
		expect(out.match(/✓ old\.html/g)).toHaveLength(1);
		expect(out).toContain('Total uploaded: 2 file(s)');
	});

	it('starts Amplify when only changed files exist', async () => {
		await runDeploy({ updated: files('a.html') });
		expect(send).toHaveBeenCalledTimes(1);
	});

	it('starts Amplify when only deletions exist', async () => {
		const out = await runDeploy({ deleted: files('gone.html') });
		expect(out).toContain('Total deleted:  1 file(s)');
		expect(send).toHaveBeenCalledTimes(1);
	});

	it('skips Amplify when nothing changed', async () => {
		const out = await runDeploy({});
		expect(out).toContain('No changes detected');
		expect(send).not.toHaveBeenCalled();
	});

	it('runs main when started through a symlink', async () => {
		const dir = mkdtempSync(join(tmpdir(), 'deploy-link-'));
		try {
			const link = join(dir, 'deploy.mjs');
			symlinkSync(
				fileURLToPath(new URL('../scripts/deploy.mjs', import.meta.url)),
				link,
			);
			const res = spawnSync(process.execPath, [link], {
				cwd: dir,
				encoding: 'utf8',
				env: { ...process.env, S3_BUCKET: '' },
			});
			expect(res.status).toBe(1);
			expect(res.stdout + res.stderr).toContain(
				'S3_BUCKET environment variable is required',
			);
		} finally {
			rmSync(dir, { recursive: true, force: true });
		}
	});
});
