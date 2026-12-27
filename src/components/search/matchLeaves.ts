import { type BookLeaf, leafEntry } from '~/lib/book/editing/bookStructure';
import { parseWholeNumber } from '~/lib/book/editing/wholeNumber';
import { searchedNames } from '~/lib/book/labels';
import { textMatcher } from '~/lib/book/search/textMatcher';
import { EntryKind } from '~/lib/book/snapshot';

export function matchLeaves(
    leaves: readonly BookLeaf[],
    query: string,
): BookLeaf[] {
    const number = parseWholeNumber(query);
    const isMatch = textMatcher(query);
    if (number === null && isMatch === null) return [];
    return leaves.filter((leaf) => {
        const entry = leafEntry(leaf);
        return (
            (leaf.kind === EntryKind.Chapter && entry.number === number) ||
            (isMatch !== null && searchedNames(entry).some(isMatch))
        );
    });
}
