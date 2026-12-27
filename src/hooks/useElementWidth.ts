import { type RefCallback, useState } from 'react';

import { useElementSize } from '~/hooks/useElementSize';
import { inRem } from '~/lib/inRem';

type MeasuredWidth = readonly [RefCallback<HTMLElement>, null | number];

export function useElementWidth(): MeasuredWidth {
    return useMeasured(widthOf);
}

export function useElementWidthInRem(): MeasuredWidth {
    return useMeasured(remWidthOf);
}

function remWidthOf(element: HTMLElement): number {
    return inRem(widthOf(element));
}

function useMeasured(read: (element: HTMLElement) => number): MeasuredWidth {
    const [element, setElement] = useState<HTMLElement | null>(null);
    return [setElement, useElementSize<null | number>(element, read, null)];
}

function widthOf(element: HTMLElement): number {
    return element.getBoundingClientRect().width;
}
