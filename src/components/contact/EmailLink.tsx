import { CONTACT_EMAIL } from '~/lib/site/contact';

export function EmailLink({ className }: Readonly<{ className?: string }>) {
    return (
        <a className={className} dir="ltr" href={`mailto:${CONTACT_EMAIL}`}>
            {CONTACT_EMAIL}
        </a>
    );
}
