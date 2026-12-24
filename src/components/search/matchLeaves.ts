import { type BookLeaf, leafEntry } from '~/lib/book/editing/bookStructure';
import { parseWholeNumber } from '~/lib/book/editing/wholeNumber';
import { MatchMode, PersianPattern } from '~/lib/book/search/PersianPattern';
import { EntryKind } from '~/lib/book/snapshot';

const DEFAULT_LIMIT = 6;

export function matchLeaves(
    leaves: readonly BookLeaf[],
    query: string,
    limit = DEFAULT_LIMIT,
): BookLeaf[] {
    const number = parseWholeNumber(query);
    const found = PersianPattern.compile(
        query.trim(),
        MatchMode.Substring,
    )?.toRegExp();
    if (number === null && !found) return [];
    const pattern =
        found && new RegExp(found.source, found.flags.replaceAll('g', ''));
    const isMatch = (text: string) => pattern?.test(text) ?? false;
    return leaves
        .filter((leaf) => {
            const entry = leafEntry(leaf);
            return (
                (leaf.kind === EntryKind.Chapter && entry.number === number) ||
                isMatch(entry.title) ||
                isMatch(entry.label)
            );
        })
        .slice(0, limit);
}
