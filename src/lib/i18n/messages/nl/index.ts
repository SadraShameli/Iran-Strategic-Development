import type { englishMessages } from '~/lib/i18n/messages/en';
import { dutchAccessMessages } from '~/lib/i18n/messages/nl/access';
import { dutchBookMessages } from '~/lib/i18n/messages/nl/book';
import { dutchChecksMessages } from '~/lib/i18n/messages/nl/checks';
import { dutchCommonMessages } from '~/lib/i18n/messages/nl/common';
import { dutchContactMessages } from '~/lib/i18n/messages/nl/contact';
import { dutchDashboardMessages } from '~/lib/i18n/messages/nl/dashboard';
import { dutchEditorMessages } from '~/lib/i18n/messages/nl/editor';
import { dutchFrontMessages } from '~/lib/i18n/messages/nl/front';
import { dutchOverviewMessages } from '~/lib/i18n/messages/nl/overview';
import { dutchPrivacyMessages } from '~/lib/i18n/messages/nl/privacy';
import { dutchResearchMessages } from '~/lib/i18n/messages/nl/research';
import { dutchSearchMessages } from '~/lib/i18n/messages/nl/search';
import { dutchSnapshotMessages } from '~/lib/i18n/messages/nl/snapshot';
import { dutchTableMessages } from '~/lib/i18n/messages/nl/table';
import type { Translated } from '~/lib/i18n/messages/Translated';

export const dutchMessages: Translated<typeof englishMessages> = {
    access: dutchAccessMessages,
    book: dutchBookMessages,
    checks: dutchChecksMessages,
    common: dutchCommonMessages,
    contact: dutchContactMessages,
    dashboard: dutchDashboardMessages,
    editor: dutchEditorMessages,
    front: dutchFrontMessages,
    overview: dutchOverviewMessages,
    privacy: dutchPrivacyMessages,
    research: dutchResearchMessages,
    search: dutchSearchMessages,
    snapshot: dutchSnapshotMessages,
    table: dutchTableMessages,
};
