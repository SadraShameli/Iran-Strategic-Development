const LINE_MARKS = /^\s*(?:>\s?|[-*+]\s+|\d+[.)]\s+)*(?:#{1,6}\s+)?/u;

export function lineEnd(text: string, position: number): number {
    const end = text.indexOf('\n', position);
    return end === -1 ? text.length : end;
}

export function lineStart(text: string, position: number): number {
    return position <= 0 ? 0 : text.lastIndexOf('\n', position - 1) + 1;
}

export function marksLength(line: string): number {
    return LINE_MARKS.exec(line)?.[0].length ?? 0;
}
