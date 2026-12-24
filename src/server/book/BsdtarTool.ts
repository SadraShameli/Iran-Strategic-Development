import 'server-only';
import path from 'node:path';

import { ExternalTool } from '~/server/book/ExternalTool';
import { assertAbsolutePath } from '~/server/book/files';

export interface ArchiveExtractor {
    extract(archive: string, directory: string): Promise<void>;
}

const BSDTAR = 'bsdtar';
const SYSTEM_BINARIES = '/usr/bin';

export class BsdtarTool extends ExternalTool implements ArchiveExtractor {
    readonly command = BSDTAR;
    readonly installCommand = `libarchive's bsdtar, which macOS ships in ${SYSTEM_BINARIES}`;

    constructor(searchPath: string = process.env.PATH ?? '') {
        super([searchPath, SYSTEM_BINARIES].join(path.delimiter));
    }

    async extract(archive: string, directory: string): Promise<void> {
        assertAbsolutePath(archive, this.command);
        assertAbsolutePath(directory, this.command);
        await this.execute(['-xf', archive, '-C', directory]);
    }
}
