import type { englishMessages } from '~/lib/i18n/messages/en';
import { persianAccessMessages } from '~/lib/i18n/messages/fa/access';
import { persianBookMessages } from '~/lib/i18n/messages/fa/book';
import { persianChecksMessages } from '~/lib/i18n/messages/fa/checks';
import { persianCommonMessages } from '~/lib/i18n/messages/fa/common';
import { persianContactMessages } from '~/lib/i18n/messages/fa/contact';
import { persianDashboardMessages } from '~/lib/i18n/messages/fa/dashboard';
import { persianEditorMessages } from '~/lib/i18n/messages/fa/editor';
import { persianFrontMessages } from '~/lib/i18n/messages/fa/front';
import { persianOverviewMessages } from '~/lib/i18n/messages/fa/overview';
import { persianPrivacyMessages } from '~/lib/i18n/messages/fa/privacy';
import { persianResearchMessages } from '~/lib/i18n/messages/fa/research';
import { persianSearchMessages } from '~/lib/i18n/messages/fa/search';
import { persianSnapshotMessages } from '~/lib/i18n/messages/fa/snapshot';
import { persianTableMessages } from '~/lib/i18n/messages/fa/table';
import type { Translated } from '~/lib/i18n/messages/Translated';

export const persianMessages: Translated<typeof englishMessages> = {
    access: persianAccessMessages,
    book: persianBookMessages,
    checks: persianChecksMessages,
    common: persianCommonMessages,
    contact: persianContactMessages,
    dashboard: persianDashboardMessages,
    editor: persianEditorMessages,
    front: persianFrontMessages,
    overview: persianOverviewMessages,
    privacy: persianPrivacyMessages,
    research: persianResearchMessages,
    search: persianSearchMessages,
    snapshot: persianSnapshotMessages,
    table: persianTableMessages,
};
