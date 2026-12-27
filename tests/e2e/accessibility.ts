import AxeBuilder from '@axe-core/playwright';
import { expect, type JSHandle, type Page } from '@playwright/test';

const CONTROLS =
    ':is(a[href], button, input, select, textarea, [role=button], [role=link], [role=switch], [role=checkbox], [role=combobox], [role=slider])';
const GROUPS =
    ':is([role=tablist], [role=radiogroup], [role=toolbar], [role=menubar], [role=grid], [role=listbox], [role=group][data-slot=toggle-group])';
const LISTS = ':is(ul, ol)';
const IN_PARTS =
    'input:is([type=date], [type=datetime-local], [type=month], [type=time], [type=week])';
const LEVELS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
const WHOLE_PAGE = [...LEVELS, 'best-practice'];
const STILL_LOADING = '[aria-busy="true"]:visible';
const LONGEST_MOVEMENT_MS = 5000;
const MOST_STEPS = 1000;
const NAMED = /^- '?\w+ "[^"]/;

const Step = {
    Again: 'again',
    Found: 'found',
    Guard: 'guard',
    NextPart: 'next part',
    Outside: 'outside',
    Stuck: 'stuck',
} as const;

interface Scope {
    readonly within?: string;
}

interface FocusedPart {
    readonly faults: readonly string[];
    readonly isPlainlyNamed: boolean;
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
        async ({ inParts, known, longest, steps }) => {
            const nextFrame = () =>
                new Promise((resolve) => {
                    requestAnimationFrame(resolve);
                });
            const lookNow = () => ({
                focused: document.activeElement,
                top: document.activeElement?.getBoundingClientRect().top,
            });
            const end = performance.now() + longest;
            let now = lookNow();
            for (let still = 0; still < 3 && performance.now() < end;) {
                await nextFrame();
                const next = lookNow();
                still =
                    next.focused === now.focused && next.top === now.top
                        ? still + 1
                        : 0;
                now = next;
            }
            const element = now.focused;
            const place = element?.outerHTML.slice(0, 120) ?? '';
            if (element === null || element === document.body) {
                return {
                    faults: [],
                    isPlainlyNamed: false,
                    place,
                    step: steps.Outside,
                };
            }
            if (
                element.matches(
                    '[data-base-ui-focus-guard], [data-radix-focus-guard]',
                )
            ) {
                return {
                    faults: [],
                    isPlainlyNamed: false,
                    place,
                    step: steps.Guard,
                };
            }
            const isFrame = element.matches('iframe');
            if (
                (isFrame || element.matches(inParts)) &&
                [...known].at(-1) === element
            ) {
                return {
                    faults: [],
                    isPlainlyNamed: false,
                    place,
                    step: steps.NextPart,
                };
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
                    isPlainlyNamed: false,
                    place,
                    step: mayReturn ? steps.Again : steps.Stuck,
                };
            }
            known.add(element);
            if (isFrame) {
                return {
                    faults: [],
                    isPlainlyNamed: false,
                    place,
                    step: steps.Found,
                };
            }

            for (const movement of document.getAnimations()) {
                if (movement instanceof CSSTransition) {
                    movement.finish();
                }
            }
            const isDrawn = ({
                content,
                outlineColor,
                outlineStyle,
                outlineWidth,
            }: CSSStyleDeclaration) =>
                content !== 'none' &&
                outlineStyle !== 'none' &&
                Number(outlineWidth.replace('px', '')) > 0 &&
                !/^(?:transparent|rgba\(.*, 0\))$/.test(outlineColor);
            const around: Element[] = [];
            for (
                let part: Element | null = element;
                part !== null && around.length < 4;
                part = part.parentElement
            ) {
                around.push(part);
            }
            const rings = around.flatMap((part) =>
                ([undefined, '::before', '::after'] as const)
                    .map((pseudo) => ({
                        isInside: pseudo !== undefined,
                        part,
                        style: getComputedStyle(part, pseudo),
                    }))
                    .filter(({ style }) => isDrawn(style)),
            );
            const field = element.closest('[data-slot=input-group]');
            const isOnPartOfBrowser =
                element.matches(inParts) && !element.matches(':focus');
            const hasVisibleFocus =
                rings.length > 0 ||
                isOnPartOfBrowser ||
                (field !== null &&
                    getComputedStyle(field).boxShadow !== 'none');

            const wantedColor = () => {
                const parent = element.parentElement ?? document.body;
                if (
                    getComputedStyle(parent).getPropertyValue('--ring') === ''
                ) {
                    return null;
                }
                const probe = document.createElement('span');
                probe.style.outlineColor = 'var(--ring)';
                parent.append(probe);
                const { outlineColor } = getComputedStyle(probe);
                probe.remove();
                return outlineColor;
            };
            const faultsOfRing = () => {
                const [ring] = rings;
                if (ring === undefined) {
                    return [];
                }
                const wanted = wantedColor();
                const { outlineColor, outlineOffset, outlineWidth } =
                    ring.style;
                const isOwn =
                    wanted === null ||
                    element.matches('[aria-invalid="true"]') ||
                    element.closest('[data-invalid="true"]') !== null ||
                    wanted === outlineColor;
                const grow = ring.isInside
                    ? 0
                    : Number(outlineWidth.replace('px', '')) +
                      Number(outlineOffset.replace('px', ''));
                const box = ring.part.getBoundingClientRect();
                let cutBy: Element | null = null;
                for (
                    let parent = ring.part.parentElement;
                    parent !== null && cutBy === null;
                    parent = parent.parentElement
                ) {
                    const { overflowClipMargin, overflowX, overflowY } =
                        getComputedStyle(parent);
                    const isClipped =
                        overflowX === 'clip' && overflowY === 'clip';
                    const beyond = isClipped
                        ? Number(overflowClipMargin.replace('px', '')) || 0
                        : 0;
                    const reach = grow - beyond - 0.5;
                    const area = parent.getBoundingClientRect();
                    const doesCut =
                        (overflowX !== 'visible' || overflowY !== 'visible') &&
                        box.height <= area.height &&
                        (box.left - reach < area.left ||
                            box.top - reach < area.top ||
                            box.right + reach > area.right ||
                            box.bottom + reach > area.bottom);
                    cutBy = doesCut ? parent : null;
                }
                return [
                    ...(isOwn
                        ? []
                        : [`its ring is ${outlineColor} and not ${wanted}`]),
                    ...(cutBy === null
                        ? []
                        : [`its ring is cut off by ${cutBy.tagName}`]),
                ];
            };

