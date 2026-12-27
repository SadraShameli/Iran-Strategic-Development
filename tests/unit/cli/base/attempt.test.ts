import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { attempt } from '~/cli/base/attempt';

describe('a command that fails', () => {
    let told = '';

    beforeEach(() => {
        process.exitCode = 0;
        told = '';
        vi.spyOn(process.stderr, 'write').mockImplementation((text) => {
            told += String(text);
            return true;
        });
    });

    afterEach(() => {
        process.exitCode = 0;
        vi.restoreAllMocks();
    });

    async function failWith(error: unknown): Promise<string> {
        await attempt(async () => {
            throw error;
        });
        return told;
    }

    it('says why and ends with 1', async () => {
        await expect(failWith(new Error('disk is full'))).resolves.toContain(
            'disk is full',
        );
        expect(process.exitCode).toBe(1);
    });

    it('names the cause of a failed query, never the query or its values', async () => {
        const refused = Object.assign(new Error('refused'), {
            code: 'ECONNREFUSED',
            message: '',
        });
        const line = await failWith(
            new Error(
                'Failed query: insert into "user" values ($1)\nparams: secret',
                { cause: refused },
            ),
        );

        expect(line).toContain('A database query failed: ECONNREFUSED');
        expect(line).not.toContain('secret');
        expect(line).not.toContain('insert');
    });

    it('can tell its errors in its own words', async () => {
        await attempt(
            async () => {
                throw new Error('23505');
            },
            () => 'This name is taken.',
        );

        expect(told).toContain('This name is taken.');
    });
});
