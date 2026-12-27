import { describe, expect, it } from 'vitest';
import { sampleSnapshot } from '~tests/unit/components/fixtures';

import { bookStructure } from '~/lib/book/editing/bookStructure';
import {
    NavKind,
    type NavNode,
    navTree,
    sectionSteps,
    sectionTargets,
} from '~/lib/book/outlineTree';

const tree = navTree(bookStructure(sampleSnapshot()));

describe('navTree', () => {
    it('keeps the book order: standalone chapters, parts and notes', () => {
        expect(tree.map((node) => node.kind)).toEqual([
            NavKind.Chapter,
            NavKind.Part,
            NavKind.Note,
            NavKind.Chapter,
            NavKind.Part,
        ]);
    });

    it('puts chapters under their part', () => {
        const part = tree.find((node) => node.kind === NavKind.Part);

        expect(part?.children.length).toBeGreaterThan(0);
        expect(
            part?.children.every((child) => child.kind === NavKind.Chapter),
        ).toBe(true);
    });

    it('nests deeper headings as subsections of the section before them', () => {
        const chapter: NavNode | undefined = tree.find(
            (node) => node.kind === NavKind.Chapter && node.children.length > 0,
        );
        const section = chapter?.children[0];

        expect(section?.kind).toBe(NavKind.Section);
        expect(section?.children.map((child) => child.kind)).toEqual([
            NavKind.Subsection,
        ]);
        expect(section?.children[0]?.top).not.toBeNull();
    });
});

describe('sectionSteps', () => {
    const targets = sectionTargets(tree);

    it('lists chapter starts and top-level sections in page order', () => {
        const pages = targets.map((target) => target.page);

        expect(pages).toEqual(pages.toSorted((a, b) => a - b));
        expect(targets.length).toBeGreaterThan(1);
    });

    it('steps to the next section start after the current page', () => {
        const [first, second] = targets;

        expect(sectionSteps(targets, (first?.page ?? 0) - 1).next).toEqual(
            first,
        );
        expect(
            sectionSteps(targets, first?.page ?? 0).next?.page,
        ).toBeGreaterThan(first?.page ?? 0);
        expect(
            sectionSteps(targets, (second?.page ?? 0) + 0).previous?.page ?? 0,
        ).toBeLessThan(second?.page ?? 0);
    });

    it('has nothing before the first section and nothing after the last', () => {
        const last = targets.at(-1);

        expect(sectionSteps(targets, 0).previous).toBeNull();
        expect(sectionSteps(targets, last?.page ?? 0).next).toBeNull();
    });
});
