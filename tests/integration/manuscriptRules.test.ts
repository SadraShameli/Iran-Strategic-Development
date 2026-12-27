import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { afterAll, describe, expect, it } from 'vitest';
import { writeDocx } from '~tests/stubs/writeDocx';

import { DocumentKind } from '~/lib/book/corpus/enums';
import { cleanDocument } from '~/lib/book/rules/rulesByKind';
import { PandocMarkdown } from '~/server/book/PandocMarkdown';

const DRAFT = `# **فصل ششم**

# **گلدان‌های بالکن**

## **راهنمای کوتاه**

هر گلدان يك دفترچه دارد.

## ۱. وزن گلدان

> گلدان سبک، بالکن آسوده.

|          |          |
|----------|----------|
| **گیاه** | **وزن**  |
| ریحان    | ۴ کیلو   |

------------------

این نسخه کوتاه‌تر است و لحن گرم‌تری دارد.

حالا فصل بعد را هم بنویس.

# **فصل هفتم**

# **همسایه‌ها**

باغ مشترک با یک سلام آغاز می‌شود.
`;

const CLEANED = `# فصل ششم: گلدان‌های بالکن

**راهنمای کوتاه**

هر گلدان یک دفترچه دارد.

### ۱. وزن گلدان

> گلدان سبک، بالکن آسوده.

| گیاه | وزن |
|----------|---------|
| ریحان    | ۴ کیلو  |

# فصل هفتم: همسایه‌ها

باغ مشترک با یک سلام آغاز می‌شود.
`;

const workspace = await mkdtemp(path.join(tmpdir(), 'manuscript-rules-'));
const pandoc = new PandocMarkdown();
const hasPandoc = (await pandoc.find()) !== null;

afterAll(async () => {
    await rm(workspace, { force: true, recursive: true });
});

describe.skipIf(!hasPandoc)(
    'manuscript rules on a Word document (needs Pandoc)',
    () => {
        it('join chapter headings, fold Arabic letters and drop the pasted conversation', async () => {
            const docx = path.join(workspace, 'draft.docx');
            await writeDocx(docx, DRAFT);

            const { body, removed } = cleanDocument(
                await pandoc.toMarkdown(docx),
                DocumentKind.Manuscript,
            );

            expect(body).toBe(CLEANED);
            expect(removed).toBe(3);
        });
    },
);
