import { execSync } from "child_process";

import { defineCommand } from "~/Commands";
import Config from "~/config";
import { toCodeblock } from "~/util/text";

import { restart, setRestartData } from "./restart";

const IN_CONTAINER = !!process.env.VENBOT_CONTAINER;
const { deploy } = Config;

defineCommand({
    name: "update",
    aliases: ["up"],
    description: "Update the bot",
    usage: null,
    ownerOnly: true,
    async execute({ reply }) {
        if (deploy.enabled) {
            const m = await reply("Deploying...");
            const res = await fetch(
                `https://api.github.com/repos/${deploy.repo}/actions/workflows/${deploy.workflow}/dispatches`,
                {
                    method: "POST",
                    headers: {
                        Accept: "application/vnd.github+json",
                        Authorization: `Bearer ${deploy.token}`
                    },
                    body: JSON.stringify({ ref: deploy.ref, inputs: { target: deploy.target } })
                }
            );
            if (!res.ok) return reply("Failed to start the deploy: " + toCodeblock(await res.text(), ""));

            setRestartData(m.channelID, m.id, "IM ALIVE!!!!!");
            return;
        }

        // The container's systemd service pulls and rebuilds the image before starting again
        if (IN_CONTAINER) {
            const m = await reply("Updating...");
            return restart(m.channelID, m.id, "IM ALIVE!!!!!");
        }

        try {
            if (!execSync("git pull").toString().includes("Fast-forward")) return reply("Already up to date");

            const m = await reply("Updated!! Now restarting...");
            await restart(m.channelID, m.id, "IM ALIVE!!!!!");
        } catch (e) {
            console.error(e);
            reply("Failed to update: " + toCodeblock(String(e), ""));
        }
    }
});
