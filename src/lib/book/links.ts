import type { MarkdownBlock } from '~/lib/book/markdown';

import { BlockKind } from '~/lib/book/snapshot';

export enum LinkKind {
    Image = 'image',
    Link = 'link',
}

export interface InlineLink {
    readonly kind: LinkKind;
    readonly target: string;
}

const CODE = /(?<!`)(`+)(?!`).+?(?<!`)\1(?!`)/gu;
const INLINE_LINK =
    /(?<!\\)(?<image>!?)\[(?:\\.|[^\\[\]]|\[[^\]]*\])*\]\([\t ]*(?:<(?<quoted>[^<>]*)>|(?<bare>[^\t )]*))/gu;
const NOT_IN_ANCHOR = /[^\p{L}\p{M}\p{N}_ -]/gu;

export function anchorsOf(
    blocks: readonly Pick<MarkdownBlock, 'kind' | 'text'>[],
): Set<string> {
    const anchors = new Set<string>();
    for (const { kind, text } of blocks) {
        if (kind !== BlockKind.Heading) continue;
        const anchor = text
            .toLowerCase()
            .replaceAll(NOT_IN_ANCHOR, '')
            .replaceAll(' ', '-');
        let unique = anchor;
        for (let copy = 1; anchors.has(unique); copy++) {
            unique = `${anchor}-${copy}`;
        }
        anchors.add(unique);
    }
    return anchors;
}

export function linksIn(line: string): InlineLink[] {
    return [...line.replaceAll(CODE, '').matchAll(INLINE_LINK)].map(
        ({ groups }) => ({
            kind: groups?.image === '!' ? LinkKind.Image : LinkKind.Link,
            target: groups?.quoted ?? groups?.bare ?? '',
        }),
    );
}
