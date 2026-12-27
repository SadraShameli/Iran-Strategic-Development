import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { EditingProvider } from '~/components/editor/EditingProvider';
import { StructureDialogsProvider } from '~/components/editor/StructureDialogs';
import { OverviewCharts } from '~/components/overview/OverviewCharts';
import { OverviewView } from '~/components/overview/OverviewView';
import { SnapshotClient } from '~/components/snapshot/SnapshotClient';
import { SnapshotContext } from '~/components/snapshot/SnapshotProvider';
import { type BookSnapshot } from '~/lib/book/snapshot';
import { leftToRight } from '~/lib/i18n/bidi';
import { Locale } from '~/lib/i18n/Locale';

import { goTo } from '../../../stubs/addressBar';
import { mount, type Mounted, textOf } from '../dom';
import { failedSnapshot, newInstallation, sampleSnapshot } from '../fixtures';
import { seededSnapshotClient, WithSnapshot } from '../seededSnapshot';

vi.mock('next/navigation', async () => ({
    ...(await import('../../../stubs/addressBar')),
    usePathname: () => '/dashboard',
}));

const plots = vi.hoisted(() => ({ isAsked: false }));

vi.mock('~/components/overview/OverviewPlots', async (original) => {
    plots.isAsked = true;
    return original();
});

const LENGTHS = { en: 'Words per chapter', fa: 'تعداد واژه‌ها در هر فصل' };
const PROGRESS = { en: 'Progress per part', fa: 'پیشرفت هر بخش' };

function wordsOf(row: HTMLElement | undefined): string[] {
    return [
        textOf(row?.firstElementChild),
        textOf(row?.querySelector('.sr-only')),
    ];
}

