import {
    BookCheckCode,
    BookFindingVariant,
    MANIFEST_CODE,
} from '~/lib/book/checks/bookCheckCodes';
import { type FindingDetail, Severity } from '~/lib/book/checks/Check';
import { ManifestIssueCode } from '~/lib/book/checks/manifestIssueCodes';
import { EditRefusalCode } from '~/lib/book/editing/editRefusals';
import { entryName } from '~/lib/book/labels';
import { type BookSnapshot, EntryKind } from '~/lib/book/snapshot';
import type { MessageKey, Translator } from '~/lib/i18n/Translator';

export type NumberedBook = Pick<BookSnapshot, 'chapters' | 'parts'>;

export interface ReportedFinding {
    readonly code: string;
    readonly detail?: FindingDetail | undefined;
    readonly message: string;
}

export interface ReportedRefusal {
    readonly detail?: FindingDetail;
    readonly error: string;
}

type ChecksKey = MessageKey<'checks'>;

const TEXT_BY_CODE: ReadonlyMap<string, ChecksKey> = new Map([
    [BookCheckCode.ArabicLetters, 'findings.arabicLetters'],
    [BookCheckCode.Emoji, 'findings.emoji'],
    [BookCheckCode.ManualChapterLabel, 'findings.manualChapterLabel'],
    [BookCheckCode.OrphanChapterFile, 'findings.orphanChapterFile'],
    [BookCheckCode.RawHtml, 'findings.rawHtml'],
    [MANIFEST_CODE, 'findings.manifest'],
] satisfies [string, ChecksKey][]);

const TEXT_BY_VARIANT: ReadonlyMap<string, ChecksKey> = new Map(
    Object.entries({
        [BookFindingVariant.AnchorMissing]: 'findings.anchorMissing',
        [BookFindingVariant.FileMissing]: 'findings.fileMissing',
        [BookFindingVariant.ImageLeftOut]: 'findings.imageLeftOut',
        [BookFindingVariant.LeftoverNotes]: 'findings.leftoverNotes',
        [BookFindingVariant.LeftoverPasted]: 'findings.leftoverPasted',
        [BookFindingVariant.LeftoverPastedAndNotes]:
            'findings.leftoverPastedAndNotes',
        [BookFindingVariant.LinkEmpty]: 'findings.linkEmpty',
        [BookFindingVariant.ReferenceNow]: 'findings.referenceNow',
        [BookFindingVariant.ReferenceToNoChapter]:
            'findings.referenceToNoChapter',
        [BookFindingVariant.ReferenceToNoPart]: 'findings.referenceToNoPart',
        [BookFindingVariant.TitleMissing]: 'findings.titleMissing',
        [BookFindingVariant.TitleRepeated]: 'findings.titleRepeated',
        [ManifestIssueCode.ChapterFile]: 'manifestIssues.chapterFile',
        [ManifestIssueCode.ChapterForm]: 'manifestIssues.chapterForm',
        [ManifestIssueCode.ContentsEmpty]: 'manifestIssues.contentsEmpty',
        [ManifestIssueCode.EntryForm]: 'manifestIssues.entryForm',
        [ManifestIssueCode.FieldEmpty]: 'manifestIssues.fieldEmpty',
        [ManifestIssueCode.FieldMissing]: 'manifestIssues.fieldMissing',
        [ManifestIssueCode.FieldUnknown]: 'manifestIssues.fieldUnknown',
        [ManifestIssueCode.FieldWrong]: 'manifestIssues.fieldWrong',
        [ManifestIssueCode.FileRepeated]: 'manifestIssues.fileRepeated',
        [ManifestIssueCode.Missing]: 'manifestIssues.missing',
        [ManifestIssueCode.NoteChoice]: 'manifestIssues.noteChoice',
        [ManifestIssueCode.NoteFile]: 'manifestIssues.noteFile',
        [ManifestIssueCode.Other]: 'manifestIssues.other',
        [ManifestIssueCode.PlannedTitle]: 'manifestIssues.plannedTitle',
        [ManifestIssueCode.Syntax]: 'manifestIssues.syntax',
        [ManifestIssueCode.WithoutFields]: 'manifestIssues.withoutFields',
    } satisfies Record<BookFindingVariant | ManifestIssueCode, ChecksKey>),
);

