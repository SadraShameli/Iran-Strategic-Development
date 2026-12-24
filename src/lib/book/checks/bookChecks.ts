import {
    BookCheckCode,
    BookFindingVariant,
} from '~/lib/book/checks/bookCheckCodes';
import {
    Check,
    type Finding,
    type FindingDetail,
    Severity,
} from '~/lib/book/checks/Check';
import { CheckSuite } from '~/lib/book/checks/CheckSuite';
import { countOf } from '~/lib/book/corpus/displayText';
import { findLeftovers } from '~/lib/book/corpus/signals';
import { chapterLabel, partLabel } from '~/lib/book/labels';
import {
    anchorsOf,
    type InlineLink,
    LinkKind,
    linksIn,
} from '~/lib/book/links';
import {
    type BookManifest,
    manifestChapters,
    manifestParts,
    writtenEntries,
} from '~/lib/book/manifest';
import {
    isContentBlock,
    parseMarkdownBlocks,
    plainText,
} from '~/lib/book/markdown';
import { type BookReference, referencesIn } from '~/lib/book/references';
import { BlockKind, EntryKind } from '~/lib/book/snapshot';

export interface BookUnderCheck {
    readonly chapters: readonly BookChapterSource[];
    readonly contentFiles: readonly string[];
    readonly manifest: BookManifest;
    readonly manifestFile: string;
}

interface BookChapterSource {
    readonly file: string;
    readonly text: null | string;
}

type BookFinding = Finding<BookCheckCode>;

interface ProseLine {
    readonly number: number;
    readonly text: string;
}

