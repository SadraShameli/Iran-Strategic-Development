import type { ArgsDef } from 'citty';

import { ui } from '~/cli/base/ui';
import { CliCommand } from '~/cli/CliCommand';
import {
    CheckStatus,
    diagnoseToolchain,
    type DoctorFacts,
    hasErrors,
} from '~/lib/book/toolchainDoctor';
import { ToolchainInspector } from '~/server/book/ToolchainInspector';

export interface DoctorFactsSource {
    inspect(): Promise<DoctorFacts>;
}

const doctorArgs = {} as const satisfies ArgsDef;
const SUBJECT_WIDTH = 8;

const PRINTERS: Readonly<Record<CheckStatus, (message: string) => void>> = {
    [CheckStatus.Error]: (message) => ui.fail(message),
    [CheckStatus.Ok]: (message) => ui.success(message),
    [CheckStatus.Warning]: (message) => ui.warn(message),
};

export class DoctorCommand extends CliCommand<typeof doctorArgs> {
    readonly args = doctorArgs;
    readonly meta = {
        description:
            'Check that the programs the research import needs are ready',
        name: 'doctor',
    };

    constructor(
        private readonly inspector: DoctorFactsSource = new ToolchainInspector(),
    ) {
        super();
    }

    protected async execute(): Promise<void> {
        const facts = await this.inspector.inspect();
        const checks = diagnoseToolchain(facts);
        ui.heading('Toolchain');
        for (const check of checks) {
            PRINTERS[check.status](
                `${check.subject.padEnd(SUBJECT_WIDTH)}${check.detail}`,
            );
        }
        if (hasErrors(checks)) {
            throw new Error(
                'The research import cannot run until the problems marked ✗ are fixed.',
            );
        }
    }
}

const command = new DoctorCommand().toCommand();

export default command;
