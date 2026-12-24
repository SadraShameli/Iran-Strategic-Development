import type { ReactNode } from 'react';

import {
    Body,
    Column,
    Container,
    Head,
    Html,
    Img,
    Link,
    Preview,
    Row,
    Section,
    Tailwind,
    Text,
} from 'react-email';

import { Locale } from '~/lib/i18n/Locale';
import { persianCommonMessages } from '~/lib/i18n/messages/fa/common';
import { EMAIL_COLORS } from '~/server/email/emailColors';

const TAILWIND_CONFIG = {
    theme: {
        extend: {
            colors: EMAIL_COLORS,
            fontFamily: {
                sans: ['Vazirmatn', 'Tahoma', 'Arial', 'sans-serif'],
            },
        },
    },
};

const LOGO_PATH = '/apple-touch-icon.png';
const LOGO_SIZE = 40;
const LOGO_COLUMN_WIDTH = 54;

interface BaseEmailProperties {
    readonly children: ReactNode;
    readonly preview: string;
    readonly site: string;
}

export function BaseEmail({ children, preview, site }: BaseEmailProperties) {
    const { nameLead, nameRest } = persianCommonMessages.site;
    const home = new URL('/', site);
    return (
        <Html dir="rtl" lang={Locale.Persian}>
            <Head />
            <Preview>{preview}</Preview>
            <Tailwind config={TAILWIND_CONFIG}>
                <Body
                    className="m-0 bg-muted font-sans text-foreground"
                    dir="rtl"
                >
                    <Container
                        className="mx-auto max-w-140 px-4 py-10"
                        dir="rtl"
                    >
                        <Section className="rounded-t-xl border border-solid border-border bg-background px-8 py-5">
                            <Row>
                                <Column width={LOGO_COLUMN_WIDTH}>
                                    <Link href={home.href}>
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
                                    <Text className="m-0 text-base/6 font-semibold text-foreground">
                                        {nameLead}
                                    </Text>
                                    <Text className="m-0 text-xs/5 text-muted-foreground">
                                        {nameRest}
                                    </Text>
                                </Column>
                            </Row>
                        </Section>
                        <Section className="rounded-b-xl border border-t-0 border-solid border-border bg-background px-8 pt-7 pb-9">
                            {children}
                        </Section>
                        <Text className="m-0 mt-6 text-center text-xs text-muted-foreground">
                            <Link
                                className="text-muted-foreground underline"
                                href={home.href}
                            >
                                {home.host}
                            </Link>
                        </Text>
                    </Container>
                </Body>
            </Tailwind>
        </Html>
    );
}
