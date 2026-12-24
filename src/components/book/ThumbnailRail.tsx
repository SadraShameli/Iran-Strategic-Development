'use client';

import { cn } from 'cn';
import { useTranslations } from 'next-intl';
import Image from 'next/image';
import { memo, useEffect, useRef, useState, useSyncExternalStore } from 'react';

import type { ThumbnailTask } from '~/components/book/viewer/types';
import type { PageSpan } from '~/lib/book/snapshot';

import { ThumbnailImages } from '~/components/book/viewer/ThumbnailImages';
import { ThumbnailScheduler } from '~/components/book/viewer/ThumbnailScheduler';
import { AspectRatio } from '~/components/ui/aspect-ratio';
import { Button } from '~/components/ui/button';
import { ScrollArea } from '~/components/ui/scroll-area';
import { useFormat } from '~/lib/i18n/useFormat';

export interface ThumbnailRailProps {
    readonly onSelect: (page: number) => void;
    readonly page: number;
    readonly pageAspect: number;
    readonly pages: PageSpan;
    readonly renderer: null | ThumbnailRenderer;
    readonly source: null | string;
}

export interface ThumbnailRenderer {
    renderThumbnail(
        page: number,
        canvas: HTMLCanvasElement,
        cssWidth: number,
    ): ThumbnailTask;
}

interface DrawJob {
    isCancelled: boolean;
}

const THUMBNAIL_WIDTH = 104;
const CONCURRENT_RENDERS = 2;
const PREFETCH_MARGIN = '600px 0px';
const NO_URLS: ReadonlyMap<number, string> = new Map();

export function ThumbnailRail({
    onSelect,
    page,
    pageAspect,
    pages: { end, start },
    renderer,
    source,
}: ThumbnailRailProps) {
    const t = useTranslations('book');
    const format = useFormat();
    const listRef = useRef<HTMLOListElement>(null);
    const [images] = useState(() => new ThumbnailImages());
    const urls = useSyncExternalStore(
        images.subscribe,
        images.urls,
        () => NO_URLS,
    );
    const pages = Array.from(
        { length: Math.max(0, end - start + 1) },
        (_, index) => start + index,
    );

    useEffect(
        () => () => {
            images.free();
        },
        [images],
    );

    useEffect(() => {
        const list = listRef.current;
        if (!list || !renderer || !source) return;
        const scheduler = new ThumbnailScheduler(CONCURRENT_RENDERS);
        const running = new Map<number, () => void>();
        const draw = (number: number): ThumbnailTask => {
            const canvas = list.ownerDocument.createElement('canvas');
            const task = renderer.renderThumbnail(
                number,
                canvas,
                THUMBNAIL_WIDTH,
            );
            const job: DrawJob = { isCancelled: false };
            const finish = async (): Promise<void> => {
                await task.promise;
                const url = await images.encode(canvas, number);
                if (job.isCancelled) {
                    URL.revokeObjectURL(url);
                    return;
                }
                images.show(number, url, source);
            };
            return {
                cancel: () => {
                    job.isCancelled = true;
                    task.cancel();
                },
                promise: finish(),
            };
        };
        const observer = new IntersectionObserver(
            (entries) => {
                for (const { isIntersecting, target } of entries) {
                    if (!(target instanceof HTMLElement)) continue;
                    const number = Number(target.dataset.page);
                    if (!isIntersecting) {
                        running.get(number)?.();
                        running.delete(number);
                        continue;
                    }
                    if (
                        running.has(number) ||
                        images.isCurrent(number, source)
                    ) {
                        continue;
                    }
                    running.set(
                        number,
                        scheduler.schedule(() => draw(number)),
                    );
                }
            },
            {
                root: list.closest('[data-slot="scroll-area-viewport"]'),
                rootMargin: PREFETCH_MARGIN,
            },
        );
        for (const item of list.querySelectorAll('li[data-page]')) {
            observer.observe(item);
        }
        return () => {
            observer.disconnect();
            for (const cancel of running.values()) cancel();
        };
    }, [end, images, renderer, source, start]);

    useEffect(() => {
        listRef.current
            ?.querySelector('[aria-current="page"]')
            ?.scrollIntoView({ block: 'nearest' });
    }, [page]);

    return (
        <ScrollArea className="h-full w-36 shrink-0 border-e bg-muted/30">
            <nav aria-label={t('thumbnails.label')}>
                <ol className="flex flex-col gap-1 p-3" ref={listRef}>
                    {pages.map((number) => {
                        const caption = format.number(number);
                        return (
                            <Thumbnail
                                aspect={pageAspect}
                                caption={caption}
                                isCurrent={number === page}
                                key={number}
                                label={t('thumbnails.page', { page: caption })}
                                onLoaded={images.loaded}
                                onSelect={onSelect}
                                page={number}
                                url={urls.get(number) ?? null}
                            />
                        );
                    })}
                </ol>
            </nav>
        </ScrollArea>
    );
}

const Thumbnail = memo(function Thumbnail({
    aspect,
    caption,
    isCurrent,
    label,
    onLoaded,
    onSelect,
    page,
    url,
}: Readonly<{
    aspect: number;
    caption: string;
    isCurrent: boolean;
    label: string;
    onLoaded: (url: string) => void;
    onSelect: (page: number) => void;
    page: number;
    url: null | string;
}>) {
    return (
        <li
            className="[contain-intrinsic-block-size:auto_10rem] [content-visibility:auto]"
            data-page={page}
        >
            <Button
                aria-current={isCurrent ? 'page' : undefined}
                aria-label={label}
                className="group h-auto w-full flex-col gap-1.5 p-1.5"
                data-slot="thumbnail"
                onClick={() => {
                    onSelect(page);
                }}
                variant="ghost"
            >
                <AspectRatio
                    className={cn(
                        'overflow-hidden rounded-sm bg-white shadow-sm ring-1 ring-border transition-shadow',
                        isCurrent && 'ring-2 ring-primary',
                    )}
                    ratio={1 / aspect}
                >
                    {url ? (
                        <Image
                            alt=""
                            fill
                            onLoad={() => {
                                onLoaded(url);
                            }}
                            sizes={`${String(THUMBNAIL_WIDTH)}px`}
                            src={url}
                            unoptimized
                        />
                    ) : null}
                </AspectRatio>
                <span
                    className={cn(
                        'text-xs text-muted-foreground tabular-nums',
                        isCurrent && 'font-medium text-foreground',
                    )}
                >
                    {caption}
                </span>
            </Button>
        </li>
    );
});
