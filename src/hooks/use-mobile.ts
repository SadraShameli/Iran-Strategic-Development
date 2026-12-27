import { useIsScreen } from '~/hooks/useIsScreen';

export const NARROW_SCREEN = '(max-width: 767px)';

export function useIsMobile(): boolean {
    return useIsScreen(NARROW_SCREEN);
}
