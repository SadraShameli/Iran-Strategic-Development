import { stringify } from 'yaml';

import { compareText } from '~/lib/book/compareText';
import {
    type Classification,
    KIND_FOLDERS,
} from '~/lib/book/corpus/classifyFileName';
import { DocumentKind } from '~/lib/book/corpus/enums';

export enum FileChange {
    Create = 'create',
    Update = 'update',
    Delete = 'delete',
}

export interface IdClash {
    readonly fileNames: readonly string[];
    readonly id: string;
}

export interface ImportPlan {
    readonly changes: readonly PlannedChange[];
    readonly unchanged: number;
}

export interface ResearchFile {
    readonly bodyStartLine: number;
    readonly text: string;
}

export interface ResearchSource {
    readonly body: string;
    readonly classification: Classification;
    readonly sha256: string;
}

interface PlannedChange {
    readonly change: FileChange;
    readonly path: string;
}

export const INDEX_FILE = 'INDEX.md';
export const RESEARCH_FOLDERS: readonly string[] = [
    ...new Set(Object.values(KIND_FOLDERS)),
];

export const KIND_HEADINGS: Readonly<Record<DocumentKind, string>> = {
    [DocumentKind.Audit]: 'Audits',
    [DocumentKind.Cluster]: 'Clusters',
    [DocumentKind.ClusterAggregate]: 'Cluster aggregates',
    [DocumentKind.Comparative]: 'Comparative dossiers',
    [DocumentKind.Country]: 'Country studies',
    [DocumentKind.Manuscript]: 'Manuscripts',
    [DocumentKind.Protocol]: 'Protocols',
    [DocumentKind.Rc]: 'RC dossiers',
    [DocumentKind.Topic]: 'Topic studies',
    [DocumentKind.Unclassified]: 'Unclassified documents',
};

const FRONTMATTER_FENCE = '---';
const MARKDOWN_EXTENSION = '.md';

export function findIdClashes(
    classifications: readonly Classification[],
): IdClash[] {
    return [...groupFileNamesById(classifications)]
        .filter(([, fileNames]) => fileNames.length > 1)
        .map(([id, fileNames]) => ({ fileNames, id }));
}

export function planChanges(
    desired: ReadonlyMap<string, string>,
    existing: ReadonlyMap<string, string>,
): ImportPlan {
    const changes: PlannedChange[] = [];
    let unchanged = 0;
    for (const [path, text] of desired) {
        const current = existing.get(path);
        if (current === undefined) {
            changes.push({ change: FileChange.Create, path });
        } else if (current === text) {
            unchanged++;
        } else {
            changes.push({ change: FileChange.Update, path });
        }
    }
    for (const path of existing.keys()) {
        if (!desired.has(path))
            changes.push({ change: FileChange.Delete, path });
    }
    return {
        changes: changes.toSorted((a, b) => compareText(a.path, b.path)),
        unchanged,
    };
}

export function renderResearchFile(source: ResearchSource): ResearchFile {
    const { classification } = source;
    const fields: readonly (readonly [string, string])[] = [
        ['title', classification.title],
        ['source', classification.fileName],
        ['sha256', source.sha256],
        ['kind', classification.kind],
        ['id', classification.id],
    ];
    const frontmatter = stringify(Object.fromEntries(fields), {
        lineWidth: 0,
    });
    const head = `${FRONTMATTER_FENCE}\n${frontmatter}${FRONTMATTER_FENCE}\n\n`;
    return {
        bodyStartLine: head.split('\n').length,
        text: `${head}${source.body}`,
    };
}

export function researchFilePath(id: string): string {
    return `${id}${MARKDOWN_EXTENSION}`;
}

function groupFileNamesById(
    classifications: readonly Classification[],
): Map<string, string[]> {
    const groups = new Map<string, string[]>();
    for (const { fileName, id } of classifications) {
        groups.set(id, [...(groups.get(id) ?? []), fileName]);
    }
    return groups;
}
