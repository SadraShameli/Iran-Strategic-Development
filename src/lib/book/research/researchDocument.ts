import { parse } from 'yaml';
import { z } from 'zod';

import { DocumentKind } from '~/lib/book/corpus/enums';
import { RESEARCH_FOLDERS } from '~/lib/book/corpus/researchArchive';
import { hasResearchIdShape } from '~/lib/book/research/researchPaths';

export interface ResearchDocument {
    readonly body: string;
    readonly bodyStartLine: number;
    readonly id: string;
    readonly kind: DocumentKind;
    readonly source: null | string;
    readonly title: string;
}

export interface ResearchText {
    readonly bodyOffset: number;
    readonly bodyStartLine: number;
    readonly id: string;
    readonly kind: DocumentKind;
    readonly text: string;
    readonly title: string;
}

interface FrontMatter {
    readonly bodyOffset: number;
    readonly bodyStartLine: number;
    readonly kind?: DocumentKind;
    readonly source?: string;
    readonly title?: string;
}

const FENCE = '---';
const OPENING_FENCE = `${FENCE}\n`;
const CLOSING_FENCE = `\n${FENCE}\n`;
const MARKDOWN_EXTENSION = '.md';
const RESEARCH_ID = new RegExp(
    String.raw`^(?:${RESEARCH_FOLDERS.join('|')})/[a-z\d]+(?:-[a-z\d]+)*$`,
    'u',
);

const frontMatterSchema = z.object({
    kind: z.enum(DocumentKind).optional().catch(undefined),
    source: z.string().trim().min(1).optional().catch(undefined),
    title: z.string().trim().min(1).optional().catch(undefined),
});

export function isResearchId(id: string): boolean {
    return hasResearchIdShape(id) && RESEARCH_ID.test(id);
}

export function parseResearchDocument(
    id: string,
    text: string,
): ResearchDocument {
    const {
        bodyOffset,
        bodyStartLine,
        kind = DocumentKind.Unclassified,
        source = null,
        title = id,
    } = frontMatterOf(text);
    return {
        body: text.slice(bodyOffset),
        bodyStartLine,
        id,
        kind,
        source,
        title,
    };
}

export function researchIdOf(file: string): null | string {
    if (!file.endsWith(MARKDOWN_EXTENSION)) return null;
    const id = file.slice(0, -MARKDOWN_EXTENSION.length);
    return isResearchId(id) ? id : null;
}

export function researchTextOf(id: string, text: string): ResearchText {
    const { bodyOffset, bodyStartLine, kind, title = id } = frontMatterOf(text);
    return {
        bodyOffset,
        bodyStartLine,
        id,
        kind: kind ?? DocumentKind.Unclassified,
        text,
        title: title,
    };
}

function fieldsOf(
    yaml: string,
): Omit<FrontMatter, 'bodyOffset' | 'bodyStartLine'> {
    try {
        const result = frontMatterSchema.safeParse(parse(yaml));
        return result.success ? result.data : {};
    } catch {
        return {};
    }
}

function frontMatterOf(text: string): FrontMatter {
    const closing = text.startsWith(OPENING_FENCE)
        ? text.indexOf(CLOSING_FENCE, FENCE.length)
        : -1;
    if (closing === -1) return { bodyOffset: 0, bodyStartLine: 1 };
    const afterFence = closing + CLOSING_FENCE.length;
    const bodyOffset =
        text.charAt(afterFence) === '\n' ? afterFence + 1 : afterFence;
    return {
        ...fieldsOf(text.slice(OPENING_FENCE.length, closing + 1)),
        bodyOffset,
        bodyStartLine: lineAt(text, bodyOffset),
    };
}

function lineAt(text: string, offset: number): number {
    let line = 1;
    for (
        let index = text.indexOf('\n');
        index !== -1 && index < offset;
        index = text.indexOf('\n', index + 1)
    ) {
        line += 1;
    }
    return line;
}
