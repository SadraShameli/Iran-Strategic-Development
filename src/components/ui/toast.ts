import { type ExternalToast, toast as show } from 'sonner';

const LASTING = { duration: Infinity } as const satisfies ExternalToast;

type Message = Parameters<typeof show.error>[0];

export const toast = {
    dismiss: show.dismiss,
    error: (message: Message, options?: ExternalToast) =>
        show.error(message, { ...LASTING, ...options }),
    info: show.info,
    success: show.success,
};
