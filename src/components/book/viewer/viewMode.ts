import { ViewMode } from '~/components/book/viewer/types';

const MODES = new Set<string>(Object.values(ViewMode));

export function isViewMode(value: string): value is ViewMode {
    return MODES.has(value);
}
