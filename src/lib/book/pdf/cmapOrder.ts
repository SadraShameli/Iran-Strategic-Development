const BFCHAR_BLOCK = /beginbfchar([\s\S]*?)endbfchar/gu;
const BFCHAR_ENTRY = /<([0-9A-Fa-f]+)>(\s*)<([0-9A-Fa-f]{8,})>/gu;
const UNIT_HEX_LENGTH = 4;
const ZERO_WIDTH_NON_JOINER = '200C';
const ARABIC_UNIT =
    /^(?:0[67][0-9A-F]{2}|FB[5-9A-F][0-9A-F]|F[CDE][0-9A-F]{2})$/iu;

export function reverseGlyphText(cmap: string): null | string {
    const result = cmap.replaceAll(BFCHAR_BLOCK, (block: string) =>
        block.replaceAll(
            BFCHAR_ENTRY,
            (entry: string, source: string, gap: string, target: string) => {
                const units = target.match(/.{4}/gu) ?? [];
                if (
                    target.length % UNIT_HEX_LENGTH !== 0 ||
                    units.every((unit) => !ARABIC_UNIT.test(unit))
                ) {
                    return entry;
                }
                const letters = units.filter(
                    (unit) => unit.toUpperCase() !== ZERO_WIDTH_NON_JOINER,
                );
                return `<${source}>${gap}<${letters.toReversed().join('')}>`;
            },
        ),
    );
    return result === cmap ? null : result;
}
