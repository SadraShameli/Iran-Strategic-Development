export function isReadByServer(file: string, output: string): boolean {
    return !(
        file.startsWith(`${output}/node_modules/`) ||
        (file.startsWith(`${output}/server/chunks/`) && file.endsWith('.js')) ||
        file.endsWith('.map') ||
        file.endsWith('.nft.json')
    );
}
