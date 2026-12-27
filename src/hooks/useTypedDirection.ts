import {
    type RefCallback,
    useCallback,
    useState,
    useSyncExternalStore,
} from 'react';

import { typedDirection } from '~/components/search/typedDirection';

type Field = HTMLInputElement | HTMLTextAreaElement;

interface TypedDirection {
    readonly element: Field | null;
    readonly props: {
        readonly dir: 'auto' | undefined;
        readonly ref: RefCallback<Field>;
    };
}

export function useTypedDirection(): TypedDirection {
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
    const dir = useSyncExternalStore(
        subscribe,
        () => typedDirection(element?.value ?? ''),
        () => undefined,
    );
    return { element, props: { dir, ref: setElement } };
}
