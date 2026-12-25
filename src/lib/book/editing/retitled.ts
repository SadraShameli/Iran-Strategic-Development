import { parseMarkdownBlocks } from '~/lib/book/markdown';
import { BlockKind } from '~/lib/book/snapshot';

const TITLE_LEVEL = 1;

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
