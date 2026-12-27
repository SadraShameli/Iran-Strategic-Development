export enum BookCheckCode {
    ArabicLetters = 'arabic-letters',
    ChapterReference = 'chapter-reference',
    Emoji = 'emoji',
    LeftoverText = 'leftover-text',
    LostLink = 'lost-link',
    ManifestFilesExist = 'manifest-files-exist',
    ManualChapterLabel = 'manual-chapter-label',
    OrphanChapterFile = 'orphan-chapter-file',
    RawHtml = 'raw-html',
    SingleChapterHeading = 'single-chapter-heading',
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
