import { defineCommand } from "~/Commands";
import { setBotStatus } from "~/util/botStatus";

defineCommand({
    name: "status",
    description: "Set Equibot's status",
    usage: "<status>",
    rawContent: true,
    ownerOnly: true,
    async execute({ prefix, reply }, status) {
        if (!status) return reply(`Usage: ${prefix}status <status>`);
        if (status.length > 128) return reply("Status must be 128 characters or fewer.");

        await setBotStatus(status);
        return reply(`Status set to: ${status}`);
    }
});
