import { type BookNode, leafEntry } from '~/lib/book/editing/bookStructure';
import { EntryKind } from '~/lib/book/snapshot';
import { ownTitle, type Translations } from '~/lib/book/translations';

export enum PlacementPosition {
    After = 'after',
    Before = 'before',
    End = 'end',
}

export enum StructureOp {
    Insert = 'insert',
    Move = 'move',
    PutBack = 'put-back',
    Remove = 'remove',
    Rename = 'rename',
    Undo = 'undo',
}

export interface EntryRef {
    readonly kind: EntryKind;
    readonly number: number;
}

export interface Expectation {
    readonly file?: string | undefined;
    readonly title?: string | undefined;
}

export interface LooseText {
    readonly file: string;
    readonly kind: EntryKind.Chapter | EntryKind.Note;
    readonly label?: string | undefined;
}

export interface ManifestGuard {
    readonly expect: Expectation;
    readonly manifestSha: string;
}

export type NewEntry =
    | {
          readonly kind: EntryKind.Chapter;
          readonly title: string;
          readonly titles?: Translations | undefined;
          readonly write?: boolean | undefined;
      }
    | {
          readonly kind: EntryKind.Note;
          readonly label: string;
          readonly labels?: Translations | undefined;
          readonly title: string;
          readonly titles?: Translations | undefined;
          readonly write?: boolean | undefined;
      }
    | {
          readonly kind: EntryKind.Part;
          readonly title: string;
          readonly titles?: Translations | undefined;
      };

export type Placement =
    | {
          readonly part?: number | undefined;
          readonly position: PlacementPosition.End;
      }
    | {
          readonly position: PlacementPosition.After | PlacementPosition.Before;
          readonly target: EntryRef;
      };

export type StructureOperation =
    | {
          readonly entry: EntryRef;
          readonly label?: string | undefined;
          readonly labels?: Translations | undefined;
          readonly op: StructureOp.Rename;
          readonly title?: string | undefined;
          readonly titles?: Translations | undefined;
      }
    | {
          readonly entry: EntryRef;
          readonly op: StructureOp.Move;
          readonly placement: Placement;
      }
    | { readonly entry: EntryRef; readonly op: StructureOp.Remove }
    | {
          readonly entry: LooseText;
          readonly op: StructureOp.PutBack;
          readonly placement: Placement;
      }
    | {
          readonly entry: NewEntry;
          readonly op: StructureOp.Insert;
          readonly placement: Placement;
      }
    | {
          readonly op: StructureOp.Undo;
          readonly text?: TextChange | undefined;
          readonly to: string;
      };

export interface TextChange {
    readonly after: string;
    readonly before: string;
    readonly file: string;
}

export function expectationOf(node: BookNode): Expectation {
    if (node.kind === EntryKind.Part) return { title: ownTitle(node.part) };
    const entry = leafEntry(node);
    return entry.planned || entry.file === undefined
        ? { title: ownTitle(entry) }
        : { file: entry.file };
}
