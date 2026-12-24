import 'server-only';
import { constants } from 'node:fs';
import { access, readdir, stat } from 'node:fs/promises';
import path from 'node:path';

export function assertAbsolutePath(target: string, command: string): void {
    if (!path.isAbsolute(target)) {
        throw new Error(`${command} needs an absolute path, got ${target}`);
    }
}

export async function isDirectory(target: string): Promise<boolean> {
    try {
        const info = await stat(target);
        return info.isDirectory();
    } catch {
        return false;
    }
}

export async function isExecutableFile(target: string): Promise<boolean> {
    if (!(await isFile(target))) return false;
    try {
        await access(target, constants.X_OK);
        return true;
    } catch {
        return false;
    }
}

export async function isExistingPath(target: string): Promise<boolean> {
    try {
        await access(target);
        return true;
    } catch {
        return false;
    }
}

export async function isFile(target: string): Promise<boolean> {
    try {
        const info = await stat(target);
        return info.isFile();
    } catch {
        return false;
    }
}

export async function modifiedAt(target: string): Promise<null | number> {
    try {
        const info = await stat(target);
        return info.mtimeMs;
    } catch {
        return null;
    }
}

export async function pathsIn(folder: string): Promise<string[]> {
    try {
        const names = await readdir(folder);
        return names.map((name) => path.join(folder, name));
    } catch {
        return [];
    }
}
