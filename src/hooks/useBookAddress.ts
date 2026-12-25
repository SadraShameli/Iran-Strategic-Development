'use client';

import type { useSearchParams } from 'next/navigation';

import { useTranslations } from 'next-intl';
import { useEffect, useEffectEvent } from 'react';

import type { PdfViewerController } from '~/components/book/viewer/PdfViewerController';
import type { BookSnapshot } from '~/lib/book/snapshot';

import {
    BookParam,
    isUnknownPlace,
    plainPageHref,
} from '~/components/book/bookLocation';
import { type ViewerState, ViewerStatus } from '~/components/book/viewer/types';
import { toast } from '~/components/ui/toast';
import { useAddressPage } from '~/hooks/useAddressPage';
import { replaceAddress } from '~/lib/history/historyEntry';
import { useFormat } from '~/lib/i18n/useFormat';

export interface BookAddress {
    readonly onFollow: (page: number) => void;
    readonly onRead: (page: number) => void;
    readonly page: null | number;
    readonly params: ReturnType<typeof useSearchParams>;
    readonly snapshot: BookSnapshot | null;
    readonly state: Pick<ViewerState, 'page' | 'status'>;
}

const URL_SYNC_DELAY_MS = 250;
const UNKNOWN_PLACE = 'unknown-place';

export function clearSearchFromAddress(page: number): void {
    replaceAddress(plainPageHref(globalThis.location.href, page));
}

export function useBookAddress(
    controller: null | PdfViewerController,
    { onFollow, onRead, page, params, snapshot, state }: BookAddress,
): void {
    const t = useTranslations('book');
    const format = useFormat();
    const version = snapshot?.version ?? null;
    const noteWrittenPage = useAddressPage(controller, page, onFollow);

    const reportUnknownPlace = useEffectEvent(() => {
        if (!snapshot || !isUnknownPlace(params, snapshot)) return;
        toast.info(
            t('pages.unknown', {
                last: format.number(snapshot.book.pageCount),
            }),
            { id: UNKNOWN_PLACE },
        );
    });

    useEffect(() => {
        if (version) reportUnknownPlace();
    }, [params, version]);

    const write = useEffectEvent(() => {
        onRead(state.page);
        noteWrittenPage(state.page);
        replaceBookUrl((search) => {
            search.set(BookParam.Page, String(state.page));
            search.delete(BookParam.Chapter);
            search.delete(BookParam.Note);
        });
    });

    useEffect(() => {
        if (state.status !== ViewerStatus.Ready) return;
        const timer = setTimeout(() => {
            write();
        }, URL_SYNC_DELAY_MS);
        return () => {
            clearTimeout(timer);
        };
    }, [state.page, state.status]);
}

function replaceBookUrl(update: (params: URLSearchParams) => void): void {
    const url = new URL(globalThis.location.href);
    const before = url.search;
    update(url.searchParams);
    if (url.search !== before) {
        replaceAddress(url);
    }
}
