import type { BookSnapshot } from '~/lib/book/snapshot';

import { ManifestIssueCode } from '~/lib/book/checks/manifestIssueCodes';

export interface NewBook {
    readonly chapter: string;
    readonly title: string;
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
