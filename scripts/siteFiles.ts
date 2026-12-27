const COMPILED_FOLDERS = ['node_modules', 'server/chunks'];
const BUILD_RECORDS = ['.map', '.nft.json'];

export function isReadByServer(file: string, output: string): boolean {
    return (
        !COMPILED_FOLDERS.some((folder) =>
            file.startsWith(`${output}/${folder}/`),
        ) && !BUILD_RECORDS.some((ending) => file.endsWith(ending))
    );
}
