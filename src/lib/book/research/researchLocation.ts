import { hasResearchIdShape } from '~/lib/book/research/researchPaths';
import { MatchMode } from '~/lib/book/search/PersianPattern';

export interface ResearchLocation {
    readonly doc: null | string;
    readonly heading: null | string;
    readonly line: null | number;
    readonly mode: MatchMode;
    readonly query: string;
}

interface Parameters {
    get(name: string): null | string;
}

const RESEARCH_PATH = '/research';
const MAX_RESEARCH_QUERY = 200;

const LINE_NUMBER = /^[1-9]\d{0,8}$/u;
const MODES: ReadonlySet<string> = new Set(Object.values(MatchMode));
const ENCODED_SLASH = /%2F/giu;

export function isMatchMode(value: string): value is MatchMode {
    return MODES.has(value);
}

export function parseResearchLocation(params: Parameters): ResearchLocation {
    const doc = params.get('doc');
    const line = params.get('line');
    const heading = params.get('heading')?.trim() ?? '';
    const mode = params.get('mode') ?? '';
    return {
        doc: doc !== null && hasResearchIdShape(doc) ? doc : null,
        heading: heading === '' ? null : heading,
        line: line !== null && LINE_NUMBER.test(line) ? Number(line) : null,
        mode: isMatchMode(mode) ? mode : MatchMode.Substring,
        query: Array.from((params.get('q') ?? '').trim())
            .slice(0, MAX_RESEARCH_QUERY)
            .join(''),
    };
}

export function researchHref(location: Partial<ResearchLocation>): string {
    const parts: string[] = [];
    if (location.doc) parts.push(`doc=${encoded(location.doc)}`);
    if (location.line) parts.push(`line=${String(location.line)}`);
    if (location.heading) parts.push(`heading=${encoded(location.heading)}`);
    if (location.query) {
        parts.push(`q=${encoded(location.query)}`);
        if (location.mode && location.mode !== MatchMode.Substring) {
            parts.push(`mode=${location.mode}`);
        }
    }
    return parts.length === 0
        ? RESEARCH_PATH
        : `${RESEARCH_PATH}?${parts.join('&')}`;
}

function encoded(value: string): string {
    return encodeURIComponent(value).replaceAll(ENCODED_SLASH, '/');
}
