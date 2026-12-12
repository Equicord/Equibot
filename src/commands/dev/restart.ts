import { defineCommand } from "~/Commands";
import { BotState } from "~/db/botState";
import { backupStickyStates } from "~/modules/sticky";

export async function restart(channelId: string, messageId: string) {
    BotState.restartData = {
        channelId,
        messageId,
        stickyStates: backupStickyStates()
    };

    // systemd or kubernetes will restart us
    process.exit(0);
}

defineCommand({
    name: "restart",
    aliases: ["reboot"],
    description: "Restart the bot",
    usage: null,
    ownerOnly: true,
    async execute({ reply }) {
        const m = await reply("Restarting...");
        await restart(m.channelID, m.id);
    }
});
