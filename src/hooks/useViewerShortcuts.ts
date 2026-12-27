'use client';

import { useEffect, useEffectEvent } from 'react';

import {
    commandFor,
    type ViewerCommand,
} from '~/components/book/viewer/shortcuts';

export type ViewerCommandHandlers = Readonly<
    Partial<Record<ViewerCommand, (() => void) | undefined>>
>;

const EDITABLE =
    'input, textarea, select, [contenteditable=""], [contenteditable="true"], .cm-editor';
const OVERLAY =
    '[role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"]';
const ARROW_OWNERS =
    '[role="radiogroup"], [role="slider"], [role="tablist"], [role="menubar"], [data-slot="toggle-group"]';
const ARROW_KEYS = new Set([
    'ArrowDown',
    'ArrowLeft',
    'ArrowRight',
    'ArrowUp',
    'End',
    'Home',
]);

export function isShortcutTarget(
    target: EventTarget | null,
    key: string,
): boolean {
    if (!(target instanceof Element)) return true;
    const isTyping = target.closest(EDITABLE) !== null;
    const isInOverlay = target.closest(OVERLAY) !== null;
    const isArrowWidget =
        ARROW_KEYS.has(key) && target.closest(ARROW_OWNERS) !== null;
    return !isTyping && !isInOverlay && !isArrowWidget;
}

export function useViewerShortcuts(handlers: ViewerCommandHandlers): void {
    const onKeyDown = useEffectEvent((event: KeyboardEvent) => {
        if (event.defaultPrevented || event.isComposing) return;
        const command = commandFor(event);
        const handler = command && handlers[command];
        if (!handler || !isShortcutTarget(event.target, event.key)) return;
        event.preventDefault();
        handler();
    });

    useEffect(() => {
        const listener = (event: KeyboardEvent) => {
            onKeyDown(event);
        };
        globalThis.addEventListener('keydown', listener);
        return () => {
            globalThis.removeEventListener('keydown', listener);
        };
    }, []);
}
