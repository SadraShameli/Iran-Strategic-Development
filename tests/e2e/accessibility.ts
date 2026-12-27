import AxeBuilder from '@axe-core/playwright';
import { expect, type JSHandle, type Page } from '@playwright/test';

const LEVELS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
const WHOLE_PAGE = [...LEVELS, 'best-practice'];
const STILL_LOADING = '[aria-busy="true"]:visible';
const LONGEST_MOVEMENT_MS = 5000;
const MOST_STEPS = 400;
const NAMED = /^- '?\w+ "[^"]/;

const Step = {
    Again: 'again',
    Found: 'found',
    Guard: 'guard',
    Outside: 'outside',
    Stuck: 'stuck',
} as const;

interface Scope {
    readonly within?: string;
}

interface FocusedPart {
    readonly faults: readonly string[];
    readonly place: string;
    readonly step: (typeof Step)[keyof typeof Step];
}

async function waitForMovement(page: Page): Promise<void> {
    await page.evaluate(async (longest) => {
        const end = performance.now() + longest;
        const moving = () =>
            document
                .getAnimations()
                .filter(
                    ({ effect, playState, timeline }) =>
                        playState === 'running' &&
                        timeline instanceof DocumentTimeline &&
                        Number.isFinite(effect?.getComputedTiming().endTime),
                );
        for (
            let batch = moving();
            batch.length > 0 && performance.now() < end;
            batch = moving()
        ) {
            await Promise.race([
                Promise.allSettled(batch.map(({ finished }) => finished)),
                new Promise((resolve) => {
                    setTimeout(resolve, end - performance.now());
                }),
            ]);
        }
    }, LONGEST_MOVEMENT_MS);
}

export async function expectAccessible(
    page: Page,
    { within }: Scope = {},
): Promise<void> {
    await expect(page.locator(STILL_LOADING)).toHaveCount(0);
    await waitForMovement(page);
    const builder = new AxeBuilder({ page }).withTags(
        within === undefined ? WHOLE_PAGE : LEVELS,
    );
    const { violations } = await (
        within === undefined ? builder : builder.include(within)
    ).analyze();
    expect(
        violations.flatMap(({ help, id, nodes }) =>
            nodes.map(({ target }) => `${id}: ${target.join(' ')} (${help})`),
        ),
        `accessibility of ${page.url()}`,
    ).toEqual([]);
}

function lookAtFocus(
    page: Page,
    seen: JSHandle<Set<Element>>,
): Promise<FocusedPart> {
    return page.evaluate(
        async ({ known, longest, steps }) => {
            const element = document.activeElement;
            const place = element?.outerHTML.slice(0, 120) ?? '';
            if (element === null || element === document.body) {
                return { faults: [], place, step: steps.Outside };
            }
            if (
                element.matches(
                    '[data-base-ui-focus-guard], [data-radix-focus-guard]',
                )
            ) {
                return { faults: [], place, step: steps.Guard };
            }
            if (known.has(element)) {
                const [first] = known;
                const mayReturn =
                    element === first ||
                    element.closest(
                        ':is([role=dialog], [role=alertdialog])',
                    ) !== null;
                return {
                    faults: [],
                    place,
                    step: mayReturn ? steps.Again : steps.Stuck,
                };
            }
            known.add(element);

            const nextFrame = () =>
                new Promise((resolve) => {
                    requestAnimationFrame(resolve);
                });
            const topOf = () => element.getBoundingClientRect().top;
            const end = performance.now() + longest;
            let before: number;
            for (
                let still = 0;
                still < 3 && performance.now() < end;
                still = topOf() === before ? still + 1 : 0
            ) {
                before = topOf();
                await nextFrame();
            }

            const hasOutline = (
                part: Element,
                pseudo?: '::after' | '::before',
            ) => {
                const style = getComputedStyle(part, pseudo);
                return (
                    (pseudo === undefined || style.content !== 'none') &&
                    style.outlineStyle !== 'none' &&
                    Number(style.outlineWidth.replace('px', '')) > 0 &&
                    !/^(?:transparent|rgba\(.*, 0\))$/.test(style.outlineColor)
                );
            };
            const hasShadow = (part: Element | null) =>
                part !== null && getComputedStyle(part).boxShadow !== 'none';
            const isRinged = (part: Element | null, levels: number): boolean =>
                part !== null &&
                levels > 0 &&
                (hasOutline(part) ||
                    hasOutline(part, '::before') ||
                    hasOutline(part, '::after') ||
                    isRinged(part.parentElement, levels - 1));
            const hasVisibleFocus =
                isRinged(element, 4) ||
                hasShadow(element.closest('[data-slot=input-group]'));

            const { bottom, left, right, top } =
                element.getBoundingClientRect();
            const [middleX, middleY] = [(left + right) / 2, (top + bottom) / 2];
            const isUncovered = [
                [middleX, middleY],
                [left + 2, middleY],
                [right - 2, middleY],
                [middleX, top + 2],
                [middleX, bottom - 2],
            ].some(([x = 0, y = 0]) => {
                const hit = document.elementFromPoint(x, y);
                return (
                    hit !== null &&
                    (element.contains(hit) ||
                        hit.contains(element) ||
                        hit.closest('label')?.control === element)
                );
            });

            return {
                faults: [
                    ...(hasVisibleFocus ? [] : ['no visible focus']),
                    ...(isUncovered ? [] : ['covered or out of view']),
                ],
                place,
                step: steps.Found,
            };
        },
        { known: seen, longest: LONGEST_MOVEMENT_MS, steps: Step },
    );
}

export async function walkWithTab(page: Page): Promise<void> {
    const faults: string[] = [];
    const seen = await page.evaluateHandle(() => new Set<Element>());
    let found = 0;
    let last = '';
    let timesOutside = 0;
    for (let press = 0; press < MOST_STEPS; press += 1) {
        await page.keyboard.press('Tab');
        const part = await lookAtFocus(page, seen);
        last = part.place;
        if (part.step === Step.Guard) {
            continue;
        }
        if (part.step === Step.Outside && timesOutside === 0) {
            timesOutside += 1;
            continue;
        }
        if (part.step === Step.Stuck) {
            faults.push(`Tab goes round in a part: ${part.place}`);
        }
        if (part.step !== Step.Found) {
            break;
        }
        found += 1;
        const focused = page.locator('*:focus');
        const isFrame = part.place.startsWith('<iframe');
        const isNamed =
            isFrame || NAMED.test(await focused.first().ariaSnapshot());
        faults.push(
            ...[...part.faults, ...(isNamed ? [] : ['no name'])].map(
                (fault) => `${fault}: ${part.place}`,
            ),
        );
    }
    const where = `Tab along ${page.url()}`;
    expect(found, `${where} finds parts`).toBeGreaterThan(0);
    expect(found, `${where} ends, last at ${last}`).toBeLessThan(MOST_STEPS);
    expect(faults, where).toEqual([]);
}
