import { Column, Img, Link, Row, Section, Text } from 'react-email';

import { persianCommonMessages } from '~/lib/i18n/messages/fa/common';

import type { MailTheme } from './mail-theme';

export interface FrameDetails {
    readonly site: string;
}

interface FrameProperties {
    readonly details: FrameDetails;
}

const LOGO_PATH = '/apple-touch-icon.png';
const LOGO_SIZE = 40;
const LOGO_COLUMN_WIDTH = 54;

export const theme = {
    colors: {
        action: { day: '#18181b', night: '#fafafa' },
        card: { day: '#fff', night: '#09090b' },
        ink: { day: '#09090b', night: '#fafafa' },
        line: { day: '#e4e4e7', night: '#27272a' },
        link: { day: '#5965f2', night: '#7c86ff' },
        'on-action': { day: '#fafafa', night: '#18181b' },
        page: { day: '#f4f4f5', night: '#000' },
        quiet: { day: '#63636c', night: '#a1a1aa' },
    },
    looks: {
        body: 'm-0 bg-page',
        button: 'rounded-full bg-action px-7 py-3 text-center text-base font-medium text-on-action',
        card: 'rounded-b-xl border border-t-0 border-solid border-line bg-card px-8 pt-7 pb-9',
        code: 'm-0 my-2 font-mono text-3xl font-semibold tracking-[0.2em] text-ink',
        codeBox:
            'my-6 rounded-xl border border-solid border-line bg-page px-6 py-5 text-center',
        codeNote: 'm-0 text-xs text-quiet',
        codePrompt: 'm-0 text-sm text-ink',
        column: 'mx-auto max-w-[560px] px-4 py-10',
        page: 'bg-page font-sans text-ink',
    },
    tailwind: {
        theme: {
            extend: {
                fontFamily: {
                    mono: ['Menlo', 'Consolas', 'monospace'],
                    sans: ['Vazirmatn', 'Tahoma', 'Arial', 'sans-serif'],
                },
            },
        },
    },
} satisfies MailTheme;

export function Foot({ details: { site } }: FrameProperties) {
    const { host, href } = new URL('/', site);
    return (
        <Text className="text-quiet m-0 mt-6 text-center text-xs">
            <Link className="text-quiet underline" href={href}>
                {host}
            </Link>
        </Text>
    );
}

export function Top({ details: { site } }: FrameProperties) {
    const { name, reform } = persianCommonMessages.site;
    return (
        <Section className="border-line rounded-t-xl border border-solid bg-card px-8 py-5">
            <Row>
                <Column width={LOGO_COLUMN_WIDTH}>
                    <Link
                        data-skip-in-text="true"
                        href={new URL('/', site).href}
                    >
                        <Img
                            alt=""
                            className="rounded-lg"
                            height={LOGO_SIZE}
                            src={new URL(LOGO_PATH, site).href}
                            width={LOGO_SIZE}
                        />
                    </Link>
                </Column>
                <Column>
                    <Text className="text-ink m-0 text-base/6 font-semibold">
                        {name}
                    </Text>
                    <Text className="text-quiet m-0 text-xs/5">{reform}</Text>
                </Column>
            </Row>
        </Section>
    );
}
