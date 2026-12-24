import { readFile } from 'node:fs/promises';
import {
    getDocument,
    type PDFDocumentProxy,
} from 'pdfjs-dist/legacy/build/pdf.mjs';
import * as pdfjsWorker from 'pdfjs-dist/legacy/build/pdf.worker.mjs';
import 'server-only';
import { z } from 'zod';

import type { Bookmark } from '~/lib/book/outline';

export interface PdfFacts {
    readonly bookmarks: readonly Bookmark[];
    readonly pageCount: number;
    readonly pageLabels: readonly string[];
}

interface OutlineNode {
    readonly dest: unknown;
    readonly items: readonly OutlineNode[];
    readonly title: string;
}

interface PlacedNode {
    readonly level: number;
    readonly node: OutlineNode;
}

const outlineNodeSchema: z.ZodType<OutlineNode> = z.lazy(() =>
    z.object({
        dest: z.unknown(),
        items: z.array(outlineNodeSchema),
        title: z.string(),
    }),
);

const referenceSchema = z.object({ gen: z.number(), num: z.number() });
const targetSchema = z.union([referenceSchema, z.number()]);
const destinationSchema = z
    .tuple([targetSchema, z.object({ name: z.string() })])
    .rest(z.unknown());

const TOP_INDEX: Readonly<Record<string, number>> = {
    FitBH: 0,
    FitH: 0,
    XYZ: 1,
};

export class PdfReader {
    constructor() {
        Object.assign(globalThis, { pdfjsWorker });
    }

    async read(path: string): Promise<PdfFacts> {
        const data = new Uint8Array(await readFile(path));
        const loadingTask = getDocument({
            data,
            disableFontFace: true,
            verbosity: 0,
        });
        try {
            const document = await loadingTask.promise;
            const [outline, labels] = await Promise.all([
                document.getOutline(),
                document.getPageLabels(),
            ]);
            const nodes = z.array(outlineNodeSchema).catch([]).parse(outline);
            const heights = new Map<number, Promise<number>>();
            const bookmarks = await Promise.all(
                flatten(nodes, 1).map((placed) =>
                    bookmarkOf(document, placed, heights),
                ),
            );
            return {
                bookmarks: bookmarks.filter((bookmark) => bookmark !== null),
                pageCount: document.numPages,
                pageLabels:
                    labels ??
                    Array.from({ length: document.numPages }, (_, index) =>
                        String(index + 1),
                    ),
            };
        } finally {
            await loadingTask.destroy();
        }
    }
}

async function bookmarkOf(
    document: PDFDocumentProxy,
    { level, node }: PlacedNode,
    heights: Map<number, Promise<number>>,
): Promise<Bookmark | null> {
    const target: unknown =
        typeof node.dest === 'string'
            ? await document.getDestination(node.dest)
            : node.dest;
    const destination = destinationSchema.safeParse(target);
    if (!destination.success) return null;
    const [reference, mode, ...coordinates] = destination.data;
    const pageIndex =
        typeof reference === 'number'
            ? reference
            : await document.getPageIndex(reference);
    const height = await pageHeight(document, pageIndex, heights);
    const topIndex = TOP_INDEX[mode.name];
    const y = topIndex === undefined ? undefined : coordinates[topIndex];
    return {
        level,
        page: pageIndex + 1,
        title: node.title,
        top: typeof y === 'number' ? round(Math.max(0, height - y)) : 0,
    };
}

function flatten(nodes: readonly OutlineNode[], level: number): PlacedNode[] {
    return nodes.flatMap((node) => [
        { level, node },
        ...flatten(node.items, level + 1),
    ]);
}

async function measurePage(
    document: PDFDocumentProxy,
    pageIndex: number,
): Promise<number> {
    const page = await document.getPage(pageIndex + 1);
    const [, bottom = 0, , top = 0] = page.view;
    return top - bottom;
}

function pageHeight(
    document: PDFDocumentProxy,
    pageIndex: number,
    heights: Map<number, Promise<number>>,
): Promise<number> {
    let height = heights.get(pageIndex);
    if (height === undefined) {
        height = measurePage(document, pageIndex);
        heights.set(pageIndex, height);
    }
    return height;
}

function round(points: number): number {
    return Math.round(points * 100) / 100;
}
