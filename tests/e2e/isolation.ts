import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const E2E_DIST_DIR = '.next-e2e';
export const E2E_HOST = '127.0.0.1';
export const E2E_PORT = Number(process.env.E2E_PORT ?? 3177);
export const E2E_ADDRESS = `http://${E2E_HOST}:${String(E2E_PORT)}`;
export const HOSTED_PORT = E2E_PORT + 1;
export const HOSTED_ADDRESS = `http://${E2E_HOST}:${String(HOSTED_PORT)}`;
export const repositoryRoot = fileURLToPath(new URL('../..', import.meta.url));

const NEXT_ENV = path.join(repositoryRoot, 'next-env.d.ts');

export async function readNextEnv(): Promise<null | string> {
    try {
        const text = await readFile(NEXT_ENV, 'utf8');
        return text.replaceAll(`./${E2E_DIST_DIR}/`, './.next/');
    } catch {
        return null;
    }
}

export async function restoreNextEnv(original: null | string): Promise<void> {
    if (original === null || (await currentNextEnv()) === original) return;
    await writeFile(NEXT_ENV, original);
}

async function currentNextEnv(): Promise<null | string> {
    try {
        return await readFile(NEXT_ENV, 'utf8');
    } catch {
        return null;
    }
}
