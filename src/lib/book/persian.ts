const PERSIAN_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
const ARABIC_INDIC_DIGITS = '٠١٢٣٤٥٦٧٨٩';

export function foldArabicLetters(text: string): string {
    return text.replaceAll('ي', 'ی').replaceAll('ك', 'ک');
}

export function toAsciiDigits(text: string): string {
    return text.replaceAll(/[۰-۹٠-٩]/gu, (digit) => {
        const persian = PERSIAN_DIGITS.indexOf(digit);
        return String(
            persian === -1 ? ARABIC_INDIC_DIGITS.indexOf(digit) : persian,
        );
    });
}

export function toPersianDigits(value: number | string): string {
    return String(value).replaceAll(
        /\d/gu,
        (digit) => PERSIAN_DIGITS[Number(digit)] ?? digit,
    );
}
