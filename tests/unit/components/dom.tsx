import { act, type ReactElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { vi } from 'vitest';

import { TooltipProvider } from '~/components/ui/tooltip';
import { Locale } from '~/lib/i18n/Locale';

import { withMessages } from '../../stubs/withMessages';

export interface Mounted {
    readonly container: HTMLDivElement;
    rerender(element: ReactElement): void;
    unmount(): void;
}

export function click(element: Element | null): void {
    if (!element) throw new Error('nothing to click');
    act(() => {
        element.dispatchEvent(
            new MouseEvent('click', {
                bubbles: true,
                button: 0,
                cancelable: true,
            }),
        );
    });
}

export function focus(element: HTMLElement | null | undefined): void {
    if (!element) throw new Error('nothing to focus');
    act(() => {
        element.focus();
    });
}

export function leave(element: Element | null | undefined): void {
    if (!element) throw new Error('nothing to leave');
    act(() => {
        element.dispatchEvent(
            new PointerEvent('pointerout', { bubbles: true }),
        );
    });
}

export function mount(
    element: ReactElement,
    locale: Locale = Locale.English,
): Mounted {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    const container = document.createElement('div');
    document.body.append(container);
    const root: Root = createRoot(container);
    act(() => {
        root.render(
            withMessages(<TooltipProvider>{element}</TooltipProvider>, locale),
        );
    });
    return {
        container,
        rerender(next) {
            act(() => {
                root.render(
                    withMessages(
                        <TooltipProvider>{next}</TooltipProvider>,
                        locale,
                    ),
                );
            });
        },
        unmount() {
            act(() => {
                root.unmount();
            });
            container.remove();
            vi.unstubAllGlobals();
        },
    };
}

export function point(element: Element | null | undefined): void {
    if (!element) throw new Error('nothing to point at');
    act(() => {
        element.dispatchEvent(
            new PointerEvent('pointermove', {
                bubbles: true,
                pointerType: 'mouse',
            }),
        );
    });
}

export function press(
    element: Element | null,
    key: string,
    init: KeyboardEventInit = {},
): void {
    if (!element) throw new Error('nothing to press on');
    act(() => {
        element.dispatchEvent(
            new KeyboardEvent('keydown', {
                bubbles: true,
                cancelable: true,
                key,
                ...init,
            }),
        );
    });
}

export function roleNamed(role: string, name: string): HTMLElement | null {
    return (
        [
            ...document.body.querySelectorAll<HTMLElement>(
                `[role="${CSS.escape(role)}"]`,
            ),
        ].find(
            (element) =>
                element.getAttribute('aria-label') === name ||
                textOf(element).startsWith(name),
        ) ?? null
    );
}

export async function settle(ms = 0): Promise<void> {
    await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, ms));
    });
}

export function textOf(element: Element | null | undefined): string {
    return element?.textContent.replaceAll(/\s+/gu, ' ').trim() ?? '';
}

export function type(
    input: HTMLInputElement | HTMLTextAreaElement | null,
    value: string,
): void {
    if (!input) throw new Error('no input to type into');
    const { prototype } =
        input instanceof HTMLTextAreaElement
            ? HTMLTextAreaElement
            : HTMLInputElement;
    act(() => {
        Reflect.set(prototype, 'value', value, input);
        input.dispatchEvent(new Event('input', { bubbles: true }));
    });
}
