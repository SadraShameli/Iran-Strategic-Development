'use client';

import type { ResearchDocument } from '~/lib/book/research/researchDocument';

import { type Loaded, useResearchJson } from '~/hooks/useResearchJson';
import { parseDocumentResponse } from '~/lib/book/research/researchSchemas';

const DOCUMENT_URL = '/api/research/document';

export function useResearchDocument(
    id: null | string,
): Loaded<ResearchDocument> {
    return useResearchJson(
        id === null ? null : `${DOCUMENT_URL}?id=${encodeURIComponent(id)}`,
        parseDocumentResponse,
    );
}
