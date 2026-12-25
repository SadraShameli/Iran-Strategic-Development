import { BreakableAddress } from '~/components/contact/BreakableAddress';
import { CONTACT_EMAIL } from '~/lib/site/contact';

export function EmailLink({ className }: Readonly<{ className?: string }>) {
    return (
        <a className={className} dir="ltr" href={`mailto:${CONTACT_EMAIL}`}>
            <span>
                <BreakableAddress address={CONTACT_EMAIL} />
            </span>
        </a>
    );
}
