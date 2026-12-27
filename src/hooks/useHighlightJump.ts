'use client';

import {
    useCallback,
    useEffect,
    useEffectEvent,
    useRef,
    useState,
} from 'react';

import type { PdfViewerController } from '~/components/book/viewer/PdfViewerController';

import { pdfUrl } from '~/components/book/bookLocation';
import {
    type HighlightHit,
    hitMark,
    hitTarget,
    planHitJump,
    steppedHitIndex,
} from '~/components/book/highlights';
import { type HighlightState, HighlightStatus } from '~/hooks/useHighlight';

export interface HighlightJump {
    readonly clear: () => void;
    readonly follow: (page: number) => void;
    readonly hitIndex: null | number;
    readonly isShowing: boolean;
    readonly step: (direction: -1 | 1) => void;
}

export interface HighlightSearch {
    readonly highlight: HighlightState;
    readonly mode: null | string;
    readonly page: null | number;
    readonly query: null | string;
    readonly source: null | string;
}

type HighlightViewer = Pick<
    PdfViewerController,
    'goTo' | 'mark' | 'onAskAgain' | 'show'
>;

interface PendingJump {
    readonly page: null | number;
}

export function useHighlightJump(
    viewer: HighlightViewer | null,
    { highlight, mode, page, query, source }: HighlightSearch,
): HighlightJump {
    const [chosen, setChosen] = useState<null | number>(null);
    const [searched, setSearched] = useState({ mode, query });
    if (searched.mode !== mode || searched.query !== query) {
        setSearched({ mode, query });
        setChosen(null);
    }
    const pending = useRef<null | PendingJump>(null);
    const { result, status } = highlight;
    const hits = result?.hits ?? null;
    const isShowing = result !== null && source === pdfUrl(result.pdf);
    const hasFailed =
        status === HighlightStatus.TooMany ||
        status === HighlightStatus.Unavailable;
    const hitIndex =
        chosen !== null && chosen < (hits?.length ?? 0) ? chosen : null;

    const arm = useEffectEvent(() => {
        pending.current = query ? { page } : null;
    });

    useEffect(() => {
        arm();
    }, [mode, query]);

    const jump = useCallback(
        (
            target: HighlightViewer,
            shown: readonly HighlightHit[],
            anchor: null | number,
        ) => {
            const plan = planHitJump(shown, anchor);
            setChosen(plan.index);
            if (plan.target) target.show(plan.target);
        },
        [],
    );

    useEffect(() => {
        if (hasFailed) pending.current = null;
        const anchor = pending.current;
        if (!viewer || !hits || !isShowing || !anchor) return;
        pending.current = null;
        jump(viewer, hits, anchor.page);
    }, [hasFailed, hits, isShowing, jump, viewer]);

    useEffect(() => {
        viewer?.mark(hits && isShowing ? hitMark(hits, hitIndex) : null);
    }, [hitIndex, hits, isShowing, viewer]);

    const follow = (asked: number) => {
        if (!query || hasFailed) return;
        if (viewer && hits && isShowing) jump(viewer, hits, asked);
        else pending.current = { page: asked };
    };

    const followAgain = useEffectEvent(follow);

    useEffect(
        () =>
            viewer?.onAskAgain((asked) => {
                followAgain(asked);
            }),
        [viewer],
    );

    return {
        clear: () => {
            pending.current = null;
            setChosen(null);
        },
        follow,
        hitIndex,
        isShowing,
        step: (direction) => {
            if (!viewer || !hits || hits.length === 0) return;
            const next = steppedHitIndex(hits, hitIndex, page ?? 1, direction);
            const hit = hits[next];
            if (!hit) return;
            setChosen(next);
            viewer.goTo(hitTarget(hit));
        },
    };
}
