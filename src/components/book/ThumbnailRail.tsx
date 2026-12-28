'use client';

import { cn } from 'cn';
import { useTranslations } from 'next-intl';
import Image from 'next/image';
import { memo, useEffect, useRef, useState, useSyncExternalStore } from 'react';

import { ThumbnailImages } from '~/components/book/viewer/ThumbnailImages';
import { ThumbnailScheduler } from '~/components/book/viewer/ThumbnailScheduler';
import type { ThumbnailTask } from '~/components/book/viewer/types';
import { AspectRatio } from '~/components/ui/aspect-ratio';
import { Button } from '~/components/ui/button';
import { ScrollArea } from '~/components/ui/scroll-area';
import type { PageSpan } from '~/lib/book/snapshot';
import { useFormat } from '~/lib/i18n/useFormat';

export interface ThumbnailRailProps {
    readonly className?: string;
    readonly isDimmed: boolean;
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
    className,
    isDimmed,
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
            ?.querySelector(`li[data-page="${CSS.escape(String(page))}"]`)
            ?.scrollIntoView({ block: 'nearest' });
    }, [end, page, pageAspect, start]);

    return (
        <ScrollArea className={cn('h-full shrink-0', className)}>
            <nav aria-label={t('thumbnails.label')}>
                <ol
                    className="grid grid-cols-[repeat(auto-fill,7.5rem)] justify-center gap-1 p-3"
                    ref={listRef}
                    style={{
                        gridAutoRows: `calc(${String(THUMBNAIL_WIDTH * pageAspect)}px + 2.25rem)`,
                    }}
                >
                    {pages.map((number) => {
                        const caption = format.number(number);
                        return (
                            <Thumbnail
                                aspect={pageAspect}
                                caption={caption}
                                isCurrent={number === page}
                                isDimmed={isDimmed}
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
    isDimmed,
    label,
    onLoaded,
    onSelect,
    page,
    url,
}: Readonly<{
    aspect: number;
    caption: string;
    isCurrent: boolean;
    isDimmed: boolean;
    label: string;
    onLoaded: (url: string) => void;
    onSelect: (page: number) => void;
    page: number;
    url: null | string;
}>) {
    return (
        <li className="scroll-my-24 [content-visibility:auto]" data-page={page}>
            <Button
                aria-current={isCurrent ? 'page' : undefined}
                aria-label={label}
                className="size-full flex-col gap-1.5 p-2"
                data-slot="thumbnail"
                onClick={() => {
                    onSelect(page);
                }}
                variant="ghost"
            >
                <AspectRatio
                    className={cn(
                        'overflow-hidden rounded-xs bg-white shadow-sm outline -outline-offset-1 outline-border',
                        isCurrent &&
                            'outline-2 outline-offset-2 outline-signal',
                        isDimmed && 'dark:brightness-75',
                    )}
                    ratio={1 / aspect}
                >
                    {url ? (
                        <Image
                            alt=""
                            className="animate-in duration-450 fade-in motion-reduce:animate-none"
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
