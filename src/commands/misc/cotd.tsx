import { ComponentMessage, Container, MediaGallery, MediaGalleryItem, TextDisplay } from "~components";

import { defineCommand } from "~/Commands";
import Config from "~/config";
import { drawRoleIcon } from "~/modules/regularCotd";
import { toHexColorString } from "~/util/text";

import { Role, ROLE_ALIASES } from "../moderation/reroll";

defineCommand({
    name: "cotd",
    description: "Shows the current color of the day",
    usage: "[role]",
    guildOnly: true,
    async execute({ msg, reply }, roleArg?: string) {
        if (roleArg && !ROLE_ALIASES[roleArg.toLowerCase()]) {
            return reply(`Unknown role \`${roleArg}\`. Valid roles: ${Object.keys(ROLE_ALIASES).join(", ")}`);
        }

        const role: Role = roleArg ? ROLE_ALIASES[roleArg.toLowerCase()] : "regular";
        const roleId = Config.roles[role];
        const guildRole = msg.guild!.roles.get(roleId)!;
        const color = toHexColorString(guildRole.colors.primaryColor);
        const secondary =
            guildRole.colors.secondaryColor != null ? toHexColorString(guildRole.colors.secondaryColor) : null;
        const image = await drawRoleIcon(color);

        const colorText = secondary ? `${color} to ${secondary}` : color;
        let label = colorText;
        if (role === "regular") {
            const match = guildRole.name.match(/\((.+)\)/i);
            if (match) label = `${match[1]} (${colorText})`;
        }

        return reply(
            <ComponentMessage attachments={[]} files={[{ name: "duck.png", contents: image }]}>
                <Container accentColor={parseInt(color.slice(1), 16)}>
                    <TextDisplay>
                        ### Current {role} color of the day: {label}
                    </TextDisplay>
                    <MediaGallery>
                        <MediaGalleryItem url="attachment://duck.png" />
                    </MediaGallery>
                </Container>
            </ComponentMessage>
        );
    }
});
