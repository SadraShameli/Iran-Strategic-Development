import { afterEach, describe, expect, it, vi } from 'vitest';
import {
    click,
    mount,
    type Mounted,
    press,
    settle,
    textOf,
    type,
} from '~tests/unit/components/dom';
import { sampleSnapshot } from '~tests/unit/components/fixtures';
import {
    seededSnapshotClient,
    WithSnapshot,
} from '~tests/unit/components/seededSnapshot';

import {
    OutlineNavigator,
    outlineNavigator,
} from '~/components/dashboard/OutlineNavigator';
import { OutlineNavigatorDialog } from '~/components/dashboard/OutlineNavigatorDialog';
import { SnapshotStatus } from '~/components/snapshot/SnapshotClient';
import { bookStructure } from '~/lib/book/editing/bookStructure';
import { NavKind, type NavNode, navTree } from '~/lib/book/outlineTree';
import { Locale } from '~/lib/i18n/Locale';

const tree = navTree(bookStructure(sampleSnapshot()));

vi.mock('next/navigation', () => ({
    useRouter: () => ({ push: vi.fn() }),
}));

function dialog(): HTMLElement {
    const element = document.body.querySelector<HTMLElement>(
        '[data-slot="dialog-content"]',
    );
    if (!element) throw new Error('no dialog');
    return element;
}

function here(): string[] {
    return [
        ...listbox('Sections').querySelectorAll('[aria-current="location"]'),
    ].map((row) => textOf(row));
}

function input(): HTMLInputElement {
    const element =
        dialog().querySelector<HTMLInputElement>('[role="combobox"]');
    if (!element) throw new Error('no search box');
    return element;
}

function isSubsectionShown(): boolean {
    return [...listbox('Sections').querySelectorAll('[role="option"]')].some(
        (option) => textOf(option).includes('پشت‌بام'),
    );
}

function listbox(name: string): HTMLElement {
    const element = dialog().querySelector<HTMLElement>(
        `[role="listbox"][aria-label="${CSS.escape(name)}"]`,
    );
    if (!element) throw new Error(`no ${name} list`);
    return element;
}

function optionNamed(name: string, text: string): HTMLElement {
    const found = [
        ...listbox(name).querySelectorAll<HTMLElement>('[role="option"]'),
    ].find((option) => textOf(option).includes(text));
    if (!found) throw new Error(`no option ${text}`);
    return found;
}

function render(activePage: null | number = 45, locale = Locale.English) {
    const onGo = vi.fn<(node: NavNode) => void>();
    const view = mount(
        <OutlineNavigatorDialog
            activePage={activePage}
            isOpen
            onCloseAutoFocus={vi.fn()}
            onGo={onGo}
            onOpenChange={vi.fn()}
            tree={tree}
        />,
        locale,
    );
    return { onGo, view };
}

function selectedChapter(): string {
    return textOf(
        listbox('Chapters').querySelector(
            '[role="option"][aria-selected="true"]',
        ),
    );
}

