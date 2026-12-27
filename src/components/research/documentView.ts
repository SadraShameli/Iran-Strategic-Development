import { LazyPart } from '~/lib/request/LazyPart';

export const documentView = new LazyPart(async () => {
    const { ResearchDocumentView } =
        await import('~/components/research/ResearchDocumentView');
    return ResearchDocumentView;
});
