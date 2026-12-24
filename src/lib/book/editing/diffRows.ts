import { type ChangeObject, diffLines, diffWordsWithSpace } from 'diff';

export enum DiffLineKind {
    Added = 'added',
    Removed = 'removed',
    Same = 'same',
}

export interface DiffLine {
    readonly kind: DiffLineKind;
    readonly number: number;
    readonly segments: readonly DiffSegment[];
    readonly text: string;
}

export interface DiffRow {
    readonly after: DiffLine | null;
    readonly before: DiffLine | null;
}

export interface HiddenLines {
    readonly hidden: number;
}

interface Counter {
    after: number;
    before: number;
}

interface DiffSegment {
    readonly isChanged: boolean;
    readonly text: string;
}

export function collapseUnchanged<T extends DiffLine | DiffRow>(
    rows: readonly T[],
    context: number,
): (HiddenLines | T)[] {
    const result: (HiddenLines | T)[] = [];
    let index = 0;
    while (index < rows.length) {
        const row = rows[index];
        if (row === undefined) break;
        if (!isUnchanged(row)) {
            result.push(row);
            index += 1;
            continue;
        }
        let end = index;
        while (end < rows.length && isUnchanged(rows[end])) end += 1;
        const keepBefore = index === 0 ? 0 : context;
        const keepAfter = end === rows.length ? 0 : context;
        const hidden = end - index - keepBefore - keepAfter;
        if (hidden > 0) {
            result.push(
                ...rows.slice(index, index + keepBefore),
                { hidden },
                ...rows.slice(end - keepAfter, end),
            );
        } else {
            result.push(...rows.slice(index, end));
        }
        index = end;
    }
    return result;
}

export function diffStats(
    before: string,
    after: string,
): { readonly added: number; readonly removed: number } {
    let added = 0;
    let removed = 0;
    for (const change of changesOf(before, after)) {
        if (change.added) added += change.count;
        else if (change.removed) removed += change.count;
    }
    return { added, removed };
}

export function inlineDiff(before: string, after: string): DiffLine[] {
    const counter: Counter = { after: 0, before: 0 };
    return changesOf(before, after).flatMap((change) =>
        linesOf(change).map((text) => lineOf(change, text, counter)),
    );
}

export function sideBySideDiff(before: string, after: string): DiffRow[] {
    const counter: Counter = { after: 0, before: 0 };
    const changes = changesOf(before, after);
    const rows: DiffRow[] = [];
    for (const [index, change] of changes.entries()) {
        if (change.added && changes[index - 1]?.removed) continue;
        if (!change.added && !change.removed) {
            for (const text of linesOf(change)) {
                const kept = lineOf(change, text, counter);
                rows.push({
                    after: kept,
                    before: { ...kept, number: counter.before },
                });
            }
            continue;
        }
        const removed = change.removed ? linesOf(change) : [];
        const next = changes[index + 1];
        const added = change.added
            ? linesOf(change)
            : next?.added
              ? linesOf(next)
              : [];
        const length = Math.max(removed.length, added.length);
        for (let row = 0; row < length; row += 1) {
            rows.push(pairOf(removed[row], added[row], counter));
        }
    }
    return rows;
}

function changesOf(before: string, after: string): ChangeObject<string>[] {
    return diffLines(withFinalNewline(before), withFinalNewline(after));
}

function isUnchanged(row: DiffLine | DiffRow | undefined): boolean {
    if (row === undefined) return false;
    return ('kind' in row ? row.kind : row.before?.kind) === DiffLineKind.Same;
}

function lineOf(
    change: ChangeObject<string>,
    text: string,
    counter: Counter,
): DiffLine {
    const segments = [{ isChanged: false, text }];
    if (change.added) {
        counter.after += 1;
        return {
            kind: DiffLineKind.Added,
            number: counter.after,
            segments,
            text,
        };
    }
    if (change.removed) {
        counter.before += 1;
        return {
            kind: DiffLineKind.Removed,
            number: counter.before,
            segments,
            text,
        };
    }
    counter.after += 1;
    counter.before += 1;
    return { kind: DiffLineKind.Same, number: counter.after, segments, text };
}

function linesOf(change: ChangeObject<string>): string[] {
    const lines = change.value.split('\n');
    if (lines.at(-1) === '') lines.pop();
    return lines;
}

function pairOf(
    removed: string | undefined,
    added: string | undefined,
    counter: Counter,
): DiffRow {
    const words =
        removed === undefined || added === undefined
            ? []
            : diffWordsWithSpace(removed, added);
    const side = (text: string | undefined, kind: DiffLineKind) => {
        if (text === undefined) return null;
        const isAdded = kind === DiffLineKind.Added;
        if (isAdded) counter.after += 1;
        else counter.before += 1;
        const segments =
            words.length === 0
                ? [{ isChanged: false, text }]
                : words
                      .filter((word) => (isAdded ? !word.removed : !word.added))
                      .map((word) => ({
                          isChanged: isAdded ? word.added : word.removed,
                          text: word.value,
                      }));
        return {
            kind,
            number: isAdded ? counter.after : counter.before,
            segments,
            text,
        };
    };
    return {
        after: side(added, DiffLineKind.Added),
        before: side(removed, DiffLineKind.Removed),
    };
}

function withFinalNewline(text: string): string {
    return text === '' || text.endsWith('\n') ? text : `${text}\n`;
}
