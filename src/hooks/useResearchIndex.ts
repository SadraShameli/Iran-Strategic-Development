'use client';

import type { ResearchIndex } from '~/lib/book/research/researchIndex';

import { type Reloadable, useLoaded } from '~/hooks/useLoaded';
import { parseIndexResponse } from '~/lib/book/research/researchSchemas';
import { readJson } from '~/lib/request/readJson';

const INDEX_URL = '/api/research/index';

export function useResearchIndex(): Reloadable<ResearchIndex> {
    return useLoaded(loadIndex);
}

function loadIndex(signal: AbortSignal): Promise<null | ResearchIndex> {
    return readJson(INDEX_URL, parseIndexResponse, signal);
}
