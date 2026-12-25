import { type StepIcons, stepIcons } from '~/components/book/viewer/stepIcons';
import { ViewMode } from '~/components/book/viewer/types';
import { TextDirection } from '~/lib/i18n/Locale';
import { useDirection } from '~/lib/i18n/useDirection';

export interface PageSteps {
    readonly icons: StepIcons;
    readonly startsWithNext: boolean;
}

export function usePageSteps(mode: ViewMode): PageSteps {
    const direction = useDirection();
    return {
        icons: stepIcons(mode),
        startsWithNext:
            mode !== ViewMode.Continuous &&
            direction === TextDirection.LeftToRight,
    };
}
