import 'server-only';

import { Tool } from '~/lib/book/tools';
import { VersionedTool } from '~/server/book/VersionedTool';

export class PandocTool extends VersionedTool {
    constructor(searchPath?: string) {
        super(Tool.Pandoc, searchPath);
    }
}
