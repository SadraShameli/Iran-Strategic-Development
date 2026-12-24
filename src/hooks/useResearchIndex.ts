'use client';

import type { ResearchIndex } from '~/lib/book/research/researchIndex';

import { type Loaded, useResearchJson } from '~/hooks/useResearchJson';
import { parseIndexResponse } from '~/lib/book/research/researchSchemas';

const INDEX_URL = '/api/research/index';

export function useResearchIndex(): Loaded<ResearchIndex> {
    return useResearchJson(INDEX_URL, parseIndexResponse);
}
