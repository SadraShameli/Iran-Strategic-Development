import 'server-only';

import { brewInstall, type Tool, TOOL_REQUIREMENTS } from '~/lib/book/tools';
import { ExternalTool, probeVersion } from '~/server/book/ExternalTool';

export abstract class VersionedTool extends ExternalTool {
    readonly command: string;
    readonly installCommand: string;

    protected constructor(
        readonly tool: Tool,
        searchPath?: string,
        timeoutMs?: number,
    ) {
        super(searchPath, timeoutMs);
        this.command = tool;
        this.installCommand = brewInstall([TOOL_REQUIREMENTS[tool].formula]);
    }

    async version(): Promise<null | string> {
        const path = await this.find();
        return path === null ? null : probeVersion(path);
    }
}