describe('the overview', () => {
    let view: Mounted | undefined;

    it('fetches the bars while the book is still on its way', async () => {
        const waiting = new SnapshotClient({
            fetch: () => Promise.reject(new Error('never asked')),
            intervalMs: 1000,
            url: '/api/book/snapshot',
            visibility: { isHidden: () => false, onChange: () => vi.fn() },
        });
        expect(plots.isAsked).toBe(false);
        view = mount(
            <SnapshotContext value={waiting}>
                <OverviewView />
            </SnapshotContext>,
        );

        await vi.waitFor(() => {
            expect(plots.isAsked).toBe(true);
        });
    });

    beforeEach(() => {
        goTo('');
    });

    afterEach(() => {
        view?.unmount();
        view = undefined;
    });

    function rows(label: string): HTMLElement[] {
        return [
            ...(view?.container.querySelectorAll<HTMLElement>(
                `ol[aria-label="${CSS.escape(label)}"] a`,
            ) ?? []),
        ];
    }

    describe('the charts', () => {
        it('lists every written chapter with its words, and links it', () => {
            view = mount(<OverviewCharts snapshot={sampleSnapshot()} />);

            expect(rows(LENGTHS.en)).toHaveLength(1);
            expect(rows(LENGTHS.en).map((row) => wordsOf(row))).toEqual([
                ['6پشت‌بام سبز شهر', '12,000 words'],
            ]);
            expect(rows(LENGTHS.en)[0]?.getAttribute('href')).toBe(
                '/book?chapter=6',
            );
            expect(textOf(view.container)).toContain(
                '12,000 words in 1 written chapter, without the notes.',
            );
        });

        it('keeps the room of a bar until the bar is there', async () => {
            view = mount(<OverviewCharts snapshot={sampleSnapshot()} />);
            const bars = () => [
                ...(view?.container.querySelectorAll<HTMLElement>(
                    ':scope ol a > span[aria-hidden] > :first-child',
                ) ?? []),
            ];

            expect(bars()).toHaveLength(4);
            for (const bar of bars()) {
                expect(bar.className).toContain('flex-1');
            }
            await act(async () => {
                await vi.waitFor(() => {
                    expect(bars().map((bar) => bar.dataset.slot)).toEqual(
                        bars().map(() => 'chart'),
                    );
                });
            });
        });

        it('counts the written chapters of each part and of the rest', () => {
            view = mount(<OverviewCharts snapshot={sampleSnapshot()} />);

            expect(textOf(view.container)).toContain(
                '1 of 4 chapters written.',
            );
            expect(
                rows(PROGRESS.en).map((row) =>
                    textOf(row.querySelector('.sr-only')),
                ),
            ).toEqual([
                '0 of 1 chapter written, 1 planned',
                '0 of 1 chapter written, 1 planned',
                '1 of 2 chapters written, 1 planned',
            ]);
            expect(textOf(rows(PROGRESS.en)[2])).toContain('Outside the parts');
        });

        it('opens the chapters of a part in the table below', () => {
            goTo('?checks-page=2');
            view = mount(<OverviewCharts snapshot={sampleSnapshot()} />);

            expect(
                rows(PROGRESS.en).map((row) => row.getAttribute('href')),
            ).toEqual([
                '/dashboard?checks-page=2&chapters-is-part=1#chapters',
                '/dashboard?checks-page=2&chapters-is-part=2#chapters',
                '/dashboard?checks-page=2&chapters-is-part=none#chapters',
            ]);
        });

        it('reads in Persian with Persian digits', () => {
            view = mount(
                <OverviewCharts snapshot={sampleSnapshot()} />,
                Locale.Persian,
            );

            expect(wordsOf(rows(LENGTHS.fa)[0])).toEqual([
                '۶پشت‌بام سبز شهر',
                '۱۲٬۰۰۰ واژه',
            ]);
            expect(textOf(rows(PROGRESS.fa)[0])).toContain('۰ از ۱');
            expect(textOf(view.container)).toContain(
                '۱ فصل از ۴ فصل نوشته شده است.',
            );
        });

        it('leaves out what a new book cannot show yet', () => {
            const snapshot = sampleSnapshot();
            const planned = {
                ...snapshot,
                chapters: snapshot.chapters.map((chapter) => ({
                    ...chapter,
                    planned: true,
                    words: 0,
                })),
            };
            view = mount(<OverviewCharts snapshot={planned} />);
            expect(rows(LENGTHS.en)).toHaveLength(0);
            expect(rows(PROGRESS.en)).toHaveLength(3);

            view.rerender(
                <OverviewCharts snapshot={{ ...planned, parts: [] }} />,
            );
            expect(textOf(view.container)).toBe('');
        });
    });

    describe('the page', () => {
        async function render(
            snapshot: BookSnapshot,
            locale = Locale.English,
        ): Promise<HTMLElement> {
            const client = await seededSnapshotClient(snapshot);
            view = mount(
                <EditingProvider>
                    <WithSnapshot client={client}>
                        <StructureDialogsProvider>
                            <OverviewView />
                        </StructureDialogsProvider>
                    </WithSnapshot>
                </EditingProvider>,
                locale,
            );
            return view.container;
        }

        it('opens with the title of the book, read right to left', async () => {
            const page = await render(sampleSnapshot());
            const title = page.querySelector('h2');

            expect(textOf(title)).toBe('باغبانی در شهر');
            expect(title?.getAttribute('dir')).toBe('rtl');
            expect(textOf(page)).toContain('راهنمای باغچه‌های کوچک');
        });

        it('stays silent about updates that work', async () => {
            const page = await render(sampleSnapshot());

            expect(page.querySelector('#build')).toBeNull();
            expect(page.querySelector('#chapters')).not.toBeNull();
        });

        it.each([
            [Locale.English, 'The PDF could not be updated'],
            [Locale.Persian, `${leftToRight('PDF')} به‌روز نشد`],
        ])(
            'puts a failed update above the charts in %s',
            async (locale, text) => {
                const page = await render(failedSnapshot(), locale);
                const problem = page.querySelector('#build');
                const chart = page.querySelector('ol[aria-label]');

                expect(textOf(problem)).toContain(text);
                expect(
                    chart === null
                        ? 0
                        : (problem?.compareDocumentPosition(chart) ?? 0) &
                              Node.DOCUMENT_POSITION_FOLLOWING,
                ).not.toBe(0);
            },
        );

        it.each([
            [Locale.English, 'There is no book yet', 'Start the first chapter'],
            [Locale.Persian, 'هنوز کتابی نیست', 'آغاز نخستین فصل'],
            [Locale.Dutch, 'Er is nog geen boek', 'Eerste hoofdstuk beginnen'],
        ])(
            'shows a new installation in %s as a beginning and not as a fault',
            async (locale, title, action) => {
                const page = await render(newInstallation(), locale);

                expect(textOf(page)).toContain(title);
                expect(textOf(page.querySelector('button'))).toBe(action);
                expect(page.querySelector('#build')).toBeNull();
                expect(page.querySelector('[data-slot="card"]')).toBeNull();
            },
        );

        it('waits with placeholders until the first answer', () => {
            const waiting = new SnapshotClient({
                buildingIntervalMs: 1000,
                fetch: () => Promise.reject(new Error('never asked')),
                idleIntervalMs: 1000,
                url: '/api/book/snapshot',
                visibility: {
                    isHidden: () => false,
                    onChange: () => vi.fn(),
                },
            });
            view = mount(
                <SnapshotContext value={waiting}>
                    <OverviewView />
                </SnapshotContext>,
            );

            expect(
                view.container.querySelector('[aria-busy="true"]'),
            ).not.toBeNull();
            expect(textOf(view.container)).toBe('');
        });
    });
});
