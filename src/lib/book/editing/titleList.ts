import { parse } from 'yaml';
import { z } from 'zod';

import type { Translations } from '~/lib/book/translations';
import { Locale } from '~/lib/i18n/Locale';

const nameSchema = z.string().trim().min(1);

const titleListSchema = z.record(
    nameSchema,
    z.strictObject({
        [Locale.Dutch]: nameSchema.optional(),
        [Locale.English]: nameSchema.optional(),
    }),
);

export function parseTitleList(text: string): Map<string, Translations> {
    return new Map(Object.entries(titleListSchema.parse(parse(text))));
}
