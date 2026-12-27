import type * as PdfJs from 'pdfjs-dist';
import type * as PdfJsViewer from 'pdfjs-dist/web/pdf_viewer.mjs';

import { firstAnswer } from '~/components/book/viewer/firstAnswer';
import { LazyPart, PartState } from '~/lib/request/LazyPart';
import { FailureKind, RequestError } from '~/lib/request/requestFailure';

export interface PdfJsRuntime extends PdfJsModules {
    readonly worker: PdfJs.PDFWorker;
}

interface PdfJsModules {
    readonly lib: typeof PdfJs;
    readonly viewer: typeof PdfJsViewer;
}

export const pdfJsRuntime = new LazyPart(importRuntime);

export async function loadPdfJs(): Promise<PdfJsRuntime> {
    await pdfJsRuntime.load();
    const runtime = pdfJsRuntime.getCurrent();
    if (runtime.state === PartState.Ready) return runtime.part;
    throw new RequestError(
        'A part of the PDF viewer did not arrive.',
        FailureKind.Offline,
    );
}

async function importModules(isModern: boolean): Promise<PdfJsModules> {
    if (isModern) {
        const lib = await import('pdfjs-dist');
        return { lib, viewer: await import('pdfjs-dist/web/pdf_viewer.mjs') };
    }
    const lib = await import('pdfjs-dist/legacy/build/pdf.mjs');
    return {
        lib,
        viewer: await import('pdfjs-dist/legacy/web/pdf_viewer.mjs'),
    };
}

async function importRuntime(): Promise<PdfJsRuntime> {
    const isModern = isModernBuildSupported();
    const port = startWorker(isModern);
    try {
        const [modules] = await Promise.all([
            importModules(isModern),
            firstAnswer(port),
            import('pdfjs-dist/web/pdf_viewer.css'),
        ]);
        return { ...modules, worker: modules.lib.PDFWorker.create({ port }) };
    } catch (error) {
        port.terminate();
        throw error;
    }
}

function isModernBuildSupported(): boolean {
    return (
        'getOrInsertComputed' in Map.prototype &&
        typeof Iterator === 'function' &&
        'find' in Iterator.prototype
    );
}

function startWorker(isModern: boolean): Worker {
    return isModern
        ? new Worker(
              new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url),
              { type: 'module' },
          )
        : new Worker(
              new URL(
                  'pdfjs-dist/legacy/build/pdf.worker.min.mjs',
                  import.meta.url,
              ),
              { type: 'module' },
          );
}