describe('OutlineNavigatorDialog', () => {
    let view: Mounted | undefined;

    afterEach(() => {
        view?.unmount();
        view = undefined;
    });

    it('opens on the chapter and section being read', () => {
        ({ view } = render(31));

        expect(
            listbox('Chapters')
                .querySelector('[aria-current="location"]')
                ?.getAttribute('aria-selected'),
        ).toBe('true');
        expect(document.activeElement).toBe(input());
    });

    it('marks the section that is being read, or its closed parent', () => {
        ({ view } = render(31));
        expect(here()).toEqual(['آغاز فصل']);
        press(input(), 'ArrowRight');
        press(input(), 'ArrowRight');
        expect(here()).toEqual(['پشت‌بام']);
    });

    it('never cuts a title off', () => {
        ({ view } = render(31));

        expect(dialog().querySelectorAll('.truncate')).toHaveLength(0);
        type(input(), 'پشت');
        expect(dialog().querySelectorAll('.truncate')).toHaveLength(0);
    });

    it.each([
        [Locale.English, 'Close'],
        [Locale.Persian, 'بستن'],
        [Locale.Dutch, 'Sluiten'],
    ])('has a close button in %s', (locale, label) => {
        ({ view } = render(31, locale));

        expect(
            dialog()
                .querySelector('[data-slot="window-close"]')
                ?.getAttribute('aria-label'),
        ).toBe(label);
    });

    it.each([
        [SnapshotStatus.Ready, 'No chapters yet'],
        [SnapshotStatus.Missing, 'No PDF yet'],
        [SnapshotStatus.Unreachable, 'No connection'],
        [SnapshotStatus.SignedOut, 'Your login has ended'],
    ])('explains why there is no outline: %s', (status, title) => {
        view = mount(
            <OutlineNavigatorDialog
                activePage={null}
                isOpen
                onCloseAutoFocus={vi.fn()}
                onGo={vi.fn()}
                onOpenChange={vi.fn()}
                status={status}
                tree={[]}
            />,
        );

        expect(textOf(dialog())).toContain(title);
        expect(dialog().querySelector('[role="listbox"]')).toBeNull();
        expect(dialog().querySelector('input') === null).toBe(
            status === SnapshotStatus.Ready,
        );
    });

    it('gives the focus back to the button that opened it', async () => {
        await outlineNavigator.load();
        const client = await seededSnapshotClient(sampleSnapshot());
        view = mount(
            <WithSnapshot client={client}>
                <OutlineNavigator />
            </WithSnapshot>,
        );
        const opener = view.container.querySelector('button');
        click(opener);
        expect(document.activeElement).toBe(input());

        press(input(), 'Escape');
        await settle();

        expect(document.activeElement).toBe(opener);
    });

    it('moves between chapters with the arrow keys and shows their sections', () => {
        ({ view } = render(1));
        const before = selectedChapter();

        press(input(), 'ArrowDown');

        expect(selectedChapter()).not.toBe(before);
    });

    it('opens the chosen chapter with Enter', () => {
        const rendered = render(45);
        view = rendered.view;

        press(input(), 'Enter');

        expect(rendered.onGo).toHaveBeenCalledWith(
            expect.objectContaining({ kind: NavKind.Chapter }),
        );
    });

    it('steps into the sections and opens one with Enter', () => {
        const rendered = render(31);
        view = rendered.view;

        press(input(), 'ArrowRight');
        press(input(), 'ArrowRight');
        press(input(), 'ArrowDown');
        press(input(), 'Enter');

        expect(rendered.onGo).toHaveBeenCalledWith(
            expect.objectContaining({ kind: NavKind.Subsection }),
        );
    });

    it('keeps subsections closed until their section is opened', () => {
        ({ view } = render(31));
        expect(isSubsectionShown()).toBe(false);

        press(input(), 'ArrowRight');
        press(input(), 'ArrowRight');
        expect(isSubsectionShown()).toBe(true);

        press(input(), 'ArrowLeft');
        expect(isSubsectionShown()).toBe(false);
    });

    it('swaps the sideways arrow keys when the columns are mirrored', () => {
        const rendered = render(31, Locale.Persian);
        view = rendered.view;

        press(input(), 'ArrowRight');
        press(input(), 'ArrowLeft');
        press(input(), 'ArrowLeft');
        press(input(), 'ArrowDown');
        press(input(), 'Enter');

        expect(rendered.onGo).toHaveBeenCalledWith(
            expect.objectContaining({ kind: NavKind.Subsection }),
        );
    });

    it('names the action after the kind of entry in Persian', () => {
        ({ view } = render(11, Locale.Persian));

        expect(textOf(dialog())).toContain('باز کردن یادداشت');
        expect(listbox('فصل‌ها')).toBeTruthy();
    });

    it('selects a chapter with a click and opens it with a double click', () => {
        const rendered = render(1);
        view = rendered.view;
        const option = optionNamed('Chapters', 'سیمای باغچه‌های شهر');

        click(option);
        expect(option.getAttribute('aria-selected')).toBe('true');
        expect(rendered.onGo).not.toHaveBeenCalled();

        option.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
        expect(rendered.onGo).toHaveBeenCalledTimes(1);
    });

    it('searches every heading and opens a match with Enter', () => {
        const rendered = render(1);
        view = rendered.view;

        type(input(), 'پشت');
        const subsection = optionNamed('Matching headings', 'پشت‌بام');
        expect(subsection.querySelector('mark')).not.toBeNull();

        press(input(), 'Enter');
        expect(rendered.onGo).toHaveBeenCalledTimes(1);
    });

    it('follows the direction of the typed text', () => {
        ({ view } = render(1));
        type(input(), 'پشت');

        expect(input().getAttribute('dir')).toBe('auto');
    });

    it('clears the search with Escape before closing', () => {
        ({ view } = render(1));
        type(input(), 'پشت');

        press(input(), 'Escape');

        expect(input().value).toBe('');
        expect(listbox('Chapters')).toBeTruthy();
    });

    it('says so when nothing matches', () => {
        ({ view } = render(1));

        type(input(), 'zzzz');

        expect(textOf(dialog())).toContain('Nothing found');
    });
});
