import { BlockKind, type SnapshotBlock } from '~/lib/book/snapshot';

const CELL_SEPARATOR = ' | ';
const SHOWN_SEPARATOR = ' · ';
const WORD = /[\p{L}\p{N}]/u;
const LINE_BREAK_MARK = /\\(?=\s|$)/gu;
const BOLD_MARK = '**';

export function readableText({
    kind,
    text,
}: Pick<SnapshotBlock, 'kind' | 'text'>): string {
    if (kind === BlockKind.Code) return text;
    const unmarked = text
        .replaceAll(LINE_BREAK_MARK, '')
        .replaceAll(BOLD_MARK, '');
    return kind === BlockKind.TableRow
        ? unmarked
              .split(CELL_SEPARATOR)
              .filter((cell) => WORD.test(cell))
              .map((cell) => cell.trim())
              .join(SHOWN_SEPARATOR)
        : unmarked.trim();
}
