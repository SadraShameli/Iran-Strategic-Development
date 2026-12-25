import { type RefCallback, useState } from 'react';

import { useElementSize } from '~/hooks/useElementSize';

export function useElementWidth(): readonly [
    RefCallback<HTMLElement>,
    null | number,
] {
    const [element, setElement] = useState<HTMLElement | null>(null);
    return [setElement, useElementSize<null | number>(element, widthOf, null)];
}

function widthOf(element: HTMLElement): number {
    return element.getBoundingClientRect().width;
}
