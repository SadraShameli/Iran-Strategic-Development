import {
    bookGroups,
    type BookNode,
    type BookScope,
    leafEntry,
    leafScope,
} from '~/lib/book/editing/bookStructure';
import { MANIFEST_FILE } from '~/lib/book/editing/contentPath';
import { entryName } from '~/lib/book/labels';
import { EntryKind } from '~/lib/book/snapshot';
import type { Translations } from '~/lib/book/translations';
import type { Translator } from '~/lib/i18n/Translator';

export enum PickerItemKind {
    File = 'file',
    Planned = 'planned',
    PutBack = 'put-back',
}

export interface PickerFiles {
    readonly files: readonly string[];
    readonly removed?: readonly string[];
    readonly titles?: Titles;
}

export type PickerItem =
    | {
          readonly file: string;
          readonly isNote: boolean;
          readonly kind: PickerItemKind.File;
          readonly label: string;
          readonly labels?: Translations | undefined;
          readonly number: null | number;
          readonly title: string;
          readonly titles?: Translations | undefined;
      }
    | {
          readonly file: string;
          readonly kind: PickerItemKind.PutBack;
          readonly title: string;
      }
    | {
          readonly kind: PickerItemKind.Planned;
          readonly label: string;
          readonly labels?: Translations | undefined;
          readonly ref: BookScope;
          readonly title: string;
          readonly titles?: Translations | undefined;
      };

export interface PickerSection {
    readonly hint?: string;
    readonly items: readonly PickerItem[];
    readonly key: string;
    readonly title: null | string;
}

type Titles = Readonly<Record<string, string>>;

export function pickerSections(
    { files, removed = [], titles = {} }: PickerFiles,
    structure: readonly BookNode[],
    t: Translator<'editor'>,
): PickerSection[] {
    const listed = writtenFiles(structure);
    const sections: PickerSection[] = bookGroups(structure).map((group) => ({
        items: group.leaves.map((leaf): PickerItem => {
            const entry = leafEntry(leaf);
            const { label, labels, title, titles } = entry;
            const names = { label, labels, title, titles };
            if (entry.file === undefined || entry.planned) {
                return {
                    ...names,
                    kind: PickerItemKind.Planned,
                    ref: leafScope(leaf),
                };
            }
            const isNote = leaf.kind === EntryKind.Note;
            return {
                ...names,
                file: entry.file,
                isNote,
                kind: PickerItemKind.File,
                number: isNote ? null : entry.number,
            };
        }),
        key: group.key,
        title: group.part ? entryName(group.part) : null,
    }));
    const strays = files.filter(
        (file) => file !== MANIFEST_FILE && !listed.has(file),
    );
    if (strays.length > 0) {
        sections.push({
            items: strays.flatMap((file) => [
                looseFile(file, titles),
                {
                    file,
                    kind: PickerItemKind.PutBack,
                    title: looseTitle(file, titles),
                } as const,
            ]),
            key: 'strays',
            title: t('picker.strays'),
        });
    }
    const gone = removed.filter((file) => !listed.has(file));
    if (gone.length > 0) {
        sections.push({
            items: gone.map((file) => looseFile(file, titles)),
            key: 'removed',
            title: t('picker.removed'),
        });
    }
    if (files.includes(MANIFEST_FILE)) {
        sections.push({
            hint: t('picker.manifestHint'),
            items: [
                {
                    file: MANIFEST_FILE,
                    isNote: false,
                    kind: PickerItemKind.File,
                    label: t('picker.manifest'),
                    number: null,
                    title: '',
                },
            ],
            key: 'settings',
            title: t('picker.maintainer'),
        });
    }
    return sections;
}

function looseFile(file: string, titles: Titles): PickerItem {
    return {
        file,
        isNote: false,
        kind: PickerItemKind.File,
        label: looseTitle(file, titles),
        number: null,
        title: '',
    };
}

function looseTitle(file: string, titles: Titles): string {
    return titles[file] ?? file.split('/').at(-1) ?? file;
}

function writtenFiles(structure: readonly BookNode[]): Set<string> {
    const files = new Set<string>();
    for (const { leaves } of bookGroups(structure)) {
        for (const leaf of leaves) {
            const { file, planned } = leafEntry(leaf);
            if (file !== undefined && !planned) files.add(file);
        }
    }
    return files;
}
