export async function readLimitedText(
    request: Request,
    limitBytes: number,
): Promise<null | string> {
    if (Number(request.headers.get('content-length')) > limitBytes) return null;
    if (request.body === null) return '';
    const chunks: Uint8Array[] = [];
    let size = 0;
    for await (const chunk of request.body) {
        size += chunk.byteLength;
        if (size > limitBytes) return null;
        chunks.push(chunk);
    }
    return Buffer.concat(chunks).toString('utf8');
}
