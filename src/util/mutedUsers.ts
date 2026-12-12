import Config from "~/config";
import { OwnerId } from "~/owner";

export function canManageMutedUsers(userId: string, roles?: string[] | null) {
    return userId === OwnerId || !!roles?.includes(Config.roles.mod);
}
