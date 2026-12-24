import type { KnownTitle } from '~/lib/book/corpus/knownTitles';

import { DocumentKind } from '~/lib/book/corpus/enums';
import { cyrb53 } from '~/lib/book/cyrb53';
import {
    parsePersianOrdinal,
    PERSIAN_ORDINAL_PATTERN,
} from '~/lib/book/labels';
import { foldArabicLetters, toAsciiDigits } from '~/lib/book/persian';

export interface Classification {
    readonly fileName: string;
    readonly id: string;
    readonly kind: DocumentKind;
    readonly title: string;
}

interface FileNameRule {
    readonly kind: DocumentKind;
    slug(title: string): null | string;
}

export const KIND_FOLDERS: Readonly<Record<DocumentKind, string>> = {
    [DocumentKind.Audit]: 'audits',
    [DocumentKind.Cluster]: 'clusters',
    [DocumentKind.ClusterAggregate]: 'clusters',
    [DocumentKind.Comparative]: 'comparative',
    [DocumentKind.Country]: 'countries',
    [DocumentKind.Manuscript]: 'manuscripts',
    [DocumentKind.Protocol]: 'protocols',
    [DocumentKind.Rc]: 'rc',
    [DocumentKind.Topic]: 'topics',
    [DocumentKind.Unclassified]: 'unclassified',
};

const COUNTRIES: ReadonlyMap<string, string> = new Map([
    ['آلمان', 'germany'],
    ['آمریکا', 'united-states'],
    ['استونی', 'estonia'],
    ['المان', 'germany'],
    ['انگلیس', 'england'],
    ['تایوان', 'taiwan'],
    ['چین اصلی', 'china'],
    ['روسیه', 'russia'],
    ['ژاپن', 'japan'],
    ['سنگاپور', 'singapore'],
    ['سوئیس', 'switzerland'],
    ['سوییس', 'switzerland'],
    ['فنلاند', 'finland'],
    ['کره جنوبی', 'south-korea'],
    ['هلند', 'netherlands'],
]);

const MISSPELLINGS: ReadonlyMap<string, string> = new Map([['زاپن', 'ژاپن']]);

const MANUSCRIPT_UNITS: ReadonlyMap<string, string> = new Map([
    ['بخش', 'part'],
    ['جلد', 'volume'],
    ['فصل', 'ch'],
]);

const ORDINAL_WORD = String.raw`(${PERSIAN_ORDINAL_PATTERN})(?!\p{L})`;
const COUNT = String.raw`(?:(${PERSIAN_ORDINAL_PATTERN})|([0-9۰-۹٠-٩]+))(?![\p{L}\p{N}])`;
const MANUSCRIPT_LEAD = new RegExp(`^(?:بخش|فصل|جلد) ${COUNT}`, 'u');
const MANUSCRIPT_UNIT = new RegExp(`(بخش|فصل|جلد) ${COUNT}`, 'gu');
const SECTION = new RegExp(`(?:^| )قسمت ${COUNT}`, 'u');
const WAVE = new RegExp(`موج ${ORDINAL_WORD}`, 'u');
const P_CODE = /P(\d\d)/u;

