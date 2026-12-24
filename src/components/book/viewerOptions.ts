import {
    BookOpenIcon,
    GalleryVerticalIcon,
    type LucideIcon,
    RectangleVerticalIcon,
} from 'lucide-react';

import type { MessageKey } from '~/lib/i18n/Translator';

import { ViewMode } from '~/components/book/viewer/types';
import { PageScope } from '~/lib/book/pageScope';

export enum ViewerTool {
    Chapters = 'chapters',
    EditPage = 'edit-page',
    Fullscreen = 'fullscreen',
    Layout = 'layout',
    PageScope = 'page-scope',
    Sections = 'sections',
    Shortcuts = 'shortcuts',
    Thumbnails = 'thumbnails',
    ZoomSteps = 'zoom-steps',
}

export const VIEW_MODE_OPTIONS: readonly {
    readonly icon: LucideIcon;
    readonly label: MessageKey<'book'>;
    readonly mode: ViewMode;
}[] = [
    {
        icon: GalleryVerticalIcon,
        label: 'layout.continuous',
        mode: ViewMode.Continuous,
    },
    {
        icon: RectangleVerticalIcon,
        label: 'layout.singlePage',
        mode: ViewMode.SinglePage,
    },
    { icon: BookOpenIcon, label: 'layout.spread', mode: ViewMode.Spread },
];

export const PAGE_SCOPE_OPTIONS: readonly {
    readonly label: MessageKey<'book'>;
    readonly scope: PageScope;
    readonly title: MessageKey<'book'>;
}[] = [
    { label: 'scope.all', scope: PageScope.All, title: 'scope.allTitle' },
    {
        label: 'scope.chapter',
        scope: PageScope.Chapter,
        title: 'scope.chapterTitle',
    },
];
