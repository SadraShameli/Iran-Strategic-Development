import { describe, expect, it, vi } from 'vitest';

import { readLimitedText } from '~/server/contact/readLimitedText';

const LIMIT = 8;

function requestWith(
    chunks: readonly string[],
    headers: Record<string, string> = {},
) {
    const cancel = vi.fn();
    const remaining = chunks.map((chunk) => new TextEncoder().encode(chunk));
    const body = new ReadableStream<Uint8Array>(
        {
            cancel,
            pull(controller) {
                const chunk = remaining.shift();
                if (chunk === undefined) controller.close();
                else controller.enqueue(chunk);
            },
        },
        { highWaterMark: 0 },
    );
    const options = { body, duplex: 'half', headers, method: 'POST' };
    return {
        cancel,
        remaining,
        request: new Request('https://book.example.org/api/contact', options),
    };
}

describe('readLimitedText', () => {
    it('reads a body of exactly the limit, also when a letter spans two chunks', async () => {
        const [first, second] = [
            new Uint8Array([0xd8]),
            new Uint8Array([0xae, 0x61]),
        ];
        const body = new ReadableStream<Uint8Array>({
            start(controller) {
                controller.enqueue(first);
                controller.enqueue(second);
                controller.close();
            },
        });
        const options = { body, duplex: 'half', method: 'POST' };

        await expect(
            readLimitedText(
                new Request('https://book.example.org', options),
                3,
            ),
        ).resolves.toBe('خa');
        await expect(
            readLimitedText(requestWith(['1234', '5678']).request, LIMIT),
        ).resolves.toBe('12345678');
    });

    it('refuses by the declared length without reading anything', async () => {
        const { remaining, request } = requestWith(['12'], {
            'content-length': String(LIMIT + 1),
        });

        await expect(readLimitedText(request, LIMIT)).resolves.toBeNull();
        expect(remaining).toHaveLength(1);
    });

    it('stops reading at the limit when the length is not declared or is a lie', async () => {
        const { cancel, remaining, request } = requestWith(
            ['1234', '56789', 'more', 'more'],
            { 'content-length': '4' },
        );

        await expect(readLimitedText(request, LIMIT)).resolves.toBeNull();
        expect(remaining).toHaveLength(2);
        expect(cancel).toHaveBeenCalledOnce();
    });

    it('reads nothing from a request without a body', async () => {
        await expect(
            readLimitedText(
                new Request('https://book.example.org', { method: 'POST' }),
                LIMIT,
            ),
        ).resolves.toBe('');
    });
});
