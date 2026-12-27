import { Geist } from 'next/font/google';
import localFont from 'next/font/local';

export const geist = Geist({
    adjustFontFallback: false,
    preload: false,
    subsets: ['latin'],
    variable: '--font-geist-sans',
});

export const vazirmatn = localFont({
    declarations: [
        { prop: 'ascent-override', value: '111%' },
        { prop: 'descent-override', value: '45.2%' },
        { prop: 'line-gap-override', value: '0%' },
    ],
    display: 'swap',
    preload: false,
    src: [
        {
            path: '../../fonts/Vazirmatn-Regular.woff2',
            style: 'normal',
            weight: '400',
        },
        {
            path: '../../fonts/Vazirmatn-Medium.woff2',
            style: 'normal',
            weight: '500',
        },
        {
            path: '../../fonts/Vazirmatn-SemiBold.woff2',
            style: 'normal',
            weight: '600',
        },
        {
            path: '../../fonts/Vazirmatn-Bold.woff2',
            style: 'normal',
            weight: '700',
        },
    ],
    variable: '--font-vazirmatn',
});
