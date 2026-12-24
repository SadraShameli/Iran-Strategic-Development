export class PdfLoadError extends Error {
    readonly status: number;

    constructor(status: number) {
        super(`The PDF could not be loaded (HTTP ${String(status)}).`);
        this.name = 'PdfLoadError';
        this.status = status;
    }
}
