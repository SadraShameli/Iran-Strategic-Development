import { type BookNode, leafEntry } from '~/lib/book/editing/bookStructure';
import { EntryKind } from '~/lib/book/snapshot';

export enum PlacementPosition {
    After = 'after',
    Before = 'before',
    End = 'end',
}

export enum StructureOp {
    Insert = 'insert',
    Move = 'move',
    Remove = 'remove',
    Rename = 'rename',
}

export interface EntryRef {
    readonly kind: EntryKind;
    readonly number: number;
}

export type Expectation =
    { readonly file: string } | { readonly title: string };

export type NewEntry =
    | {
          readonly kind: EntryKind.Chapter;
          readonly title: string;
          readonly write?: boolean;
      }
    | {
          readonly kind: EntryKind.Note;
          readonly label: string;
          readonly title: string;
          readonly write?: boolean;
      }
    | { readonly kind: EntryKind.Part; readonly title: string };

export type Placement =
    | { readonly part?: number; readonly position: PlacementPosition.End }
    | {
          readonly position: PlacementPosition.After | PlacementPosition.Before;
          readonly target: EntryRef;
      };

export type StructureOperation =
    | {
          readonly entry: EntryRef;
          readonly label?: string;
          readonly op: StructureOp.Rename;
          readonly title?: string;
      }
    | {
          readonly entry: EntryRef;
          readonly op: StructureOp.Move;
          readonly placement: Placement;
      }
    | { readonly entry: EntryRef; readonly op: StructureOp.Remove }
    | {
          readonly entry: NewEntry;
          readonly op: StructureOp.Insert;
          readonly placement: Placement;
      };

export function expectationOf(node: BookNode): Expectation {
    if (node.kind === EntryKind.Part) return { title: node.part.title };
    const entry = leafEntry(node);
    return entry.planned || entry.file === undefined
        ? { title: entry.title }
        : { file: entry.file };
}
