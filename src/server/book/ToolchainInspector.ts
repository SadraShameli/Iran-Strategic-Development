import 'server-only';

import type { DoctorFacts } from '~/lib/book/toolchainDoctor';

import { BsdtarTool } from '~/server/book/BsdtarTool';
import { PandocTool } from '~/server/book/PandocTool';

export class ToolchainInspector {
    constructor(
        private readonly pandoc = new PandocTool(),
        private readonly bsdtar = new BsdtarTool(),
    ) {}

    async inspect(): Promise<DoctorFacts> {
        const [bsdtar, path, version] = await Promise.all([
            this.bsdtar.find(),
            this.pandoc.find(),
            this.pandoc.version(),
        ]);
        return { bsdtar, pandoc: { path, version } };
    }
}
