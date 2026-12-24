import { isLeftoverNote, isPastedText } from '~/lib/book/corpus/signals';
import { plainText } from '~/lib/book/markdown';
import {
    blockText,
    boldBlock,
    type Heading,
    headingBlock,
    headingOf,
    isQuote,
    type SourceBlock,
} from '~/lib/book/rules/blocks';
import { Rule, type RuleOutcome } from '~/lib/book/rules/Rule';

const CHAPTER_MARKER = /^(?:پپ)?فصل\s+\S+\s*$/u;
const STRAY_PREFIX = /^پپ/u;
const MANUSCRIPT_SEPARATOR = /^\**[—–-]{5,}\**$/u;
const ORDINAL_LABEL =
    /^\S+ (?:نخست|اول|دوم|سوم|چهارم|پنجم|ششم|هفتم|هشتم|نهم|دهم|یازدهم|دوازدهم)$/u;
const NUMBERED = /^[۰-۹0-9]+(?:[ـ.-][۰-۹0-9]+)*[.)]?\s/u;
const FORMULA_START = /^[+=]/u;
const MAX_LABEL_WORDS = 3;
const MAX_HEADING_LEVEL = 6;
const NOTE_START = 'این نسخه';

export class ManuscriptHeadingRule extends Rule {
    apply(blocks: readonly SourceBlock[]): RuleOutcome {
        const result: SourceBlock[] = [];
        let index = 0;
        while (index < blocks.length) {
            const block = blocks[index];
            if (block === undefined) break;
            const heading = headingOf(block);
            const next = headingAt(blocks, index + 1);
            if (heading === null) {
                result.push(block);
                index++;
            } else if (next !== null && isChapterMarker(heading)) {
                result.push(
                    headingBlock(
                        1,
                        `${heading.text.replace(STRAY_PREFIX, '')}: ${next.text}`,
                    ),
                );
                index += 2;
                for (
                    let subtitle = headingAt(blocks, index);
                    subtitle !== null && subtitle.level > 1;
                    subtitle = headingAt(blocks, index)
                ) {
                    result.push(boldBlock(subtitle.text));
                    index++;
                }
            } else if (next !== null && isLabelFor(heading, next)) {
                result.push(
                    headingBlock(
                        heading.level + 1,
                        `${heading.text}: ${next.text}`,
                    ),
                );
                index += 2;
            } else if (
                FORMULA_START.test(heading.text) ||
                (next !== null && FORMULA_START.test(next.text))
            ) {
                result.push(boldBlock(heading.text));
                index++;
            } else {
                result.push(
                    headingBlock(
                        Math.min(heading.level + 1, MAX_HEADING_LEVEL),
                        heading.text,
                    ),
                );
                index++;
            }
        }
        return { blocks: result, removed: [] };
    }
}

export class ManuscriptMetaRule extends Rule {
    apply(blocks: readonly SourceBlock[]): RuleOutcome {
        const kept: SourceBlock[] = [];
        const removed: SourceBlock[] = [];
        for (const block of blocks) {
            const heading = headingOf(block);
            if (heading !== null && isChapterMarker(heading)) {
                removed.push(...takePastedText(kept));
            }
            kept.push(block);
        }
        const blocksWithoutNotes = kept.filter((block) => {
            const isNote = isManuscriptMeta(block);
            if (isNote) removed.push(block);
            return !isNote;
        });
        return { blocks: blocksWithoutNotes, removed };
    }
}

function headingAt(
    blocks: readonly SourceBlock[],
    index: number,
): Heading | null {
    const block = blocks[index];
    return block === undefined ? null : headingOf(block);
}

function isChapterMarker(heading: Heading): boolean {
    return CHAPTER_MARKER.test(heading.text);
}

function isLabelFor(label: Heading, title: Heading): boolean {
    const isShortUnnumberedLabel =
        title.level < label.level &&
        !NUMBERED.test(label.text) &&
        label.text.split(/\s+/u).filter((word) => word !== '').length <=
            MAX_LABEL_WORDS;
    const isOrdinalLabel =
        title.level <= label.level && ORDINAL_LABEL.test(label.text);
    return isShortUnnumberedLabel || isOrdinalLabel;
}

function isLeftoverText(block: SourceBlock): boolean {
    const text = plainText(blockText(block));
    return isPastedText(text) || isLeftoverNote(text);
}

function isManuscriptMeta(block: SourceBlock): boolean {
    const text = trimSpacesAndDots(blockText(block).replaceAll('*', ''));
    return isSeparatorLine(block) || text.startsWith(NOTE_START) || text === '';
}

function isSeparatorLine(block: SourceBlock): boolean {
    return MANUSCRIPT_SEPARATOR.test((block.lines[0] ?? '').trim());
}

function takePastedText(kept: SourceBlock[]): SourceBlock[] {
    let start = kept.length;
    for (
        let previous = kept[start - 1];
        previous !== undefined &&
        headingOf(previous) === null &&
        !isQuote(previous);
        previous = kept[start - 1]
    ) {
        start--;
    }
    const run = kept.slice(start);
    const separatorAt = run.findIndex((block) => isSeparatorLine(block));
    const isPasted = (block: SourceBlock, index: number): boolean =>
        (separatorAt !== -1 && index >= separatorAt) || isLeftoverText(block);
    kept.splice(
        start,
        run.length,
        ...run.filter((block, index) => !isPasted(block, index)),
    );
    return run.filter((block, index) => isPasted(block, index));
}

function trimSpacesAndDots(text: string): string {
    return text.replaceAll(/^[ .]+|[ .]+$/gu, '');
}
