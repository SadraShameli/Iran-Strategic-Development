const EDGE_SPACE = '⎵';
const RUN_SPACE = '·';

export function countOf(count: number, noun: string): string {
    return `${formatCount(count)} ${count === 1 ? noun : `${noun}s`}`;
}

export function documentName(fileName: string): string {
    return withoutExtension(fileName).replaceAll(/\s+/gu, ' ').trim();
}

export function formatCount(count: number): string {
    return String(Math.round(count)).replaceAll(/\B(?=(\d{3})+(?!\d))/g, ',');
}

export function quote(text: string): string {
    return `«${text}»`;
}

export function visibleName(fileName: string): string {
    return withoutExtension(fileName)
        .replaceAll(/^\s+|\s+$/gu, (edge) => EDGE_SPACE.repeat(edge.length))
        .replaceAll(/\s{2,}/gu, (run) => RUN_SPACE.repeat(run.length));
}

function withoutExtension(fileName: string): string {
    return fileName.replace(/\.docx$/iu, '');
}
