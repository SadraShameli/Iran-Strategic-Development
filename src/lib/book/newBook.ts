import { ManifestIssueCode } from '~/lib/book/checks/manifestIssueCodes';
import type { BookSnapshot } from '~/lib/book/snapshot';
import type { Translations } from '~/lib/book/translations';

export interface NewBook {
    readonly chapter: string;
    readonly chapterTitles?: Translations | undefined;
    readonly title: string;
    readonly titles?: Translations | undefined;
}

export function hasNoBook({
    build,
    version,
}: Pick<BookSnapshot, 'build' | 'version'>): boolean {
    return (
        version === null &&
        build.diagnostics.some(
            ({ detail }) => detail?.variant === ManifestIssueCode.Missing,
        )
    );
}
