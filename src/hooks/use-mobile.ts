import { useIsScreen } from '~/hooks/useIsScreen';

const NARROW_SCREEN = '(width < 48rem)';

export function useIsMobile(): boolean {
    return useIsScreen(NARROW_SCREEN);
}
