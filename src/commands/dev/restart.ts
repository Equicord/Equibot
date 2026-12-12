import { defineCommand } from "~/Commands";
import { BotState } from "~/db/botState";
import { backupStickyStates } from "~/modules/sticky";

export function setRestartData(channelId: string, messageId: string, completionMessage = "haiiii :3") {
    BotState.restartData = {
        channelId,
        messageId,
        completionMessage,
        stickyStates: backupStickyStates()
    };
}

export async function restart(channelId: string, messageId: string, completionMessage = "haiiii :3") {
    setRestartData(channelId, messageId, completionMessage);
    // systemd will restart us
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
