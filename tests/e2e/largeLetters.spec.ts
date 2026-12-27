import { test } from './support';
import { tryWidths } from './widths';

test.use({
    launchOptions: {
        args: [
            '--blink-settings=primaryHoverType=2,availableHoverTypes=2,primaryPointerType=4,availablePointerTypes=4,defaultFontSize=32',
        ],
    },
});

tryWidths(32);
