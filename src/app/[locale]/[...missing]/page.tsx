import { notFound } from 'next/navigation';

export { missingMetadata as generateMetadata } from '~/app/[locale]/missingMetadata';

export default function UnknownAddress(): never {
    notFound();
}
