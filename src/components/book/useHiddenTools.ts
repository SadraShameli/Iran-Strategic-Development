'use client';

import { type RefObject, useCallback, useRef, useState } from 'react';

export interface HiddenTools {
    readonly isHidden: (tool: string) => boolean;
    readonly onOpenChange: (isOpen: boolean) => void;
    readonly triggerRef: RefObject<HTMLButtonElement | null>;
}

const NO_TOOLS: ReadonlySet<string> = new Set();

export function useHiddenTools(toolbar: string): HiddenTools {
    const triggerRef = useRef<HTMLButtonElement>(null);
    const [hidden, setHidden] = useState(NO_TOOLS);
    const isHidden = useCallback((tool: string) => hidden.has(tool), [hidden]);
    const onOpenChange = useCallback(
        (isOpen: boolean) => {
            if (!isOpen) return;
            setHidden(
                hiddenToolsIn(triggerRef.current?.closest(toolbar) ?? null),
            );
        },
        [toolbar],
    );
    return { isHidden, onOpenChange, triggerRef };
}

function hiddenToolsIn(toolbar: Element | null): ReadonlySet<string> {
    const tools = toolbar?.querySelectorAll<HTMLElement>('[data-tool]') ?? [];
    return new Set(
        [...tools]
            .filter((element) => element.getClientRects().length === 0)
            .flatMap((element) => element.dataset.tool ?? []),
    );
}
