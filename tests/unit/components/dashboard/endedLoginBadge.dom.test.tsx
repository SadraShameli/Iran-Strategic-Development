import { afterEach, describe, expect, it } from 'vitest';

import { BuildStatusBadge } from '~/components/dashboard/BuildStatusBadge';
import { SnapshotClient } from '~/components/snapshot/SnapshotClient';
import { Locale } from '~/lib/i18n/Locale';

import { mount, type Mounted, settle } from '../dom';
import { sampleSnapshot } from '../fixtures';
import { WithSnapshot } from '../seededSnapshot';

describe('the state in the header after the login ended', () => {
    let view: Mounted | undefined;

    afterEach(() => {
        view?.unmount();
        view = undefined;
    });

    it.each([
        [Locale.English, 'Your login has ended'],
        [Locale.Persian, 'مهلت ورود شما تمام شده است'],
    ])('says so in %s and leads to the login', async (locale, label) => {
        const answers = [
            Response.json(sampleSnapshot()),
            new Response(null, { status: 401 }),
        ];
        const client = new SnapshotClient({
            fetch: () => Promise.resolve(answers.shift() ?? Response.error()),
            intervalMs: 3_600_000,
            url: '/api/book/snapshot',
            visibility: {
                isHidden: () => false,
                onChange: () => settleNothing,
            },
        });
        client.start();
        await settle();
        view = mount(
            <WithSnapshot client={client}>
                <BuildStatusBadge />
            </WithSnapshot>,
            locale,
        );
        await client.refresh();
        await settle();

        const link = view.container.querySelector('a');
        expect(link?.getAttribute('aria-label')).toContain(label);
        expect(link?.getAttribute('href')).toBe('/login');
        expect(link?.getAttribute('target')).toBe('_blank');
        client.stop();
    });
});

function settleNothing(): void {
    return;
}
