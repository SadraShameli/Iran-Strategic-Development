export interface RouteBundle {
    readonly kilobytes: number;
    readonly route: string;
    readonly source: readonly string[];
}

interface Mark {
    readonly name: string;
    readonly text: string;
}

const PUBLIC = new Set(['/', '/[...missing]', '/contact', '/login']);
const WORKSPACE_CODE: readonly Mark[] = [
    { name: 'the check library', text: 'invalid_type' },
    { name: 'the editor', text: 'cm-content' },
    { name: 'the reader of texts', text: 'MISSING_OTHER_CLAUSE' },
    { name: 'the workspace', text: '/api/book/snapshot' },
];
const SECTION_WITHOUT_PAGE = /.\/\[\.{3}missing\]$/u;

export function budgetOf(route: string): string {
    return SECTION_WITHOUT_PAGE.test(route) ? '/section/[...missing]' : route;
}

export function bundleProblems(
    routes: readonly RouteBundle[],
    budgets: Readonly<Record<string, number>>,
): string[] {
    const known = new Set(routes.map(({ route }) => budgetOf(route)));
    return [
        ...routes.flatMap((bundle) => [
            ...sizeProblems(bundle, budgets[budgetOf(bundle.route)]),
            ...leaksIn(bundle),
        ]),
        ...Object.keys(budgets)
            .filter((route) => !known.has(route))
            .map((route) => `${route} has a budget and no longer exists`),
    ];
}

function leaksIn({ route, source }: RouteBundle): string[] {
    if (!PUBLIC.has(route)) return [];
    return WORKSPACE_CODE.filter(({ text }) =>
        source.some((chunk) => chunk.includes(text)),
    ).map(({ name }) => `${route} is public and loads ${name}`);
}

function sizeProblems(
    { kilobytes, route }: RouteBundle,
    budget: number | undefined,
): string[] {
    if (budget === undefined) {
        return [`${route} has no budget in weight-budgets.json`];
    }
    return kilobytes > budget
        ? [
              `${route} loads ${kilobytes.toFixed(1)} kB, over its ${String(budget)} kB`,
          ]
        : [];
}
