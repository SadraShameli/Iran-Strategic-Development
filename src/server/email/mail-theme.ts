import type { ComponentProps } from 'react';
import type { Tailwind } from 'react-email';

import type { FrameDetails } from './theme.tsx';

type TailwindProperties = ComponentProps<typeof Tailwind>;

export interface MailTheme {
    readonly colors: Readonly<
        Record<string, { readonly day: string; readonly night: string }>
    >;
    readonly looks: Readonly<
        Record<
            | 'body'
            | 'button'
            | 'card'
            | 'code'
            | 'codeBox'
            | 'codeNote'
            | 'codePrompt'
            | 'column'
            | 'page',
            string
        >
    >;
    readonly style?: (details: FrameDetails) => string;
    readonly tailwind: NonNullable<TailwindProperties['config']>;
}
