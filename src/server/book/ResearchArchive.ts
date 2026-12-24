import { and, eq, inArray, ne, sql } from 'drizzle-orm';
import 'server-only';

import { countOf } from '~/lib/book/corpus/displayText';
import {
    FileChange,
    type ImportPlan,
    planChanges,
} from '~/lib/book/corpus/researchArchive';
import {
    researchFingerprint,
    type ResearchRecord,
} from '~/lib/book/research/researchRecord';
import { mapWithConcurrency } from '~/lib/mapWithConcurrency';
import { db, type Queries } from '~/server/db';
import { researchDocuments } from '~/server/db/schema';

const SHOWN_IDS = 5;
const WRITE_CONCURRENCY = 4;

export class ResearchArchive {
    constructor(private readonly database: Queries = db) {}

    async plan(records: readonly ResearchRecord[]): Promise<ImportPlan> {
        const existing = await this.database.select().from(researchDocuments);
        return planChanges(fingerprintsOf(records), fingerprintsOf(existing));
    }

    async replaceWith(
        records: readonly ResearchRecord[],
        plan: ImportPlan,
    ): Promise<void> {
        const changed = new Set(
            idsOf(plan, FileChange.Create, FileChange.Update),
        );
        const removed = idsOf(plan, FileChange.Delete);
        await this.database.transaction(async (transaction) => {
            if (removed.length > 0) {
                await transaction
                    .delete(researchDocuments)
                    .where(inArray(researchDocuments.id, removed));
            }
            await mapWithConcurrency(
                records,
                WRITE_CONCURRENCY,
                async (record, position) => {
                    const row = {
                        id: record.id,
                        importedAt: sql`clock_timestamp()`,
                        kind: record.kind,
                        parts: record.parts,
                        position,
                        text: record.text,
                        title: record.title,
                        words: record.words,
                    };
                    await (changed.has(record.id)
                        ? transaction
                              .insert(researchDocuments)
                              .values(row)
                              .onConflictDoUpdate({
                                  set: row,
                                  target: researchDocuments.id,
                              })
                        : transaction
                              .update(researchDocuments)
                              .set({ position })
                              .where(
                                  and(
                                      eq(researchDocuments.id, record.id),
                                      ne(researchDocuments.position, position),
                                  ),
                              ));
                },
            );
        });
    }
}

export function assertResearchChangesAllowed(
    plan: ImportPlan,
    canOverwrite: boolean,
): void {
    assertResearchDeletionsAllowed(plan, canOverwrite);
    const updates = idsOf(plan, FileChange.Update);
    if (canOverwrite || updates.length === 0) return;
    throw new Error(
        `This import would replace ${countOf(updates.length, 'research document')} with the text of the folder (${shown(updates)}), and research has no history. Check them with --dry-run, then run again with --yes.`,
    );
}

export function assertResearchDeletionsAllowed(
    plan: ImportPlan,
    canDelete: boolean,
): void {
    const deletions = idsOf(plan, FileChange.Delete);
    if (canDelete || deletions.length === 0) return;
    throw new Error(
        `This import would delete ${countOf(deletions.length, 'research document')} that the source no longer has (${shown(deletions)}). Check them with --dry-run, then run again with --yes.`,
    );
}

function fingerprintsOf(
    records: readonly ResearchRecord[],
): Map<string, string> {
    return new Map(
        records.map((record) => [record.id, researchFingerprint(record)]),
    );
}

function idsOf(
    { changes }: ImportPlan,
    ...wanted: readonly FileChange[]
): string[] {
    return changes
        .filter(({ change }) => wanted.includes(change))
        .map(({ path }) => path);
}

function shown(ids: readonly string[]): string {
    const hidden = ids.length - SHOWN_IDS;
    return `${ids.slice(0, SHOWN_IDS).join(', ')}${hidden > 0 ? ` and ${hidden} more` : ''}`;
}
