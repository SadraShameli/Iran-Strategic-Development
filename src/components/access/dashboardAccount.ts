export interface DashboardAccount {
    readonly member: MemberIdentity | null;
}

interface MemberIdentity {
    readonly email: string;
    readonly name: string;
}
