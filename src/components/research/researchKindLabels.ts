import type { MessageKey } from '~/lib/i18n/Translator';

import { DocumentKind } from '~/lib/book/corpus/enums';

export const RESEARCH_KIND_LABELS: Readonly<
    Record<DocumentKind, MessageKey<'research'>>
> = {
    [DocumentKind.Audit]: 'kinds.audit',
    [DocumentKind.Cluster]: 'kinds.cluster',
    [DocumentKind.ClusterAggregate]: 'kinds.clusterAggregate',
    [DocumentKind.Comparative]: 'kinds.comparative',
    [DocumentKind.Country]: 'kinds.country',
    [DocumentKind.Manuscript]: 'kinds.manuscript',
    [DocumentKind.Protocol]: 'kinds.protocol',
    [DocumentKind.Rc]: 'kinds.rc',
    [DocumentKind.Topic]: 'kinds.topic',
    [DocumentKind.Unclassified]: 'kinds.unclassified',
};
