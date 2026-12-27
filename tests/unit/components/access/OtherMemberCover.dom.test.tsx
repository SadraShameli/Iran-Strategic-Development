import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
    click,
    focus,
    mount,
    type Mounted,
    press,
    settle,
    textOf,
} from '~tests/unit/components/dom';
import { sampleSnapshot } from '~tests/unit/components/fixtures';
import { WithSnapshot } from '~tests/unit/components/seededSnapshot';

import { OtherMemberCover } from '~/components/access/OtherMemberCover';
import { SnapshotClient } from '~/components/snapshot/SnapshotClient';
import { useUnsavedWork } from '~/hooks/unsavedWork';
import { MEMBER_HEADER } from '~/lib/book/snapshot';

const reload = vi.hoisted(() => vi.fn());

vi.mock('~/lib/request/reloadPage', () => ({ reloadPage: reload }));

function Field({ isKept }: Readonly<{ isKept: boolean }>) {
    useUnsavedWork(
        () => true,
        () => isKept,
    );
    return <input />;
}

describe('a page of a member after somebody else logged in', () => {
    const answer = { member: 'mina' };
    let client: SnapshotClient;
    let view: Mounted | undefined;

    beforeEach(() => {
        answer.member = 'mina';
        client = new SnapshotClient({
            buildingIntervalMs: 3_600_000,
            fetch: () =>
                Promise.resolve(
                    Response.json(sampleSnapshot(), {
                        headers: { [MEMBER_HEADER]: answer.member },
                    }),
                ),
            idleIntervalMs: 3_600_000,
            url: '/api/book/snapshot',
            visibility: { isHidden: () => false, onChange: () => vi.fn() },
        });
    });

    afterEach(() => {
        view?.unmount();
        view = undefined;
        client.stop();
        reload.mockReset();
    });

    const cover = () => document.querySelector('[data-slot="cover"]');
    const isCovered = () =>
        document.documentElement.dataset.covered !== undefined;
    const button = (name: string) =>
        [...document.querySelectorAll('button')].find(
            (element) => textOf(element) === name,
        ) ?? null;

    async function logIn(member: string): Promise<void> {
        answer.member = member;
        await act(() => client.refresh());
        await settle();
    }

    async function openAsMina(isKept: boolean): Promise<void> {
        client.start();
        view = mount(
            <WithSnapshot client={client}>
                <Field isKept={isKept} />
                <OtherMemberCover memberId="mina" />
            </WithSnapshot>,
        );
        await settle();
        expect(cover()).toBeNull();
        expect(isCovered()).toBe(false);
    }

    it('is covered until its own member is back, with the text and the cursor where they were', async () => {
        await openAsMina(true);
        const field = document.querySelector('input');
        focus(field);

        await logIn('omid');
        expect(textOf(cover())).toContain(
            'Another member has logged in with this browser',
        );
        expect(isCovered()).toBe(true);
        expect(document.activeElement).toBe(button('Reload'));
        press(cover(), 'Escape');
        await settle();
        expect(cover()).not.toBeNull();

        await logIn('mina');
        expect(cover()).toBeNull();
        expect(isCovered()).toBe(false);
        expect(document.querySelector('input')).toBe(field);
        expect(document.activeElement).toBe(field);
    });

    it('takes a heading that is being typed out of the title of the tab', async () => {
        document.title = 'What Mina is writing';
        await openAsMina(true);

        await logIn('omid');
        expect(document.title).toContain('opened for another member');
        expect(document.title).not.toContain('Mina');

        await logIn('mina');
        expect(document.title).toBe('What Mina is writing');
    });

    it('gives a fresh page without a question when the text is kept as a draft', async () => {
        await openAsMina(true);
        await logIn('omid');

        click(button('Reload'));

        expect(reload).toHaveBeenCalledTimes(1);
    });

    it('asks first when something typed is kept nowhere', async () => {
        await openAsMina(false);
        await logIn('omid');

        click(button('Reload'));
        expect(textOf(cover())).toContain('Discard what was typed?');
        act(() => {
            button('Discard')?.dispatchEvent(
                new MouseEvent('click', { bubbles: true, detail: 2 }),
            );
        });
        click(button('Go back'));
        expect(textOf(cover())).toContain('opened for another member');
        expect(reload).not.toHaveBeenCalled();

        click(button('Reload'));
        click(button('Discard'));
        expect(reload).toHaveBeenCalledTimes(1);
    });
});