const TEXT_BY_REFUSAL: ReadonlyMap<string, ChecksKey> = new Map(
    Object.entries({
        [EditRefusalCode.AlreadyListed]: 'refusals.alreadyListed',
        [EditRefusalCode.AlreadyWritten]: 'refusals.alreadyWritten',
        [EditRefusalCode.CannotRename]: 'refusals.cannotRename',
        [EditRefusalCode.EntryGone]: 'refusals.entryGone',
        [EditRefusalCode.FileAppeared]: 'refusals.fileAppeared',
        [EditRefusalCode.FileChanged]: 'refusals.fileChanged',
        [EditRefusalCode.FileMissing]: 'refusals.fileMissing',
        [EditRefusalCode.ManifestChanged]: 'refusals.manifestChanged',
        [EditRefusalCode.ManifestInvalid]: 'refusals.manifestInvalid',
        [EditRefusalCode.ManifestMissing]: 'refusals.manifestMissing',
        [EditRefusalCode.ManifestWouldBreak]: 'refusals.manifestWouldBreak',
        [EditRefusalCode.NextToItself]: 'refusals.nextToItself',
        [EditRefusalCode.NoChapterList]: 'refusals.noChapterList',
        [EditRefusalCode.NoContents]: 'refusals.noContents',
        [EditRefusalCode.NotWritten]: 'refusals.notWritten',
        [EditRefusalCode.TitleNeeded]: 'refusals.titleNeeded',
        [EditRefusalCode.TopLevelOnly]: 'refusals.topLevelOnly',
        [EditRefusalCode.UndoTooLate]: 'refusals.undoTooLate',
        [EditRefusalCode.WrittenInFile]: 'refusals.writtenInFile',
    } satisfies Record<EditRefusalCode, ChecksKey>),
);

const NAME_BY_CODE: ReadonlyMap<string, ChecksKey> = new Map(
    Object.entries({
        [BookCheckCode.ArabicLetters]: 'names.arabicLetters',
        [BookCheckCode.ChapterReference]: 'names.chapterReference',
        [BookCheckCode.Emoji]: 'names.emoji',
        [BookCheckCode.LeftoverText]: 'names.leftoverText',
        [BookCheckCode.LostLink]: 'names.lostLink',
        [BookCheckCode.ManifestFilesExist]: 'names.manifestFilesExist',
        [BookCheckCode.ManualChapterLabel]: 'names.manualChapterLabel',
        [BookCheckCode.OrphanChapterFile]: 'names.orphanChapterFile',
        [BookCheckCode.RawHtml]: 'names.rawHtml',
        [BookCheckCode.SingleChapterHeading]: 'names.singleChapterHeading',
        [MANIFEST_CODE]: 'names.manifest',
    } satisfies Record<BookCheckCode | typeof MANIFEST_CODE, ChecksKey>),
);

export const SEVERITY_NAME: Readonly<Record<Severity, ChecksKey>> = {
    [Severity.Error]: 'severity.error',
    [Severity.Info]: 'severity.info',
    [Severity.Warning]: 'severity.warning',
};

export function findingName(code: string, t: Translator<'checks'>): string {
    const key = NAME_BY_CODE.get(code);
    return key === undefined ? code : t(key);
}

export function findingText(
    { code, detail, message }: ReportedFinding,
    t: Translator<'checks'>,
    book: null | NumberedBook = null,
): string {
    const key = detail
        ? TEXT_BY_VARIANT.get(detail.variant)
        : TEXT_BY_CODE.get(code);
    return key === undefined
        ? t('unknown', { code, message })
        : t(key, { message, ...detail?.values, ...nameNow(detail, book) });
}

export function refusalText(
    { detail, error }: ReportedRefusal,
    t: Translator<'checks'>,
): string {
    const key = detail && TEXT_BY_REFUSAL.get(detail.variant);
    return key === undefined
        ? t('refusals.unknown', { message: error })
        : t(key, { ...detail?.values });
}

function nameNow(
    detail: FindingDetail | undefined,
    book: null | NumberedBook,
): { readonly now?: string } {
    if (detail?.variant !== BookFindingVariant.ReferenceNow) return {};
    const { kind, number } = detail.values;
    const entries = kind === EntryKind.Part ? book?.parts : book?.chapters;
    const entry = entries?.find((candidate) => candidate.number === number);
    return entry === undefined ? {} : { now: entryName(entry) };
}
