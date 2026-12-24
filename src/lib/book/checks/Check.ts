export enum Severity {
    Error = 'error',
    Warning = 'warning',
    Info = 'info',
}

export interface Finding<C extends string> {
    readonly code: C;
    readonly detail?: FindingDetail;
    readonly file?: string;
    readonly line?: number;
    readonly message: string;
    readonly samples: readonly string[];
    readonly severity: Severity;
}

export interface FindingDetail {
    readonly values: Readonly<Record<string, number | string>>;
    readonly variant: string;
}

export interface FindingLocation {
    readonly file?: string;
    readonly line?: number;
}

// eslint-disable-next-line @typescript-eslint/no-unnecessary-type-parameters
export abstract class Check<S, C extends string> {
    abstract readonly code: C;
    abstract readonly severity: Severity;

    abstract inspect(subject: S): Finding<C>[];

    protected finding(
        message: string,
        {
            detail,
            file,
            line,
            samples = [],
        }: FindingLocation & {
            readonly detail?: FindingDetail;
            readonly samples?: readonly string[];
        } = {},
    ): Finding<C> {
        return {
            code: this.code,
            ...(detail && { detail }),
            ...(file !== undefined && { file }),
            ...(line !== undefined && { line }),
            message,
            samples,
            severity: this.severity,
        };
    }
}
