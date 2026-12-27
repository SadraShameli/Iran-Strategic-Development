import { ContactEmail } from '~/server/contact/ContactEmail';

export default function Preview() {
    return (
        <ContactEmail
            message={{
                email: 'reader@example.org',
                message:
                    'سلام،\n\nفصل نخست را خواندم. آیا برای بخش دوم هم جدولی آماده می‌شود؟\nسپاس',
                name: 'خواننده نمونه',
            }}
            site="http://localhost:3100"
        />
    );
}
