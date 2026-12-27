import { runCommand } from 'citty';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { DoctorCommand } from '~/cli/commands/tools/doctor/command';
import type { DoctorFacts } from '~/lib/book/toolchainDoctor';

const HEALTHY: DoctorFacts = {
    bsdtar: '/usr/bin/bsdtar',
    pandoc: { path: '/opt/homebrew/bin/pandoc', version: '3.12.1' },
};

function doctor(facts: DoctorFacts) {
    return new DoctorCommand({ inspect: async () => facts }).toCommand();
}

const stdout: string[] = [];
const stderr: string[] = [];

beforeEach(() => {
    process.exitCode = 0;
    stdout.length = 0;
    stderr.length = 0;
    vi.spyOn(process.stdout, 'write').mockImplementation((chunk) => {
        stdout.push(String(chunk));
        return true;
    });
    vi.spyOn(process.stderr, 'write').mockImplementation((chunk) => {
        stderr.push(String(chunk));
        return true;
    });
});

afterEach(() => {
    process.exitCode = 0;
    vi.restoreAllMocks();
});

describe('tools doctor', () => {
    it('lists every check and exits cleanly when the toolchain is ready', async () => {
        await runCommand(doctor(HEALTHY), { rawArgs: [] });

        const printed = stdout.join('');
        expect(printed).toContain('pandoc  3.12.1 at /opt/homebrew/bin/pandoc');
        expect(printed).toContain('bsdtar  at /usr/bin/bsdtar');
        expect(stderr).toEqual([]);
        expect(process.exitCode).toBe(0);
    });

    it('only warns when zip downloads cannot be read', async () => {
        await runCommand(doctor({ ...HEALTHY, bsdtar: null }), { rawArgs: [] });

        expect(stdout.join('')).toContain('bsdtar  not found');
        expect(process.exitCode).toBe(0);
    });

    it('fails without Pandoc and says how to install it', async () => {
        await runCommand(
            doctor({ ...HEALTHY, pandoc: { path: null, version: null } }),
            { rawArgs: [] },
        );

        const printed = stderr.join('');
        expect(printed).toContain(
            'pandoc  not found; install it with: brew install pandoc',
        );
        expect(printed).toContain('The research import cannot run');
        expect(process.exitCode).toBe(1);
    });
});
