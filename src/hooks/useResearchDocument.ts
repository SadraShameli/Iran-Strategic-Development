'use client';

import { useCallback } from 'react';

import type { ResearchDocument } from '~/lib/book/research/researchDocument';

import { type Reloadable, useLoaded } from '~/hooks/useLoaded';
import { parseDocumentResponse } from '~/lib/book/research/researchSchemas';
import { readJson } from '~/lib/request/readJson';

const DOCUMENT_URL = '/api/research/document';

export function useResearchDocument(id: string): Reloadable<ResearchDocument> {
    return useLoaded(
        useCallback(
            (signal) =>
                readJson(
                    `${DOCUMENT_URL}?id=${encodeURIComponent(id)}`,
                    parseDocumentResponse,
                    signal,
                ),
            [id],
        ),
    );
}
