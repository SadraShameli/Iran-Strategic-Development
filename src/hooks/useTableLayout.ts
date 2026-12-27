import { useElementSize } from '~/hooks/useElementSize';
import { inRem } from '~/lib/inRem';
import { layoutAt, TableLayout } from '~/lib/table/tableLayout';

export function useHeight(element: HTMLElement | null): number {
    return useElementSize(element, heightOf, 0);
}

export function useTableLayout(element: HTMLElement | null): TableLayout {
    return useElementSize(element, shownLayout, TableLayout.Full);
}

function heightOf(element: HTMLElement): number {
    return element.offsetHeight;
}

function shownLayout(element: HTMLElement): TableLayout {
    const width = element.clientWidth;
    return width === 0 ? TableLayout.Full : layoutAt(inRem(width));
}
