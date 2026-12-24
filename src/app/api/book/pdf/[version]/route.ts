import { stat } from 'node:fs/promises';

import { fileStream } from '~/app/api/book/fileStream';
import { bookStore, errorResponse, isEtagMatch } from '~/app/api/book/http';
import { memberOnly } from '~/app/api/memberOnly';

export const dynamic = 'force-dynamic';

const RECHECKED = 'private, no-cache';

export const GET = memberOnly(handleGet);

async function handleGet(
    request: Request,
    { params }: { readonly params: Promise<{ readonly version: string }> },
): Promise<Response> {
    const { version } = await params;
    const store = await bookStore();
    const file = store.pdfPath(version);
    if (!file) {
        return errorResponse(
            400,
            'A PDF id is a 64-character version or a 40-character highlight id.',
        );
    }
    const headers = { 'Cache-Control': RECHECKED, ETag: `"${version}"` };
    if (isEtagMatch(request, headers.ETag)) {
        return new Response(null, { headers, status: 304 });
    }
    const size = await sizeOf(file);
    if (size === null) {
        return errorResponse(404, 'This PDF version is no longer available.');
    }
    return new Response(fileStream(file), {
        headers: {
            ...headers,
            'Content-Length': String(size),
            'Content-Type': 'application/pdf',
        },
    });
}

async function sizeOf(file: string): Promise<null | number> {
    try {
        const { size } = await stat(file);
        return size;
    } catch {
        return null;
    }
}
