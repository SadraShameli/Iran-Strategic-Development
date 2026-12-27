import type { ReactNode } from 'react';
import {
    Body,
    Container,
    Head,
    Html,
    pixelBasedPreset,
    Preview,
    Section,
    Tailwind,
} from 'react-email';

import type { MailTheme } from './mail-theme.ts';
import { Foot, type FrameDetails, theme, Top } from './theme.tsx';

export interface MailFrame {
    readonly details: FrameDetails;
    readonly direction: 'ltr' | 'rtl';
    readonly language: string;
    readonly title: string;
}

const DAY_AND_NIGHT =
    ':root{color-scheme:light dark;supported-color-schemes:light dark}';
const PAINTED = [
    ['bg', 'background-color'],
    ['border', 'border-color'],
    ['text', 'color'],
] as const;
const { colors, looks, style, tailwind }: MailTheme = theme;
const PAINT = Object.entries(colors)
    .flatMap(([name, { day, night }]) =>
        PAINTED.map(
            ([start, property]) =>
                `.${start}-${name}{${property}:${day};@media (prefers-color-scheme:dark){${property}:${night} !important}}`,
        ),
    )
    .join('\n');
const CONFIG = { ...tailwind, presets: [pixelBasedPreset] };

export function MailLayout({
    children,
    preview,
    ...frame
}: MailFrame & { readonly children: ReactNode; readonly preview: string }) {
    const { details, direction, language, title } = frame;
    const css = `${DAY_AND_NIGHT}${style?.(details) ?? ''}`;
    return (
        <Html dir={direction} lang={language}>
            <Tailwind config={CONFIG} utility={PAINT}>
                <Head>
                    <title>{title}</title>
                    <meta
                        content="width=device-width, initial-scale=1"
                        name="viewport"
                    />
                    <meta
                        content="telephone=no, date=no, address=no, email=no"
                        name="format-detection"
                    />
                    <meta content="light dark" name="color-scheme" />
                    <meta content="light dark" name="supported-color-schemes" />
                    <style dangerouslySetInnerHTML={{ __html: css }} />
                </Head>
                <Body className={looks.body} dir={direction} lang={language}>
                    <Preview useTitleTag={false}>{preview}</Preview>
                    <Section className={looks.page} dir={direction}>
                        <Container className={looks.column} dir={direction}>
                            <Top {...frame} />
                            <Section className={looks.card} dir={direction}>
                                {children}
                            </Section>
                            <Foot {...frame} />
                        </Container>
                    </Section>
                </Body>
            </Tailwind>
        </Html>
    );
}
