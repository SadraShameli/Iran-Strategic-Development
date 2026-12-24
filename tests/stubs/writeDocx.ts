import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const run = promisify(execFile);

export async function writeDocx(file: string, markdown: string): Promise<void> {
    const converting = run('pandoc', [
        '--from=markdown',
        '--to=docx',
        `--output=${file}`,
    ]);
    converting.child.stdin?.end(markdown);
    await converting;
}
