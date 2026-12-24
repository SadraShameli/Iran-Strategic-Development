import 'server-only';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { isExistingPath } from '~/server/book/files';

const resolvedRoot: { promise?: Promise<string> } = {};

export async function findProjectRoot(start: string): Promise<string> {
    const directories = ancestorsOf(start);
    const marked = await Promise.all(directories.map(isProjectFolder));
    const root = directories.find((_, index) => marked[index]);
    if (root === undefined) {
        throw new Error(`No package.json or .git found above ${start}`);
    }
    return root;
}

export function projectRoot(): Promise<string> {
    resolvedRoot.promise ??= findProjectRoot(
        path.dirname(fileURLToPath(import.meta.url)),
    );
    return resolvedRoot.promise;
}

function ancestorsOf(start: string): string[] {
    const directories = [start];
    let parent = path.dirname(start);
    while (parent !== directories.at(-1)) {
        directories.push(parent);
        parent = path.dirname(parent);
    }
    return directories;
}

async function isProjectFolder(directory: string): Promise<boolean> {
    const markers = await Promise.all([
        isExistingPath(path.join(directory, 'package.json')),
        isExistingPath(path.join(directory, '.git')),
    ]);
    return markers.includes(true);
}
