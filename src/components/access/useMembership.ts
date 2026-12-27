import { useSyncExternalStore } from 'react';

import {
    Membership,
    MembershipCheck,
} from '~/components/access/MembershipCheck';
import { subscribeNever } from '~/hooks/subscribeNever';

const check = new MembershipCheck();

export const askMembershipAgain = check.ask;

export function askedMemberId(): null | string {
    return check.memberId;
}

export function useMembership(isAsked: boolean): Membership {
    return useSyncExternalStore(
        isAsked ? check.subscribe : subscribeNever,
        () => (isAsked ? check.current : Membership.Unknown),
        () => Membership.Unknown,
    );
}