const RULES: readonly FileNameRule[] = [
    {
        kind: DocumentKind.Rc,
        slug: (title) => {
            const match = /^P(\d\d)-RC(\d\d)/u.exec(title);
            return match === null ? null : `p${match[1]}-rc${match[2]}`;
        },
    },
    {
        kind: DocumentKind.ClusterAggregate,
        slug: (title) => {
            const match = /^کل خوشه ?های P(\d\d)/u.exec(title);
            return match === null ? null : `p${match[1]}-all`;
        },
    },
    {
        kind: DocumentKind.Cluster,
        slug: (title) => {
            const match = /^خوشه ([0-9۰-۹٠-٩]+)$/u.exec(title);
            return match?.[1] === undefined
                ? null
                : `c${toAsciiDigits(match[1]).padStart(2, '0')}`;
        },
    },
    {
        kind: DocumentKind.Comparative,
        slug: (title) => {
            const match = P_CODE.exec(title);
            return match !== null && title.includes('نسخه تطبیقی')
                ? `p${match[1]}`
                : null;
        },
    },
    {
        kind: DocumentKind.Audit,
        slug: (title) => {
            if (/GLOBAL AUDIT/iu.test(title)) return 'global';
            const pass = /^Pass ([A-D])$/u.exec(title);
            if (pass?.[1] !== undefined) return `pass-${pass[1].toLowerCase()}`;
            const wave = WAVE.exec(title);
            if (wave?.[1] !== undefined)
                return `wave-${parsePersianOrdinal(wave[1])}`;
            const dossier = P_CODE.exec(title);
            return dossier !== null && /ممیزی|قفل/u.test(title)
                ? `p${dossier[1]}`
                : null;
        },
    },
    {
        kind: DocumentKind.Country,
        slug: (title) => COUNTRIES.get(title) ?? null,
    },
    {
        kind: DocumentKind.Topic,
        slug: (title) => {
            const match = /^سواد (رسانه|مالی)/u.exec(title);
            if (match === null) return null;
            const topic =
                match[1] === 'رسانه' ? 'media-literacy' : 'financial-literacy';
            const country = countryIn(title);
            return country === null ? topic : `${topic}-${country}`;
        },
    },
    {
        kind: DocumentKind.Manuscript,
        slug: (title) =>
            MANUSCRIPT_LEAD.test(title)
                ? [...title.matchAll(MANUSCRIPT_UNIT)]
                      .map(
                          ([, unit = '', ordinal, digits]) =>
                              `${MANUSCRIPT_UNITS.get(unit)}-${countOf(ordinal, digits)}`,
                      )
                      .join('-')
                : null,
    },
];

export function classifyFileName(
    fileName: string,
    knownTitles: readonly KnownTitle[] = [],
): Classification {
    const name = fileName.replace(/\.docx$/iu, '');
    const title = normalizeTitle(foldArabicLetters(name.normalize('NFC')));
    const { kind, slug } = matchRule(title, knownTitles);
    return {
        fileName,
        id: `${KIND_FOLDERS[kind]}/${slug}`,
        kind,
        title,
    };
}

function countOf(ordinal = '', digits = ''): number {
    return parsePersianOrdinal(ordinal) ?? Number(toAsciiDigits(digits));
}

function countryIn(title: string): null | string {
    const padded = ` ${title} `;
    for (const [name, slug] of COUNTRIES) {
        if (padded.includes(` ${name} `)) return slug;
    }
    return null;
}

function matchRule(
    title: string,
    knownTitles: readonly KnownTitle[],
): { kind: DocumentKind; slug: string } {
    for (const rule of RULES) {
        const slug = rule.slug(title);
        if (slug !== null) return { kind: rule.kind, slug };
    }
    const known = knownTitles.find((entry) => title.startsWith(entry.title));
    if (known !== undefined) {
        return { kind: known.kind, slug: withSection(known.slug, title) };
    }
    return {
        kind: DocumentKind.Unclassified,
        slug: `doc-${cyrb53(title).toString(16)}`,
    };
}

function normalizeTitle(composed: string): string {
    const title = composed
        .replace(/_+$/u, '')
        .trim()
        .replace(/\s+-$/u, '')
        .replaceAll(/\s+/gu, ' ')
        .replaceAll(/([PR]\d\d)- RC/gu, '$1-RC')
        .replace(/^اجرای (?=[PR]\d\d-RC)/u, '')
        .replace(/^R(\d\d-RC)/u, 'P$1');
    return words(title)
        .map((word) => MISSPELLINGS.get(word) ?? word)
        .join(' ');
}

function withSection(slug: string, title: string): string {
    const section = SECTION.exec(title);
    return section === null
        ? slug
        : `${slug}-${countOf(section[1], section[2])}`;
}

function words(text: string): string[] {
    return text.split(/\s+/u).filter((word) => word !== '');
}
