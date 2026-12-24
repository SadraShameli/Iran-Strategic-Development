import { parseMarkdownBlocks } from '~/lib/book/markdown';
import { BlockKind } from '~/lib/book/snapshot';

export const CONTENT_DIRECTORY = 'content/book';
const MANIFEST_NAME = 'book.yml';
export const MANIFEST_FILE = `${CONTENT_DIRECTORY}/${MANIFEST_NAME}`;
const CONTENT_ROOT = CONTENT_DIRECTORY.split('/');
const MARKDOWN_EXTENSION = '.md';
const LONGEST_PATH = 240;
const FIRST_PRINTABLE = 0x20;
const DELETE = 0x7f;
const TITLE_LEVEL = 1;

export function contentPathOf(file: string): null | string {
    if (
        file.length === 0 ||
        file.length > LONGEST_PATH ||
        hasUnsafeCharacter(file)
    ) {
        return null;
    }
    const normalized = file.normalize('NFC');
    const segments = normalized.split('/');
    const inside = segments.slice(CONTENT_ROOT.length);
    const isUnderRoot =
        CONTENT_ROOT.every((segment, index) => segments[index] === segment) &&
        inside.length > 0 &&
        inside.every((segment) => segment !== '' && !segment.startsWith('.'));
    if (!isUnderRoot) return null;
    const isManifest = inside.length === 1 && inside[0] === MANIFEST_NAME;
    const isMarkdown =
        normalized.endsWith(MARKDOWN_EXTENSION) &&
        (inside.at(-1)?.length ?? 0) > MARKDOWN_EXTENSION.length;
    return isManifest || isMarkdown ? normalized : null;
}

export function retitled(markdown: string, title: string): string {
    const heading = parseMarkdownBlocks(markdown).find(
        (block) =>
            block.kind === BlockKind.Heading && block.level === TITLE_LEVEL,
    );
    const lines = markdown.split('\n');
    if (heading === undefined) return `# ${title}\n\n${markdown}`;
    lines.splice(
        heading.line - 1,
        heading.endLine - heading.line + 1,
        `# ${title}`,
    );
    return lines.join('\n');
}

function hasUnsafeCharacter(file: string): boolean {
    for (const character of file) {
        const code = character.codePointAt(0) ?? 0;
        if (character === '\\' || code === DELETE || code < FIRST_PRINTABLE) {
            return true;
        }
    }
    return false;
}
