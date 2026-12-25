import type { MessageKey } from '~/lib/i18n/Translator';

import { BlockKind } from '~/lib/book/snapshot';

export const BLOCK_KIND_LABELS: Readonly<
    Record<BlockKind, MessageKey<'search'>>
> = {
    [BlockKind.Code]: 'blockKinds.code',
    [BlockKind.Heading]: 'blockKinds.heading',
    [BlockKind.ListItem]: 'blockKinds.listItem',
    [BlockKind.Paragraph]: 'blockKinds.paragraph',
    [BlockKind.Quote]: 'blockKinds.quote',
    [BlockKind.TableRow]: 'blockKinds.tableRow',
};

export const EVERYWHERE = 'all';
