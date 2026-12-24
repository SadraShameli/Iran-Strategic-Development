import {
    brewInstall,
    compareVersions,
    Tool,
    TOOL_REQUIREMENTS,
} from '~/lib/book/tools';

export enum CheckStatus {
    Ok = 'ok',
    Warning = 'warning',
    Error = 'error',
}

export interface DoctorCheck {
    readonly detail: string;
    readonly status: CheckStatus;
    readonly subject: string;
}

export interface DoctorFacts {
    readonly bsdtar: null | string;
    readonly pandoc: ToolFact;
}

interface ToolFact {
    readonly path: null | string;
    readonly version: null | string;
}

const BSDTAR = 'bsdtar';

export function diagnoseToolchain({
    bsdtar,
    pandoc,
}: DoctorFacts): DoctorCheck[] {
    return [
        pandocCheck(pandoc),
        bsdtar === null
            ? {
                  detail: 'not found; without it the import reads folders, not .zip downloads',
                  status: CheckStatus.Warning,
                  subject: BSDTAR,
              }
            : {
                  detail: `at ${bsdtar}`,
                  status: CheckStatus.Ok,
                  subject: BSDTAR,
              },
    ];
}

export function hasErrors(checks: readonly DoctorCheck[]): boolean {
    return checks.some((entry) => entry.status === CheckStatus.Error);
}

function pandocCheck({ path, version }: ToolFact): DoctorCheck {
    const { formula, minimumVersion, purpose } = TOOL_REQUIREMENTS[Tool.Pandoc];
    const subject = Tool.Pandoc;
    if (path === null) {
        return {
            detail: `not found; install it with: ${brewInstall([formula])} (it ${purpose})`,
            status: CheckStatus.Error,
            subject,
        };
    }
    if (version === null) {
        return {
            detail: `found at ${path}, but its version could not be read`,
            status: CheckStatus.Warning,
            subject,
        };
    }
    return compareVersions(version, minimumVersion) < 0
        ? {
              detail: `${version} at ${path} is older than ${minimumVersion}; update it with: brew upgrade ${formula}`,
              status: CheckStatus.Warning,
              subject,
          }
        : { detail: `${version} at ${path}`, status: CheckStatus.Ok, subject };
}
