import {
    BookIcon,
    BookOpenIcon,
    FileTextIcon,
    GalleryVerticalIcon,
    type LucideIcon,
    RectangleVerticalIcon,
} from 'lucide-react';

import type { ZoomPlace } from '~/components/book/ZoomControl';
import type { MessageKey } from '~/lib/i18n/Translator';

import { ViewMode } from '~/components/book/viewer/types';
import { PageScope } from '~/lib/book/pageScope';

export enum ViewerTool {
    Chapters = 'chapters',
    Download = 'download',
    EditPage = 'edit-page',
    Fullscreen = 'fullscreen',
    Layout = 'layout',
    PageScope = 'page-scope',
    Sections = 'sections',
    Thumbnails = 'thumbnails',
    ZoomSteps = 'zoom-steps',
}

export const TOOL_PLACE: Readonly<Record<ViewerTool, string>> = {
    [ViewerTool.Chapters]:
        '@max-[24rem]:hidden pointer-coarse:@max-[34rem]:hidden',
    [ViewerTool.Download]:
        '@max-[20rem]:hidden pointer-coarse:@max-[27rem]:hidden',
    [ViewerTool.EditPage]:
        '@max-[40rem]:hidden pointer-coarse:@max-[47rem]:hidden',
    [ViewerTool.Fullscreen]:
        '@max-[30rem]:hidden pointer-coarse:@max-[40rem]:hidden',
    [ViewerTool.Layout]:
        '@max-[52rem]:hidden pointer-coarse:@max-[64rem]:hidden',
    [ViewerTool.PageScope]:
        '@max-[64rem]:hidden pointer-coarse:@max-[80rem]:hidden',
    [ViewerTool.Sections]:
        '@max-[52rem]:hidden pointer-coarse:@max-[64rem]:hidden',
    [ViewerTool.Thumbnails]:
        '@max-[20rem]:hidden pointer-coarse:@max-[27rem]:hidden',
    [ViewerTool.ZoomSteps]:
        '@max-[59rem]:hidden pointer-coarse:@max-[75rem]:hidden',
};

export const START_WITHOUT_CHAPTERS =
    '@max-[24rem]:rounded-s-md! @max-[24rem]:border-s! pointer-coarse:@max-[34rem]:rounded-s-md! pointer-coarse:@max-[34rem]:border-s!';
export const END_WITHOUT_CHAPTERS =
    '@max-[24rem]:rounded-e-md! pointer-coarse:@max-[34rem]:rounded-e-md!';

export const ZOOM_PLACE: ZoomPlace = {
    arrow: '@max-[40rem]:hidden pointer-coarse:@max-[47rem]:hidden',
    icon: 'hidden @max-[40rem]:block pointer-coarse:@max-[47rem]:block',
    level: '@max-[59rem]:rounded-md! @max-[59rem]:border-s! pointer-coarse:@max-[75rem]:rounded-md! pointer-coarse:@max-[75rem]:border-s!',
    name: '@max-[40rem]:hidden pointer-coarse:@max-[47rem]:hidden',
    steps: TOOL_PLACE[ViewerTool.ZoomSteps],
};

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
    readonly icon: LucideIcon;
    readonly label: MessageKey<'book'>;
    readonly scope: PageScope;
    readonly title: MessageKey<'book'>;
}[] = [
    {
        icon: BookIcon,
        label: 'scope.all',
        scope: PageScope.All,
        title: 'scope.allTitle',
    },
    {
        icon: FileTextIcon,
        label: 'scope.chapter',
        scope: PageScope.Chapter,
        title: 'scope.chapterTitle',
    },
];
