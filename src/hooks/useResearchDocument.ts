'use client';

import { useCallback } from 'react';

import { type Reloadable, useLoaded } from '~/hooks/useLoaded';
import { parseDocumentResponse } from '~/lib/book/research/researchAnswers';
import type { ResearchDocument } from '~/lib/book/research/researchDocument';
import { EarlyAnswer } from '~/lib/request/EarlyAnswer';
import { readJson } from '~/lib/request/readJson';

const DOCUMENT_URL = '/api/research/document';

export const researchDocuments = new EarlyAnswer(
    (id: string, signal?: AbortSignal) =>
        readJson(
            `${DOCUMENT_URL}?id=${encodeURIComponent(id)}`,
            parseDocumentResponse,
            signal,
        ),
);

export function useResearchDocument(id: string): Reloadable<ResearchDocument> {
    return useLoaded(
        useCallback((signal) => researchDocuments.read(id, signal), [id]),
    );
}
