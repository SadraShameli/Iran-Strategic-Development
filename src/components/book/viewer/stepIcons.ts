import {
    ChevronDownIcon,
    ChevronLeftIcon,
    ChevronRightIcon,
    ChevronsDownIcon,
    ChevronsLeftIcon,
    ChevronsRightIcon,
    ChevronsUpIcon,
    ChevronUpIcon,
    type LucideIcon,
} from 'lucide-react';

import { ViewMode } from '~/components/book/viewer/types';

export interface StepIcons {
    readonly next: LucideIcon;
    readonly nextChapter: LucideIcon;
    readonly previous: LucideIcon;
    readonly previousChapter: LucideIcon;
}

const BELOW_EACH_OTHER: StepIcons = {
    next: ChevronDownIcon,
    nextChapter: ChevronsDownIcon,
    previous: ChevronUpIcon,
    previousChapter: ChevronsUpIcon,
};

const RIGHT_TO_LEFT: StepIcons = {
    next: ChevronLeftIcon,
    nextChapter: ChevronsLeftIcon,
    previous: ChevronRightIcon,
    previousChapter: ChevronsRightIcon,
};

export function stepIcons(mode: ViewMode): StepIcons {
    return mode === ViewMode.Continuous ? BELOW_EACH_OTHER : RIGHT_TO_LEFT;
}