const CHAPTER_LEVEL = 1;
const FENCE = /^ {0,3}(?:`{3,}|~{3,})/u;
const BLOCK_MARKERS = /^\s*(?:>\s*)*(?:(?:[*+-]|\d{1,9}[).])\s+)?/u;
const TITLE_LINE = /^ {0,3}#[\t ]/u;
const SUBHEADING_LINE = /^ {0,3}#{2,6}[\t ]/u;
const LABEL_POSITION =
    /^ {0,3}#{2,6}[\t ]+(?:[\p{N}ـ.)–-]+[\t ]+)?$|[:：][\t ]*$/u;
const ARABIC_LETTERS = /[كي]/u;
const RAW_HTML = /<\/?[a-z][\da-z-]*(?:\s[^>]*)?\/?>/iu;
const EMOJI = /\p{Emoji_Presentation}|\p{Extended_Pictographic}️/u;
const ELLIPSIS = /…$/u;

abstract class BookCheck extends Check<BookUnderCheck, BookCheckCode> {}

abstract class ChapterCheck extends BookCheck {
    inspect(book: BookUnderCheck): BookFinding[] {
        return book.chapters.flatMap((chapter) =>
            chapter.text === null
                ? []
                : this.inspectChapter(chapter.file, chapter.text),
        );
    }

    protected abstract inspectChapter(
        file: string,
        text: string,
    ): BookFinding[];
}

abstract class LineCheck extends ChapterCheck {
    protected abstract readonly message: string;

    protected inspectChapter(file: string, text: string): BookFinding[] {
        return proseLines(text)
            .filter((line) => this.matches(line.text))
            .map((line) =>
                this.finding(this.message, { file, line: line.number }),
            );
    }

    protected abstract matches(text: string): boolean;
}

class ArabicLettersCheck extends LineCheck {
    readonly code = BookCheckCode.ArabicLetters;
    protected readonly message = 'uses Arabic ي or ك; write Persian ی and ک';
    readonly severity = Severity.Warning;

    protected matches(text: string): boolean {
        return ARABIC_LETTERS.test(text);
    }
}

class ChapterReferenceCheck extends BookCheck {
    readonly code = BookCheckCode.ChapterReference;
    readonly severity = Severity.Warning;

    inspect(book: BookUnderCheck): BookFinding[] {
        const places = placesOf(book);
        return book.chapters.flatMap((chapter) =>
            chapter.text === null
                ? []
                : proseLines(chapter.text)
                      .filter((line) => !TITLE_LINE.test(line.text))
                      .flatMap((line) =>
                          referencesIn(line.text)
                              .filter(
                                  (reference) =>
                                      !isPartLabel(line.text, reference),
                              )
                              .map((reference) =>
                                  this.finding(
                                      describeReference(reference, places),
                                      {
                                          detail: referenceDetail(
                                              reference,
                                              places,
                                          ),
                                          file: chapter.file,
                                          line: line.number,
                                      },
                                  ),
                              ),
                      ),
        );
    }
}

class EmojiCheck extends LineCheck {
    readonly code = BookCheckCode.Emoji;
    protected readonly message =
        'contains an emoji; the book uses words instead';
    readonly severity = Severity.Warning;

    protected matches(text: string): boolean {
        return EMOJI.test(text);
    }
}

class LeftoverTextCheck extends ChapterCheck {
    readonly code = BookCheckCode.LeftoverText;
    readonly severity = Severity.Warning;

    protected inspectChapter(file: string, text: string): BookFinding[] {
        const lines = proseLines(text).map((line) => ({
            number: line.number,
            text: plainText(line.text.replace(BLOCK_MARKERS, '')),
        }));
        const { notes, pasted } = findLeftovers(lines.map((line) => line.text));
        const traces = [
            ...(pasted.count > 0
                ? [countOf(pasted.count, 'pasted passage')]
                : []),
            ...(notes.count > 0 ? [countOf(notes.count, 'leftover note')] : []),
        ];
        if (traces.length === 0) return [];
        const sample = (pasted.samples[0] ?? notes.samples[0] ?? '').replace(
            ELLIPSIS,
            '',
        );
        return [
            this.finding(
                `still contains ${traces.join(' and ')}; remove them`,
                {
                    detail: leftoverDetail(pasted.count, notes.count),
                    file,
                    line: lines.find((line) => line.text.startsWith(sample))
                        ?.number,
                    samples: [...pasted.samples, ...notes.samples],
                },
            ),
        ];
    }
}

class LostLinkCheck extends ChapterCheck {
    readonly code = BookCheckCode.LostLink;
    readonly severity = Severity.Warning;

    protected inspectChapter(file: string, text: string): BookFinding[] {
        const anchors = anchorsOf(parseMarkdownBlocks(text));
        return proseLines(text).flatMap(({ number, text: line }) =>
            linksIn(line).flatMap((link) => {
                const problem = lostLinkProblem(link, anchors);
                return problem === null
                    ? []
                    : [
                          this.finding(problem.message, {
                              detail: problem.detail,
                              file,
                              line: number,
                          }),
                      ];
            }),
        );
    }
}

class ManifestFilesExistCheck extends BookCheck {
    readonly code = BookCheckCode.ManifestFilesExist;
    readonly severity = Severity.Error;

    inspect(book: BookUnderCheck): BookFinding[] {
        return writtenEntries(book.manifest).flatMap((chapter) => {
            const source = book.chapters.find((entry) =>
                entry.file.endsWith(`/${chapter.file}`),
            );
            if (source !== undefined && source.text !== null) return [];
            const file = source?.file ?? chapter.file;
            return [
                this.finding(
                    `lists ${chapter.file}, but ${file} does not exist`,
                    {
                        detail: {
                            values: { entry: chapter.file, file },
                            variant: BookFindingVariant.FileMissing,
                        },
                        file: book.manifestFile,
                    },
                ),
            ];
        });
    }
}

class ManualChapterLabelCheck extends ChapterCheck {
    readonly code = BookCheckCode.ManualChapterLabel;
    readonly severity = Severity.Error;

    protected inspectChapter(file: string, text: string): BookFinding[] {
        const heading = parseMarkdownBlocks(text).find(
            (block) =>
                block.kind === BlockKind.Heading &&
                block.level === CHAPTER_LEVEL,
        );
        if (heading === undefined || !hasChapterLabelFirst(heading.text)) {
            return [];
        }
        return [
            this.finding(
                'starts with a chapter label; labels like «فصل ششم» are added automatically, so write only the title',
                { file, line: heading.line },
            ),
        ];
    }
}

class OrphanChapterFileCheck extends BookCheck {
    readonly code = BookCheckCode.OrphanChapterFile;
    readonly severity = Severity.Warning;

    inspect(book: BookUnderCheck): BookFinding[] {
        const directory = contentDirectoryOf(book);
        const listed = new Set(
            writtenEntries(book.manifest).map(
                (entry) => `${directory}${entry.file}`,
            ),
        );
        return book.contentFiles
            .filter((file) => !listed.has(file))
            .map((file) =>
                this.finding(
                    'is not listed in book.yml, so it is not part of the book',
                    { file },
                ),
            );
    }
}

class RawHtmlCheck extends LineCheck {
    readonly code = BookCheckCode.RawHtml;
    protected readonly message = 'contains HTML; use Markdown instead';
    readonly severity = Severity.Warning;

    protected matches(text: string): boolean {
        return RAW_HTML.test(text);
    }
}

class SingleChapterHeadingCheck extends ChapterCheck {
    readonly code = BookCheckCode.SingleChapterHeading;
    readonly severity = Severity.Error;

    protected inspectChapter(file: string, text: string): BookFinding[] {
        const blocks = parseMarkdownBlocks(text).filter(isContentBlock);
        const chapterHeadings = blocks.filter(
            (block) =>
                block.kind === BlockKind.Heading &&
                block.level === CHAPTER_LEVEL,
        );
        const [first] = blocks;
        const isOpensWithHeading =
            first?.kind === BlockKind.Heading && first.level === CHAPTER_LEVEL;
        return [
            ...(isOpensWithHeading
                ? []
                : [
                      this.finding(
                          'must start with one # heading that holds the chapter title',
                          {
                              detail: {
                                  values: {},
                                  variant: BookFindingVariant.TitleMissing,
                              },
                              file,
                              line: 1,
                          },
                      ),
                  ]),
            ...chapterHeadings.slice(1).map((heading) =>
                this.finding('has a second # heading; use ## for sections', {
                    detail: {
                        values: {},
                        variant: BookFindingVariant.TitleRepeated,
                    },
                    file,
                    line: heading.line,
                }),
            ),
        ];
    }
}

export const BOOK_CHECKS = new CheckSuite<BookUnderCheck, BookCheckCode>([
    new ManifestFilesExistCheck(),
    new OrphanChapterFileCheck(),
    new SingleChapterHeadingCheck(),
    new ManualChapterLabelCheck(),
    new ArabicLettersCheck(),
    new LeftoverTextCheck(),
    new RawHtmlCheck(),
    new EmojiCheck(),
    new ChapterReferenceCheck(),
    new LostLinkCheck(),
]);

interface BookPlaces {
    readonly chapters: ReadonlyMap<number, string>;
    readonly parts: ReadonlyMap<number, string>;
}

function anchorIn(target: string): string {
    const anchor = target.slice(1);
    try {
        return decodeURIComponent(anchor);
    } catch {
        return anchor;
    }
}

function contentDirectoryOf(book: BookUnderCheck): string {
    return book.manifestFile.replace(/[^/]+$/u, '');
}

function describeReference(
    reference: BookReference,
    places: BookPlaces,
): string {
    const now = placeNow(reference, places);
    return now === undefined
        ? `mentions «${reference.text}», but the book has no ${reference.kind} ${reference.number}`
        : `mentions «${reference.text}», which is now «${now}»`;
}

function hasChapterLabelFirst(text: string): boolean {
    const [first] = referencesIn(text);
    return first?.index === 0 && first.kind === EntryKind.Chapter;
}

function headingTitle(text: string): null | string {
    const heading = parseMarkdownBlocks(text).find(
        (block) =>
            block.kind === BlockKind.Heading && block.level === CHAPTER_LEVEL,
    );
    return heading?.text ?? null;
}

function isPartLabel(line: string, reference: BookReference): boolean {
    return (
        reference.kind === EntryKind.Part &&
        SUBHEADING_LINE.test(line) &&
        LABEL_POSITION.test(line.slice(0, reference.index))
    );
}

function leftoverDetail(pasted: number, notes: number): FindingDetail {
    if (notes === 0) {
        return {
            values: { pasted },
            variant: BookFindingVariant.LeftoverPasted,
        };
    }
    return pasted === 0
        ? { values: { notes }, variant: BookFindingVariant.LeftoverNotes }
        : {
              values: { notes, pasted },
              variant: BookFindingVariant.LeftoverPastedAndNotes,
          };
}

function lostLinkProblem(
    { kind, target }: InlineLink,
    anchors: ReadonlySet<string>,
): null | { readonly detail: FindingDetail; readonly message: string } {
    if (kind === LinkKind.Image) {
        return {
            detail: { values: {}, variant: BookFindingVariant.ImageLeftOut },
            message:
                'contains an image; the book shows only its description, not the image',
        };
    }
    if (target === '') {
        return {
            detail: { values: {}, variant: BookFindingVariant.LinkEmpty },
            message: 'contains a link without an address',
        };
    }
    if (!target.startsWith('#') || anchors.has(anchorIn(target))) return null;
    return {
        detail: {
            values: { target },
            variant: BookFindingVariant.AnchorMissing,
        },
        message: `links to ${target}, but this chapter has no such heading`,
    };
}

function named(label: string, title: null | string | undefined): string {
    return title === null || title === undefined || title.length === 0
        ? label
        : `${label}: ${title}`;
}

function placeNow(
    reference: BookReference,
    places: BookPlaces,
): string | undefined {
    return (
        reference.kind === EntryKind.Chapter ? places.chapters : places.parts
    ).get(reference.number);
}

function placesOf(book: BookUnderCheck): BookPlaces {
    const directory = contentDirectoryOf(book);
    const titles = new Map(
        book.chapters.map((chapter) => [
            chapter.file,
            chapter.text === null ? null : headingTitle(chapter.text),
        ]),
    );
    return {
        chapters: new Map(
            manifestChapters(book.manifest).map((chapter) => [
                chapter.number,
                named(
                    chapterLabel(chapter.number),
                    chapter.planned
                        ? chapter.title
                        : titles.get(`${directory}${chapter.file}`),
                ),
            ]),
        ),
        parts: new Map(
            manifestParts(book.manifest).map((part) => [
                part.number,
                named(partLabel(part.number), part.title),
            ]),
        ),
    };
}

function proseLines(text: string): ProseLine[] {
    const lines: ProseLine[] = [];
    let isFenced = false;
    for (const [index, line] of text.split(/\r?\n/u).entries()) {
        if (FENCE.test(line)) {
            isFenced = !isFenced;
        } else if (!isFenced && line.trim() !== '') {
            lines.push({ number: index + 1, text: line });
        }
    }
    return lines;
}

function referenceDetail(
    reference: BookReference,
    places: BookPlaces,
): FindingDetail {
    const now = placeNow(reference, places);
    const { kind, number, text } = reference;
    if (now !== undefined) {
        return {
            values: { now, reference: text },
            variant: BookFindingVariant.ReferenceNow,
        };
    }
    return {
        values: { number, reference: text },
        variant:
            kind === EntryKind.Chapter
                ? BookFindingVariant.ReferenceToNoChapter
                : BookFindingVariant.ReferenceToNoPart,
    };
}
