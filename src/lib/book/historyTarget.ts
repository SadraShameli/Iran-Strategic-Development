import { z } from 'zod';

const targetSchema = z.object({
    page: z.number().int().positive(),
    top: z.number().nonnegative().optional(),
});

const stateSchema = z.object({ bookTarget: targetSchema });

export type HistoryTarget = z.infer<typeof targetSchema>;

export function historyState(
    target: HistoryTarget | null,
): null | { readonly bookTarget: HistoryTarget } {
    return target ? { bookTarget: target } : null;
}

export function historyTarget(state: unknown): HistoryTarget | null {
    const parsed = stateSchema.safeParse(state);
    return parsed.success ? parsed.data.bookTarget : null;
}
