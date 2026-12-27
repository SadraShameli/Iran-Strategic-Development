import { beforeAll, describe, expect, it } from 'vitest';

import { findFlagFault } from '~/cli/base/flag-fault';
import { main } from '~/cli/index';

const COLD_IMPORT_TIMEOUT_MS = 10_000;

function faultIn(line: string): Promise<null | string> {
    return findFlagFault(line.split(' '), main, 'cli');
}

beforeAll(async () => {
    await faultIn('corpus import --warmup');
}, COLD_IMPORT_TIMEOUT_MS);

describe('the commands of the site', () => {
    it.each([
        'accounts list',
        'accounts add --email a@example.org --name A',
        'accounts password --email a@example.org',
        'accounts remove --email a@example.org',
        'content import ./content --dry-run --yes',
        'corpus import ./export ./second --dry-run --yes',
        'seed run --all',
        'seed list',
        'tools doctor',
    ])('take %s', async (line) => {
        await expect(faultIn(line)).resolves.toBeNull();
    });

    it.each([
        ['corpus import ./export --dryRnu', '"cli corpus import"'],
        ['corpus import ./export --yes=no', '--yes is a switch'],
        ['seed run -v', '"cli seed run"'],
        ['tools doctor --fix', '"cli tools doctor"'],
        ['corpus --dry-run import', '"cli corpus <command>"'],
        ['--bogus corpus import', '"cli <command>"'],
    ])('refuse %s', async (line, place) => {
        await expect(faultIn(line)).resolves.toContain(place);
    });

    it('refuse a password on the command line and do not repeat it', async () => {
        const fault = await faultIn(
            'accounts add --email a@example.org --password=letmein',
        );

        expect(fault).toContain('--password');
        expect(fault).not.toContain('letmein');
    });
});
