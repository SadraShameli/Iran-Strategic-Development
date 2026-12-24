import type { Translator } from '~/lib/i18n/Translator';

import {
    bookGroups,
    type BookNode,
    leafEntry,
    leafScope,
} from '~/lib/book/editing/bookStructure';
import { MANIFEST_FILE } from '~/lib/book/editing/editTargets';
import { type EntryRef } from '~/lib/book/editing/structureEdits';
import { EntryKind } from '~/lib/book/snapshot';

export enum PickerItemKind {
    File = 'file',
    Planned = 'planned',
}

export type PickerItem =
    | {
          readonly file: string;
          readonly isNote: boolean;
          readonly kind: PickerItemKind.File;
          readonly label: string;
          readonly number: null | number;
          readonly title: string;
      }
    | {
          readonly kind: PickerItemKind.Planned;
          readonly label: string;
          readonly ref: EntryRef;
          readonly title: string;
      };

export interface PickerSection {
    readonly items: readonly PickerItem[];
    readonly key: string;
    readonly title: null | string;
}

const MANIFEST_TITLE = 'book.yml';

export function pickerSections(
    files: readonly string[],
    structure: readonly BookNode[],
    t: Translator<'editor'>,
    removed: readonly string[] = [],
): PickerSection[] {
    const listed = new Set<string>();
    const sections: PickerSection[] = bookGroups(structure).map((group) => ({
        items: group.leaves.map((leaf): PickerItem => {
            const entry = leafEntry(leaf);
            if (entry.file === undefined || entry.planned) {
                return {
                    kind: PickerItemKind.Planned,
                    label: entry.label,
                    ref: leafScope(leaf),
                    title: entry.title,
                };
            }
            listed.add(entry.file);
            const isNote = leaf.kind === EntryKind.Note;
            return {
                file: entry.file,
                isNote,
                kind: PickerItemKind.File,
                label: entry.label,
                number: isNote ? null : entry.number,
                title: entry.title,
            };
        }),
        key: group.key,
        title: group.part ? `${group.part.label}: ${group.part.title}` : null,
    }));
    if (files.includes(MANIFEST_FILE)) {
        sections.push({
            items: [
                {
                    file: MANIFEST_FILE,
                    isNote: false,
                    kind: PickerItemKind.File,
                    label: t('picker.manifest'),
                    number: null,
                    title: MANIFEST_TITLE,
                },
            ],
            key: 'settings',
            title: t('picker.settings'),
        });
    }
    const strays = files.filter(
        (file) => file !== MANIFEST_FILE && !listed.has(file),
    );
    if (strays.length > 0) {
        sections.push({
            items: strays.map(looseFile),
            key: 'strays',
            title: t('picker.strays'),
        });
    }
    const gone = removed.filter((file) => !listed.has(file));
    if (gone.length > 0) {
        sections.push({
            items: gone.map(looseFile),
            key: 'removed',
            title: t('picker.removed'),
        });
    }
    return sections;
}

function looseFile(file: string): PickerItem {
    return {
        file,
        isNote: false,
        kind: PickerItemKind.File,
        label: file.split('/').at(-1) ?? file,
        number: null,
        title: '',
    };
}
