import type { z } from 'zod';

import { describe, expectTypeOf, it } from 'vitest';

import type { HighlightResult as ShownHighlight } from '~/components/book/highlights';
import type { HistoryPage as ShownHistory } from '~/components/editor/BookApi';
import type { BookSnapshot, BuildInfo } from '~/lib/book/snapshot';
import type { bookSnapshotSchema } from '~/lib/book/snapshotSchema';
import type { HistoryPage } from '~/server/book/BookHistory';
import type { HighlightResult } from '~/server/book/HighlightService';

describe('what the server sends', () => {
    it('is what the browser takes it for', () => {
        type CheckedSnapshot = z.infer<typeof bookSnapshotSchema>;

        expectTypeOf<BookSnapshot>().toEqualTypeOf<CheckedSnapshot>();
        expectTypeOf<BuildInfo>().toEqualTypeOf<CheckedSnapshot['build']>();
        expectTypeOf<HighlightResult>().toExtend<ShownHighlight>();
        expectTypeOf<HistoryPage>().toExtend<ShownHistory>();
    });
});
