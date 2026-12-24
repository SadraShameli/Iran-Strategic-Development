import 'server-only';
import { createHash, randomUUID } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { finished } from 'node:stream/promises';

const HASH = 'sha256';
const TEMPORARY_EXTENSION = '.tmp';

export async function readTextIfPresent(file: string): Promise<null | string> {
    try {
        return await readFile(file, 'utf8');
    } catch {
        return null;
    }
}

export async function sha256File(file: string): Promise<string> {
    const hash = createHash(HASH);
    const stream = createReadStream(file);
    stream.on('data', (chunk) => hash.update(chunk));
    await finished(stream);
    return hash.digest('hex');
}

export function sha256Of(text: string): string {
    return createHash(HASH).update(text).digest('hex');
}

export async function writeFileAtomic(
    file: string,
    text: string,
): Promise<void> {
    await mkdir(path.dirname(file), { recursive: true });
    const temporary = path.join(
        path.dirname(file),
        `.${path.basename(file)}.${randomUUID()}${TEMPORARY_EXTENSION}`,
    );
    try {
        await writeFile(temporary, text);
        await rename(temporary, file);
    } catch (error) {
        await rm(temporary, { force: true });
        throw error;
    }
}
