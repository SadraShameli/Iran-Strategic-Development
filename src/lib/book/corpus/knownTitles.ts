import { z } from 'zod';

import { DocumentKind } from '~/lib/book/corpus/enums';

const knownTitlesSchema = z.array(
    z.strictObject({
        kind: z.enum(DocumentKind),
        slug: z
            .string()
            .regex(
                /^[a-z\d]+(?:-[a-z\d]+)*$/u,
                'a slug of lowercase letters, digits and hyphens',
            ),
        title: z.string().trim().min(1),
    }),
);

export type KnownTitle = z.infer<typeof knownTitlesSchema>[number];

export function parseKnownTitles(text: string): KnownTitle[] {
    let content: unknown;
    try {
        content = JSON.parse(text);
    } catch (error) {
        throw new Error('It is not JSON', { cause: error });
    }
    const parsed = knownTitlesSchema.safeParse(content);
    if (!parsed.success) throw new Error(z.prettifyError(parsed.error));
    return parsed.data;
}
