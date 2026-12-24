import 'server-only';
import { createHash } from 'node:crypto';
import path from 'node:path';

import { readTextIfPresent, writeFileAtomic } from '~/server/book/atomicFiles';
import {
    type DocxToMarkdown,
    PandocMarkdown,
} from '~/server/book/PandocMarkdown';
import { projectRoot } from '~/server/book/projectRoot';

export interface CacheAccess {
    readonly isReadOnly: boolean;
}

export interface CachedMarkdown {
    readonly isCached: boolean;
    readonly markdown: string;
}

const CACHE_FOLDER = ['.cache', 'pandoc'];

export class MarkdownCache {
    constructor(
        private readonly converter: DocxToMarkdown = new PandocMarkdown(),
        private readonly directory?: string,
    ) {}

    private async cacheDirectory(): Promise<string> {
        return (
            this.directory ?? path.join(await projectRoot(), ...CACHE_FOLDER)
        );
    }

    async markdownFor(
        docxPath: string,
        sha256: string,
        access: CacheAccess,
    ): Promise<CachedMarkdown> {
        const fingerprint = await this.converter.fingerprint();
        const key = createHash('sha256')
            .update(`${sha256}\n${fingerprint}`)
            .digest('hex');
        const cached = path.join(await this.cacheDirectory(), `${key}.md`);
        const markdown = await readTextIfPresent(cached);
        if (markdown !== null) return { isCached: true, markdown };
        const converted = await this.converter.toMarkdown(docxPath);
        if (!access.isReadOnly) await writeFileAtomic(cached, converted);
        return { isCached: false, markdown: converted };
    }
}