            const { bottom, left, right, top } =
                element.getBoundingClientRect();
            const [middleX, middleY] = [(left + right) / 2, (top + bottom) / 2];
            let frame = element.parentElement;
            while (frame !== null) {
                const { overflowX, overflowY } = getComputedStyle(frame);
                if (overflowX !== 'visible' || overflowY !== 'visible') {
                    break;
                }
                frame = frame.parentElement;
            }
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
                        (hit.contains(element) &&
                            frame?.contains(hit) !== false) ||
                        hit.closest('label')?.control === element)
                );
            });

            const isPlainlyNamed =
                !element.hasAttribute('aria-labelledby') &&
                (Boolean(element.getAttribute('aria-label')?.trim()) ||
                    (element.matches('a[href], button') &&
                        element.querySelector('[aria-hidden]') === null &&
                        [...element.querySelectorAll('*')].every((part) =>
                            part.checkVisibility(),
                        ) &&
                        element.textContent.trim() !== ''));

            return {
                faults: [
                    ...(hasVisibleFocus ? [] : ['no visible focus']),
                    ...faultsOfRing(),
                    ...(isUncovered ? [] : ['covered or out of view']),
                ],
                isPlainlyNamed,
                place,
                step: steps.Found,
            };
        },
        {
            inParts: IN_PARTS,
            known: seen,
            longest: LONGEST_MOVEMENT_MS,
            steps: Step,
        },
    );
}

function lookForUnreached(
    page: Page,
    seenOnEachWay: readonly JSHandle<Set<Element>>[],
): Promise<string[]> {
    return page.evaluate(
        ({ controls, groups, lists, ways }) => {
            const known = new Set(ways.flatMap((way) => [...way]));
            const reached = [...known];
            const isOneStop = (element: Element) => {
                const group = element.closest(groups);
                const list = element.closest(lists);
                return reached.some(
                    (one) =>
                        group?.contains(one) === true ||
                        (group !== null &&
                            one
                                .getAttribute('aria-controls')
                                ?.split(' ')
                                .includes(group.id) === true) ||
                        (element.matches('[tabindex="-1"]') &&
                            one.matches('[tabindex="0"]') &&
                            list?.contains(one) === true),
                );
            };
            return [...document.querySelectorAll(controls)]
                .filter(
                    (element) =>
                        !known.has(element) &&
                        element.checkVisibility({ visibilityProperty: true }) &&
                        !element.matches(
                            ':disabled, [aria-disabled=true], [type=hidden]',
                        ) &&
                        element.closest('[inert], [aria-hidden=true]') === null,
                )
                .filter((element) => !isOneStop(element))
                .map((element) => element.outerHTML.slice(0, 120));
        },
        {
            controls: CONTROLS,
            groups: GROUPS,
            lists: LISTS,
            ways: [...seenOnEachWay],
        },
    );
}

async function walk(
    page: Page,
    key: 'Shift+Tab' | 'Tab',
): Promise<{ faults: string[]; seen: JSHandle<Set<Element>> }> {
    const faults: string[] = [];
    const seen = await page.evaluateHandle(() => new Set<Element>());
    let found = 0;
    let last = '';
    let timesOutside = 0;
    for (let press = 0; press < MOST_STEPS; press += 1) {
        await page.keyboard.press(key);
        const part = await lookAtFocus(page, seen);
        last = part.place;
        if (part.step === Step.Guard || part.step === Step.NextPart) {
            continue;
        }
        if (part.step === Step.Outside && timesOutside === 0) {
            timesOutside += 1;
            continue;
        }
        if (part.step === Step.Stuck) {
            faults.push(`goes round in a part: ${part.place}`);
        }
        if (part.step !== Step.Found) {
            break;
        }
        found += 1;
        const isNamed =
            part.isPlainlyNamed ||
            part.place.startsWith('<iframe') ||
            NAMED.test(await page.locator('*:focus').first().ariaSnapshot());
        faults.push(
            ...[...part.faults, ...(isNamed ? [] : ['no name'])].map(
                (fault) => `${fault}: ${part.place}`,
            ),
        );
    }
    const where = `${key} along ${page.url()}`;
    expect(found, `${where} finds parts`).toBeGreaterThan(0);
    expect(found, `${where} ends, last at ${last}`).toBeLessThan(MOST_STEPS);
    return { faults, seen };
}

export async function walkWithTab(page: Page): Promise<void> {
    const there = await walk(page, 'Tab');
    const back = await walk(page, 'Shift+Tab');
    const unreached = await lookForUnreached(page, [there.seen, back.seen]);
    expect(
        [
            ...there.faults,
            ...unreached.map((place) => `not reached: ${place}`),
            ...back.faults
                .filter((fault) => !there.faults.includes(fault))
                .map((fault) => `on the way back, ${fault}`),
        ],
        `Tab along ${page.url()}`,
    ).toEqual([]);
}
