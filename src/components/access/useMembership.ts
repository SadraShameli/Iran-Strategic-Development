import { useRef, useState } from 'react';

import { authClient } from '~/lib/access/authClient';

export function useMembership(): {
    readonly check: () => void;
    readonly isMember: boolean;
} {
    const checked = useRef(false);
    const [isMember, setIsMember] = useState(false);
    return {
        check: () => {
            if (checked.current) return;
            checked.current = true;
            void hasSession().then(setIsMember);
        },
        isMember,
    };
}

async function hasSession(): Promise<boolean> {
    try {
        const { data } = await authClient.getSession();
        return data !== null;
    } catch {
        return false;
    }
}
