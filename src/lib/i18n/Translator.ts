import type {
    createTranslator,
    MessageKeys,
    NamespaceKeys,
    NestedKeyOf,
    NestedValueOf,
} from 'next-intl';

import type { Messages } from '~/lib/i18n/messages';

export type MessageKey<Namespace extends MessageNamespace> = MessageKeys<
    NestedValueOf<Messages, Namespace>,
    NestedKeyOf<NestedValueOf<Messages, Namespace>>
>;

export type MessageNamespace = NamespaceKeys<Messages, NestedKeyOf<Messages>>;

export type Translator<Namespace extends MessageNamespace> = ReturnType<
    typeof createTranslator<Messages, Namespace>
>;
