import { Text } from 'react-email';

import { MailButton } from '~/server/email/mail-button';
import { MailCode } from '~/server/email/mail-code';
import { MailLayout } from '~/server/email/mail-layout';

export default function Preview() {
    return (
        <MailLayout
            details={{ site: 'http://localhost:3100' }}
            direction="rtl"
            language="fa"
            preview="دکمه و کد"
            title="دکمه و کد"
        >
            <Text className="text-ink text-base">متن یک ایمیل نمونه</Text>
            <MailButton href="http://localhost:3100/">باز کردن</MailButton>
            <MailCode
                code="123456"
                note="این کد ده دقیقه کار می‌کند."
                prompt="یا این کد را وارد کنید:"
            />
        </MailLayout>
    );
}
