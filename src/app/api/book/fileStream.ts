import 'server-only';
import { open } from 'node:fs/promises';

const CHUNK_BYTES = 64 * 1024;

export function fileStream(file: string): ReadableStream<Uint8Array> {
    const chunks = chunksOf(file);
    return new ReadableStream<Uint8Array>(
        {
            async cancel() {
                await chunks.return();
            },
            async pull(controller) {
                const next = await chunks.next();
                if (next.done === true) controller.close();
                else controller.enqueue(next.value);
            },
        },
        { highWaterMark: 0 },
    );
}

async function* chunksOf(
    file: string,
): AsyncGenerator<Uint8Array, void, undefined> {
    const handle = await open(file, 'r');
    try {
        for (;;) {
            const chunk = new Uint8Array(CHUNK_BYTES);
            const { bytesRead } = await handle.read(
                chunk,
                0,
                CHUNK_BYTES,
                null,
            );
            if (bytesRead === 0) return;
            yield chunk.subarray(0, bytesRead);
        }
    } finally {
        await handle.close();
    }
}
