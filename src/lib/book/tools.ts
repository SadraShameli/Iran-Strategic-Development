export enum Tool {
    Typst = 'typst',
    Pandoc = 'pandoc',
}

export interface ToolRequirement {
    readonly formula: string;
    readonly minimumVersion: string;
    readonly purpose: string;
}

export const TOOL_REQUIREMENTS: Readonly<Record<Tool, ToolRequirement>> = {
    [Tool.Pandoc]: {
        formula: 'pandoc',
        minimumVersion: '3.12.0',
        purpose: 'imports the Drive documents',
    },
    [Tool.Typst]: {
        formula: 'typst',
        minimumVersion: '0.15.0',
        purpose: 'builds the PDF on the site',
    },
};

const VERSION = /\d+(?:\.\d+)+/;

export function brewInstall(formulas: readonly string[]): string {
    return `brew install ${formulas.join(' ')}`;
}

export function compareVersions(a: string, b: string): number {
    const left = a.split('.').map(Number);
    const right = b.split('.').map(Number);
    for (let index = 0; index < Math.max(left.length, right.length); index++) {
        const difference = (left[index] ?? 0) - (right[index] ?? 0);
        if (difference !== 0) return difference;
    }
    return 0;
}

export function parseVersion(output: string): null | string {
    return VERSION.exec(output)?.[0] ?? null;
}
