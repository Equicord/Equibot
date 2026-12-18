import { MOD_ROLES } from "~/constants";
import { OwnerId } from "~/owner";

export function canManageMutedUsers(userId: string, roles?: string[] | null) {
    return userId === OwnerId || !!roles?.some(r => MOD_ROLES.includes(r));
}
