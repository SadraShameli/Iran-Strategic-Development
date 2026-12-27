import { Geist } from 'next/font/google';

export const geist = Geist({
    adjustFontFallback: false,
    preload: false,
    subsets: ['latin'],
    variable: '--font-geist-sans',
});
