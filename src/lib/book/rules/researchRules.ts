import {
    isLeftoverNote,
    isPastedText,
    isSeparator,
    SEPARATOR_REACH,
} from '~/lib/book/corpus/signals';
import { PERSIAN_ORDINAL_PATTERN } from '~/lib/book/labels';
import { countWords, plainText } from '~/lib/book/markdown';
import {
    blockOf,
    blockText,
    boldBlock,
    type Heading,
    headingBlock,
    headingOf,
    type SourceBlock,
} from '~/lib/book/rules/blocks';
import { Rule, type RuleOutcome } from '~/lib/book/rules/Rule';

enum HeadingFate {
    Drop = 'drop',
    Bold = 'bold',
    PartTitle = 'part-title',
    Section = 'section',
    Subsection = 'subsection',
    Keep = 'keep',
}

const THEMATIC_BREAK = '---';
const BARE_NOTE_OPENER = /^این نسخه:?$/u;
const SENTENCE_END = /[.:؛،]$/u;
const MAX_HEADING_WORDS = 12;
const PART_CODE = String.raw`(?:P\d\d(?:-RC\d\d)?|RC\d\d-S\d+|C\d\d|UNIT\s+\d+[A-Z]?|(?:خوشه|مرحله)\s+[0-9۰-۹]+|بخش\s+(?:صفر|${PERSIAN_ORDINAL_PATTERN}|[0-9۰-۹]+))`;
const PART_TITLE = new RegExp(String.raw`^${PART_CODE}\s*[ـ—]\s*\S.*$`, 'u');
const BARE_PART_CODE = new RegExp(`^${PART_CODE}$`, 'u');
const FORMULA = /[=≠←→↔]| \/ /u;
const SECTION_NUMBER = /^[0-9۰-۹]+[.)]\s/u;
const SUBSECTION_NUMBER = /^[0-9۰-۹]+[ـ.-][0-9۰-۹]+/u;
const ASCII_ONLY = /^[ -~]+$/u;
const MAX_LABEL_TOKENS = 3;
const VERDICT_WORDS: ReadonlySet<string> = new Set([
    'rule',
    'therefore',
    'verdict',
    'بنابراین',
    'حکم',
    'علت',
    'نتیجه',
]);
const LEADING_WORD = /^[^\s:،؛.]+/u;
const PART_LEVEL = 1;
const SECTION_LEVEL = 2;
const SUBSECTION_LEVEL = 3;
const DEEPEST_LEVEL = 4;

export class LeftoverTextRule extends Rule {
    apply(blocks: readonly SourceBlock[]): RuleOutcome {
        const separators = new Set(
            blocks
                .map((block, index) => (isSeparatorBlock(block) ? index : -1))
                .filter((index) => index !== -1),
        );
        const afterSeparator = reach(separators, 1);
        const beforeSeparator = reach(separators, -1);
        const kept: SourceBlock[] = [];
        const removed: SourceBlock[] = [];
        for (const [index, block] of blocks.entries()) {
            if (separators.has(index)) {
                kept.push(blockOf(THEMATIC_BREAK));
                continue;
            }
            const isOpening = afterSeparator.has(index);
            const isClosing =
                beforeSeparator.has(index) ||
                index >= blocks.length - SEPARATOR_REACH;
            const isPasted =
                (isOpening || isClosing) &&
                isLeftoverText(plainText(blockText(block)), isOpening);
            (isPasted ? removed : kept).push(block);
        }
        return { blocks: kept, removed };
    }
}

export class ResearchHeadingRule extends Rule {
    apply(blocks: readonly SourceBlock[]): RuleOutcome {
        const kept: SourceBlock[] = [];
        const removed: SourceBlock[] = [];
        for (const block of blocks) {
            const heading = headingOf(block);
            if (heading === null) {
                kept.push(block);
                continue;
            }
            const fate = fateOf(heading);
            if (fate === HeadingFate.Drop) {
                removed.push(block);
            } else {
                kept.push(rewriteHeading(heading, fate));
            }
        }
        return { blocks: kept, removed };
    }
}

function fateOf(heading: Heading): HeadingFate {
    const text = plainText(heading.text);
    if (text === '') return HeadingFate.Drop;
    if (SENTENCE_END.test(text) || countWords(text) > MAX_HEADING_WORDS) {
        return HeadingFate.Bold;
    }
    if (PART_TITLE.test(text)) return HeadingFate.PartTitle;
    if (BARE_PART_CODE.test(text) || FORMULA.test(text)) {
        return HeadingFate.Bold;
    }
    if (SECTION_NUMBER.test(text)) return HeadingFate.Section;
    if (SUBSECTION_NUMBER.test(text)) return HeadingFate.Subsection;
    return isAsciiLabel(text) || isVerdict(text)
        ? HeadingFate.Bold
        : HeadingFate.Keep;
}

function isAsciiLabel(text: string): boolean {
    if (!ASCII_ONLY.test(text)) return false;
    const isAllCaps = /[A-Z]/u.test(text) && !/[a-z]/u.test(text);
    return isAllCaps || countWords(text) <= MAX_LABEL_TOKENS;
}

function isLeftoverText(text: string, isOpening: boolean): boolean {
    const isNote = isLeftoverNote(text) && !BARE_NOTE_OPENER.test(text);
    return isNote || (isOpening && isPastedText(text));
}

function isSeparatorBlock(block: SourceBlock): boolean {
    const [line, ...rest] = block.lines;
    return line !== undefined && rest.length === 0 && isSeparator(line);
}

function isVerdict(text: string): boolean {
    const word = LEADING_WORD.exec(text)?.[0].toLowerCase();
    return word !== undefined && VERDICT_WORDS.has(word);
}

function reach(
    separators: ReadonlySet<number>,
    direction: -1 | 1,
): Set<number> {
    const indexes = new Set<number>();
    for (const separator of separators) {
        for (let offset = 1; offset <= SEPARATOR_REACH; offset++) {
            indexes.add(separator + direction * offset);
        }
    }
    return indexes;
}

function rewriteHeading(
    heading: Heading,
    fate: Exclude<HeadingFate, HeadingFate.Drop>,
): SourceBlock {
    switch (fate) {
        case HeadingFate.Bold: {
            return boldBlock(heading.text);
        }
        case HeadingFate.Keep: {
            return headingBlock(
                Math.min(heading.level + 1, DEEPEST_LEVEL),
                heading.text,
            );
        }
        case HeadingFate.PartTitle: {
            return headingBlock(PART_LEVEL, heading.text);
        }
        case HeadingFate.Section: {
            return headingBlock(SECTION_LEVEL, heading.text);
        }
        case HeadingFate.Subsection: {
            return headingBlock(SUBSECTION_LEVEL, heading.text);
        }
    }
}
