import { afterEach, describe, expect, it, vi } from 'vitest';

import { SaveState } from '~/components/editor/EditorSession';
import {
    EditorToolbar,
    type EditorToolbarProps,
} from '~/components/editor/EditorToolbar';
import { MarkdownCommand } from '~/lib/book/editing/markdownCommands';
import { Locale } from '~/lib/i18n/Locale';

import {
    click,
    mount,
    type Mounted,
    press,
    roleNamed,
    settle,
    textOf,
} from '../dom';
import { hideTools } from '../hiddenTools';

function button(name: string): HTMLButtonElement | null {
    return (
        [
            ...document.querySelectorAll<HTMLButtonElement>(
                '[role="toolbar"] button',
            ),
        ].find(
            (candidate) =>
                candidate.getAttribute('aria-label') === name ||
                textOf(candidate).startsWith(name),
        ) ?? null
    );
}

function menuItems(): string[] {
    return [...document.body.querySelectorAll('[role="menuitem"]')].map(
        (item) => textOf(item),
    );
}

async function openMenu(label = 'More tools'): Promise<void> {
    press(button(label), 'Enter');
    await settle();
}

describe('EditorToolbar', () => {
    let view: Mounted | undefined;

    afterEach(() => {
        view?.unmount();
        view = undefined;
        document.body.replaceChildren();
        vi.restoreAllMocks();
    });

    function render(
        overrides: Partial<EditorToolbarProps> = {},
        locale = Locale.English,
    ): EditorToolbarProps {
        const props: EditorToolbarProps = {
            canSave: true,
            isLocked: false,
            isPdfOpen: false,
            onCommand: vi.fn(),
            onHistory: vi.fn(),
            onPdfChange: vi.fn(),
            onRedo: vi.fn(),
            onSave: vi.fn(),
            onSearch: vi.fn(),
            onUndo: vi.fn(),
            save: SaveState.Idle,
            ...overrides,
        };
        view = mount(<EditorToolbar {...props} />, locale);
        return props;
    }

    it('formats, undoes, finds, shows the history and the PDF, and saves', () => {
        const props = render();

        click(button('Section heading'));
        click(button('Half-space (ZWNJ)'));
        for (const name of [
            'Undo',
            'Redo',
            'Find in this file',
            'History',
            'PDF beside the text',
            'Save',
        ]) {
            click(button(name));
        }

        expect(vi.mocked(props.onCommand).mock.calls).toEqual([
            [MarkdownCommand.Heading2],
            [MarkdownCommand.HalfSpace],
        ]);
        expect(props.onUndo).toHaveBeenCalledTimes(1);
        expect(props.onRedo).toHaveBeenCalledTimes(1);
        expect(props.onSearch).toHaveBeenCalledTimes(1);
        expect(props.onHistory).toHaveBeenCalledTimes(1);
        expect(props.onPdfChange).toHaveBeenCalledWith(true);
        expect(props.onSave).toHaveBeenCalledTimes(1);
    });

    it('moves only the tools without room into the menu', async () => {
        hideTools('blocks', 'insert');
        render();

        await openMenu();

        expect(menuItems()).toEqual([
            'Quote',
            'Bulleted list',
            'Numbered list',
            'Table',
            'Half-space (ZWNJ)',
        ]);
    });

    it('names the tools of the menu in Persian', async () => {
        hideTools('headings', 'insert');
        render({}, Locale.Persian);

        await openMenu('ابزارهای بیشتر');

        expect(menuItems()).toEqual([
            'عنوان بند',
            'عنوان زیربند',
            'جدول',
            'نیم‌فاصله',
        ]);
    });

    it('runs a command once the menu is gone, so the text gets the focus', async () => {
        hideTools('insert');
        const menusLeft: number[] = [];
        const props = render({
            onCommand: vi.fn(() => {
                menusLeft.push(
                    document.querySelectorAll('[role="menu"]').length,
                );
            }),
        });
        await openMenu();

        click(roleNamed('menuitem', 'Table'));
        await settle();

        expect(props.onCommand).toHaveBeenCalledExactlyOnceWith(
            MarkdownCommand.Table,
        );
        expect(menusLeft).toEqual([0]);
        expect(document.activeElement).not.toBe(button('More tools'));
    });

    it('changes nothing while the text is locked, but still finds and compares', async () => {
        hideTools('emphasis');
        render({ canSave: false, isLocked: true });

        for (const name of ['Quote', 'Undo', 'Redo', 'Save']) {
            expect(button(name)?.disabled).toBe(true);
        }
        expect(button('Find in this file')?.disabled).toBe(false);
        expect(button('History')?.disabled).toBe(false);
        await openMenu();
        expect(roleNamed('menuitem', 'Bold')?.dataset.disabled).toBe('');
    });

    it('does not save twice at once', () => {
        render({ save: SaveState.Saving });

        expect(button('Save')?.disabled).toBe(true);
    });
});
