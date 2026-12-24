export enum BookCheckCode {
    ManifestFilesExist = 'manifest-files-exist',
    OrphanChapterFile = 'orphan-chapter-file',
    SingleChapterHeading = 'single-chapter-heading',
    ManualChapterLabel = 'manual-chapter-label',
    ArabicLetters = 'arabic-letters',
    LeftoverText = 'leftover-text',
    RawHtml = 'raw-html',
    Emoji = 'emoji',
    ChapterReference = 'chapter-reference',
    LostLink = 'lost-link',
}

export enum BookFindingVariant {
    AnchorMissing = 'anchor-missing',
    FileMissing = 'file-missing',
    ImageLeftOut = 'image-left-out',
    LeftoverNotes = 'leftover-notes',
    LeftoverPasted = 'leftover-pasted',
    LeftoverPastedAndNotes = 'leftover-pasted-and-notes',
    LinkEmpty = 'link-empty',
    ReferenceNow = 'reference-now',
    ReferenceToNoChapter = 'reference-to-no-chapter',
    ReferenceToNoPart = 'reference-to-no-part',
    TitleMissing = 'title-missing',
    TitleRepeated = 'title-repeated',
}

export const MANIFEST_CODE = 'manifest';
