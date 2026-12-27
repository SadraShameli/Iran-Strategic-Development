import { setTimeout as delay } from 'node:timers/promises';
import 'server-only';

import type { FrontPlan, PlanChapter } from '~/lib/front/frontPlan';

import { DocumentKind } from '~/lib/book/corpus/enums';
import { type ManifestChapter, manifestParts } from '~/lib/book/manifest';
import { EntryKind } from '~/lib/book/snapshot';
import { ContentStore } from '~/server/book/ContentStore';
import { ResearchLibrary } from '~/server/book/ResearchLibrary';
import { describeError } from '~/server/describeError';

interface KnownPlan {
    readonly plan: FrontPlan | null;
    readonly readAt: number;
}

const FRESH_MS = 60 * 1000;
const PATIENCE_MS = 3 * 1000;
const TITLE_HEADING = /^#[\t ]+(.+)$/mu;

const memory: { known?: KnownPlan; reading?: Promise<void> } = {};

export async function readFrontPlan(): Promise<FrontPlan | null> {
    const { known } = memory;
    const isFresh = known !== undefined && Date.now() - known.readAt < FRESH_MS;
    if (!isFresh) memory.reading ??= refresh();
    if (known !== undefined) return known.plan;
    await Promise.race([memory.reading, delay(PATIENCE_MS)]);
    return memory.known?.plan ?? null;
}

async function planFromDatabase(): Promise<FrontPlan | null> {
    const [manuscript, index] = await Promise.all([
        new ContentStore().manuscript(),
        new ResearchLibrary().index(),
    ]);
    if (manuscript.isEmpty) return null;
    const { issues, manifest } = manuscript.readManifest();
    if (manifest === null) {
        throw new Error(
            `The book manifest cannot be read: ${issues.map((issue) => issue.message).join('; ')}`,
        );
    }
    const parts = manifestParts(manifest);
    if (parts.length === 0) return null;
    const documents = (index?.kinds ?? []).flatMap((group) => group.documents);
    const sources = manuscript.chapterSources(manifest);
    const chapterOf = (chapter: ManifestChapter): PlanChapter[] => {
        const title = chapter.planned
            ? chapter.title
            : titleOf(sources.get(chapter.file));
        return title === null ? [] : [{ isWritten: !chapter.planned, title }];
    };
    return {
        countries: documents.filter(({ kind }) => kind === DocumentKind.Country)
            .length,
        documents: documents.length,
        looseChapters: manifest.entries.flatMap((entry, index) => {
            if (entry.kind !== EntryKind.Chapter) return [];
            const partsBefore = manifest.entries
                .slice(0, index)
                .filter(({ kind }) => kind === EntryKind.Part).length;
            return chapterOf(entry).map((chapter) => ({
                ...chapter,
                partsBefore,
            }));
        }),
        parts: parts.map(({ chapters, title }) => ({
            chapters: chapters.flatMap(chapterOf),
            title,
        })),
    };
}

async function refresh(): Promise<void> {
    try {
        const plan = await planFromDatabase();
        memory.known = { plan, readAt: Date.now() };
    } catch (error) {
        console.error(
            `The front page has no fresh plan of the book: ${describeError(error)}`,
        );
    } finally {
        delete memory.reading;
    }
}

function titleOf(text = ''): null | string {
    return TITLE_HEADING.exec(text)?.[1]?.trim() ?? null;
}
