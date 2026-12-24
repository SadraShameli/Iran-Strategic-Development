import { chmod, mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

export async function writeExecutable(
    directory: string,
    name: string,
    body: string,
    mode = 0o755,
): Promise<string> {
    await mkdir(directory, { recursive: true });
    const executable = path.join(directory, name);
    await writeFile(executable, `#!/bin/sh\n${body}\n`);
    await chmod(executable, mode);
    return executable;
}
