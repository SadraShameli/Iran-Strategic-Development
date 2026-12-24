import { stat } from 'node:fs/promises';
import { z } from 'zod';

import { failure, queryOf } from '~/app/api/book/_editing/requests';
import { fileStream } from '~/app/api/book/fileStream';
import { errorResponse } from '~/app/api/book/http';
import { PerBookRoot } from '~/app/api/book/PerBookRoot';
import { memberOnly } from '~/app/api/memberOnly';
import {
    parseChapterNumber,
    parsePageNumber,
    parsePageRange,
} from '~/lib/book/selector';
import {
    Exporter,
    type ExportSelection,
    ExportStatus,
} from '~/server/book/Exporter';

export const dynamic = 'force-dynamic';

const exporters = new PerBookRoot(() => Exporter.open());

const querySchema = z
    .strictObject({
        chapter: z.string().optional(),
        note: z.string().optional(),
        pages: z.string().optional(),
        version: z.string().optional(),
    })
    .transform((query, context): ExportSelection => {
        const selection = selectionOf(query);
        if (selection !== null) return selection;
        context.addIssue({
            code: 'custom',
            message: 'Give exactly one of chapter=7, note=1 or pages=37-58.',
        });
        return z.NEVER;
    });

export const GET = memberOnly(handleGet);

async function handleGet(request: Request): Promise<Response> {
    const query = queryOf(request, querySchema);
    if (query instanceof Response) return query;
    try {
        const exporter = await exporters.get();
        const result = await exporter.export(query.value);
        switch (result.status) {
            case ExportStatus.Ready: {
                const { size } = await stat(result.file);
                return new Response(fileStream(result.file), {
                    headers: {
                        'Cache-Control': 'no-store',
                        'Content-Disposition': `attachment; filename="${result.name}"`,
                        'Content-Length': String(size),
                        'Content-Type': 'application/pdf',
                    },
                });
            }
            case ExportStatus.Stale: {
                return errorResponse(
                    409,
                    'The book is being rebuilt; try again in a moment.',
                );
            }
            case ExportStatus.Unknown: {
                return errorResponse(404, result.message);
            }
        }
    } catch (error) {
        return failure(error);
    }
}

function selectionOf(query: {
    readonly chapter?: string;
    readonly note?: string;
    readonly pages?: string;
}): ExportSelection | null {
    const given = [query.chapter, query.note, query.pages].filter(
        (value) => value !== undefined,
    );
    if (given.length !== 1) return null;
    if (query.chapter !== undefined) {
        const chapter = parseChapterNumber(query.chapter);
        return chapter === null ? null : { chapter };
    }
    if (query.note !== undefined) {
        const note = parsePageNumber(query.note);
        return note === null ? null : { note };
    }
    const pages = parsePageRange(query.pages ?? '');
    return pages === null
        ? null
        : { pages: { end: pages.end, start: pages.start } };
}
