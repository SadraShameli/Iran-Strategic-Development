import { connection } from 'next/server';
import 'server-only';

import type { FrontPlan } from '~/lib/front/frontPlan';

import { readFrontPlan } from '~/server/front/readFrontPlan';

export async function hasRequestedPlan(): Promise<boolean> {
    return (await requestedPlan()) !== null;
}

export async function requestedPlan(): Promise<FrontPlan | null> {
    await connection();
    return readFrontPlan();
}
