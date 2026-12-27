import { Section, Text } from 'react-email';

import { theme } from './theme.tsx';

export function MailCode({
    code,
    note,
    prompt,
}: {
    readonly code: string;
    readonly note: string;
    readonly prompt: string;
}) {
    const { looks } = theme;
    return (
        <Section className={looks.codeBox}>
            <Text className={looks.codePrompt}>{prompt}</Text>
            <Text className={looks.code} dir="ltr">
                {code}
            </Text>
            <Text className={looks.codeNote}>{note}</Text>
        </Section>
    );
}
