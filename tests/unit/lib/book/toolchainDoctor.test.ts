import { describe, expect, it } from 'vitest';

import {
    CheckStatus,
    diagnoseToolchain,
    type DoctorFacts,
    hasErrors,
} from '~/lib/book/toolchainDoctor';

const HEALTHY: DoctorFacts = {
    bsdtar: '/usr/bin/bsdtar',
    pandoc: { path: '/opt/homebrew/bin/pandoc', version: '3.12.1' },
};

describe('diagnoseToolchain', () => {
    it('passes a healthy toolchain, listing every check in order', () => {
        const checks = diagnoseToolchain(HEALTHY);

        expect(checks).toEqual([
            {
                detail: '3.12.1 at /opt/homebrew/bin/pandoc',
                status: CheckStatus.Ok,
                subject: 'pandoc',
            },
            {
                detail: 'at /usr/bin/bsdtar',
                status: CheckStatus.Ok,
                subject: 'bsdtar',
            },
        ]);
        expect(hasErrors(checks)).toBe(false);
    });

    it('fails without Pandoc and gives the Homebrew command', () => {
        const checks = diagnoseToolchain({
            ...HEALTHY,
            pandoc: { path: null, version: null },
        });

        expect(checks[0]).toEqual({
            detail: 'not found; install it with: brew install pandoc (it imports the Drive documents)',
            status: CheckStatus.Error,
            subject: 'pandoc',
        });
        expect(hasErrors(checks)).toBe(true);
    });

    it('only warns without bsdtar, since folders can still be imported', () => {
        const checks = diagnoseToolchain({ ...HEALTHY, bsdtar: null });

        expect(checks[1]).toEqual({
            detail: 'not found; without it the import reads folders, not .zip downloads',
            status: CheckStatus.Warning,
            subject: 'bsdtar',
        });
        expect(hasErrors(checks)).toBe(false);
    });

    it.each([
        [
            '3.11.9',
            '3.11.9 at /usr/local/bin/pandoc is older than 3.12.0; update it with: brew upgrade pandoc',
        ],
        [
            null,
            'found at /usr/local/bin/pandoc, but its version could not be read',
        ],
    ])('warns about the Pandoc version %s', (version, detail) => {
        const checks = diagnoseToolchain({
            ...HEALTHY,
            pandoc: { path: '/usr/local/bin/pandoc', version },
        });

        expect(checks[0]).toEqual({
            detail,
            status: CheckStatus.Warning,
            subject: 'pandoc',
        });
        expect(hasErrors(checks)).toBe(false);
    });
});
