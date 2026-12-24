import { createInterface } from 'node:readline/promises';
import { type Readable, Writable } from 'node:stream';

export interface Terminal {
    readonly stdin: Readable & { readonly isTTY?: boolean };
    readonly stdout: Pick<NodeJS.WritableStream, 'write'>;
}

export async function readNewPassword(
    label: string,
    { stdin, stdout }: Terminal = process,
): Promise<string> {
    const isInteractive = stdin.isTTY === true;
    const reader = createInterface({
        input: stdin,
        output: silentOutput(),
        terminal: isInteractive,
    });
    const lines = reader[Symbol.asyncIterator]();
    const ask = async (question: string): Promise<string> => {
        if (isInteractive) stdout.write(question);
        const line = await lines.next();
        if (isInteractive) stdout.write('\n');
        if (line.done === true) throw new Error('No password was given.');
        return line.value;
    };
    try {
        const password = await ask(`${label}: `);
        if (isInteractive && (await ask('Type it again: ')) !== password) {
            throw new Error('The two passwords are not the same.');
        }
        return password;
    } finally {
        reader.close();
    }
}

function silentOutput(): Writable {
    return new Writable({
        write(_chunk, _encoding, done) {
            done();
        },
    });
}
