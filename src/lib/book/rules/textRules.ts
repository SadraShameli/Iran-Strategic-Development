import { foldArabicLetters } from '~/lib/book/persian';
import {
    blockOf,
    isFencedCode,
    isTable,
    type SourceBlock,
} from '~/lib/book/rules/blocks';
import { BlockRewriteRule } from '~/lib/book/rules/Rule';

const TABLE_PIPE = '|';
const MIN_TABLE_LINES = 3;

export class EmptyHeaderTableRule extends BlockRewriteRule {
    protected rewrite(block: SourceBlock): SourceBlock {
        const [header, delimiter, firstRow, ...rows] = block.lines;
        return header === undefined ||
            delimiter === undefined ||
            firstRow === undefined ||
            block.lines.length < MIN_TABLE_LINES ||
            !isTable(block) ||
            header.replaceAll(TABLE_PIPE, '').trim() !== ''
            ? block
            : blockOf(promotedHeader(firstRow), delimiter, ...rows);
    }
}

export class PersianLettersRule extends BlockRewriteRule {
    protected rewrite(block: SourceBlock): SourceBlock {
        if (isFencedCode(block)) return block;
        const lines = block.lines.map((line) =>
            foldArabicLetters(line.normalize('NFC')),
        );
        return lines.every((line, index) => line === block.lines[index])
            ? block
            : blockOf(...lines);
    }
}

function promotedHeader(row: string): string {
    const cells = row
        .trim()
        .replaceAll(/^\|+|\|+$/gu, '')
        .split(TABLE_PIPE)
        .map((cell) => cell.replaceAll('**', ''));
    return `${TABLE_PIPE}${cells.join(TABLE_PIPE)}${TABLE_PIPE}`;
}
