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

import { Foot, type FrameDetails, theme, Top } from './theme';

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
const PAINT = Object.entries(theme.colors)
    .flatMap(([name, { day, night }]) =>
        PAINTED.map(
            ([start, property]) =>
                `.${start}-${name}{${property}:${day};@media (prefers-color-scheme:dark){${property}:${night} !important}}`,
        ),
    )
    .join('\n');
const CONFIG = { ...theme.tailwind, presets: [pixelBasedPreset] };

export function MailLayout({
    children,
    preview,
    ...frame
}: MailFrame & { readonly children: ReactNode; readonly preview: string }) {
    const { direction, language, title } = frame;
    const { looks } = theme;
    return (
        <Html dir={direction} lang={language}>
            <Tailwind config={CONFIG} utility={PAINT}>
                <Head>
                    <title>{title}</title>
                    <meta
                        content="width=device-width, initial-scale=1"
                        name="viewport"
                    />
                    <meta content="light dark" name="color-scheme" />
                    <meta content="light dark" name="supported-color-schemes" />
                    <style>{DAY_AND_NIGHT}</style>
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
