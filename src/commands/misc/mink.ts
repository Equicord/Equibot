import { defineCommand } from "~/Commands";
import { fetchBuffer } from "~/util/fetch";

defineCommand({
    name: "minky",
    aliases: ["mink", "minker"],
    description: "minker",
    usage: null,
    async execute({ reply }) {
        const minker = await fetchBuffer("https://minky.materii.dev");

        if (!minker) return reply("no mink :(");

        return reply({
            files: [
                {
                    name: "mink.jpeg",
                    contents: minker
                }
            ]
        });
    }
});
