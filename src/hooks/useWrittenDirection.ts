import {
    type RefCallback,
    useCallback,
    useState,
    useSyncExternalStore,
} from 'react';

import { TextDirection } from '~/lib/i18n/Locale';

type Field = HTMLInputElement | HTMLTextAreaElement;

interface WrittenDirection {
    readonly element: Field | null;
    readonly props: {
        readonly dir: TextDirection.LeftToRight | undefined;
        readonly ref: RefCallback<Field>;
    };
}

const STARTS_LEFT_TO_RIGHT = /^\P{L}*[\p{L}--\p{Script=Arabic}]/v;

export function useWrittenDirection(): WrittenDirection {
    const [element, setElement] = useState<Field | null>(null);
    const subscribe = useCallback(
        (listener: () => void) => {
            element?.addEventListener('input', listener);
            return () => {
                element?.removeEventListener('input', listener);
            };
        },
        [element],
    );
    const isLeftToRight = useSyncExternalStore(
        subscribe,
        () => STARTS_LEFT_TO_RIGHT.test(element?.value ?? ''),
        () => false,
    );
    return {
        element,
        props: {
            dir: isLeftToRight ? TextDirection.LeftToRight : undefined,
            ref: setElement,
        },
    };
}
