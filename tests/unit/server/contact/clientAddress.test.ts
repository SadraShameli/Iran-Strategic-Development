import { execFile } from 'node:child_process';
import path from 'node:path';
import { promisify } from 'node:util';

import { describe, expect, it } from 'vitest';

import {
    clientAddress,
    fullClientAddress,
} from '~/server/contact/clientAddress';

const run = promisify(execFile);
const PROCESS_TIMEOUT_MS = 30_000;
const REPOSITORY = path.join(import.meta.dirname, '../../../..');
const PRINT_ADDRESSES = `
    const { clientAddress } = await import('./src/server/contact/clientAddress');
    const requests = JSON.parse(process.env.REQUESTS);
    console.log(JSON.stringify(requests.map((headers) => clientAddress(new Headers(headers)))));
`;

function addressFrom(forwardedFor: string): null | string {
    return clientAddress(new Headers({ 'x-forwarded-for': forwardedFor }));
}

async function hostedAddresses(
    requests: readonly Record<string, string>[],
): Promise<unknown> {
    const { stdout } = await run(
        'bun',
        ['--conditions', 'react-server', '--eval', PRINT_ADDRESSES],
        {
            cwd: REPOSITORY,
            env: {
                NODE_ENV: 'production',
                PATH: process.env.PATH,
                REQUESTS: JSON.stringify(requests),
            },
        },
    );
    return JSON.parse(stdout);
}

describe('clientAddress', () => {
    it('is the last address the own proxies did not add, whatever the visitor claims', () => {
        expect(
            [
                '203.0.113.5',
                '203.0.113.5, 10.0.1.4',
                '198.51.100.7, 203.0.113.5',
                '198.51.100.7, 203.0.113.5, 172.18.0.2, 127.0.0.1',
                'nonsense, 203.0.113.5, 192.168.1.1',
            ].map((forwardedFor) => addressFrom(forwardedFor)),
        ).toEqual(Array.from({ length: 5 }, () => '203.0.113.5'));
    });

    it.each([
        ['over IPv4', '203.0.113.5, 173.245.48.1'],
        ['over IPv6', '203.0.113.5, 2606:4700::6810:84e5'],
        [
            'with a forged address in front',
            '198.51.100.7, 203.0.113.5, 104.16.0.9',
        ],
        ['behind an own proxy', '203.0.113.5, 172.64.0.1, 10.0.1.4'],
    ])(
        'finds the visitor who came through Cloudflare %s',
        (_, forwardedFor) => {
            expect(addressFrom(forwardedFor)).toBe('203.0.113.5');
        },
    );

    it('steps back over one Cloudflare address and never further, because a Worker can write the rest', () => {
        expect(addressFrom('198.51.100.7, 173.245.48.1, 104.16.0.9')).toBe(
            '173.245.48.1',
        );
    });

    it('does not believe a visitor who came directly and forged the header', () => {
        expect(addressFrom('198.51.100.7, 173.245.48.1, 203.0.113.5')).toBe(
            '203.0.113.5',
        );
    });

    it('gives the whole IPv6 address to whoever asks for it', () => {
        const headers = new Headers({
            'x-forwarded-for': '2001:db8:1:2::1, 2400:cb00::1',
        });

        expect(fullClientAddress(headers)).toBe(
            '2001:0db8:0001:0002:0000:0000:0000:0001',
        );
    });

    it('takes a whole IPv6 network for one visitor', () => {
        expect(addressFrom('2001:db8:1:2::1')).toBe(
            addressFrom('2001:db8:1:2:ffff::9'),
        );
        expect(addressFrom('2001:db8:1:2::1')).not.toBe(
            addressFrom('2001:db8:1:3::1'),
        );
    });

    it(
        'does not know the address of a visitor on the hosted site when it cannot be trusted',
        { timeout: PROCESS_TIMEOUT_MS },
        async () => {
            await expect(
                hostedAddresses([
                    {},
                    { 'x-forwarded-for': '203.0.113.5, nonsense' },
                    { 'x-forwarded-for': '10.0.0.1' },
                    { 'x-real-ip': '203.0.113.5' },
                    { 'cf-connecting-ip': '203.0.113.5' },
                    { 'x-forwarded-for': '' },
                    { 'x-forwarded-for': '173.245.48.1' },
                    { 'x-forwarded-for': '203.0.113.5' },
                ]),
            ).resolves.toEqual([
                ...Array.from({ length: 7 }, () => null),
                '203.0.113.5',
            ]);
        },
    );
});
