import { ButtonStyles, CreateMessageOptions, EditMessageOptions, User } from "oceanic.js";
import {
    ActionRow,
    Button,
    ComponentMessage,
    Container,
    MediaGallery,
    MediaGalleryItem,
    TextDisplay
} from "~components";

import { defineCommand } from "~/Commands";
import { Emoji, STAFF_ROLES } from "~/constants";
import { drawRoleIcon, rerollCotd, rerollDonor, rerollFriends, rerollHelper, rerollMod } from "~/modules/regularCotd";
import { handleComponentInteraction } from "~/SlashCommands";
import { getHomeGuild } from "~/util/discord";
import { toHexColorString } from "~/util/text";

export type Role = "regular" | "helper" | "mod" | "donor" | "friends";

export const ROLE_ALIASES: Record<string, Role> = {
    regular: "regular",
    reg: "regular",
    r: "regular",
    color: "regular",
    colour: "regular",
    cotd: "regular",
    h: "helper",
    help: "helper",
    helper: "helper",
    m: "mod",
    mod: "mod",
    moderator: "mod",
    staff: "mod",
    d: "donor",
    donor: "donor",
    donator: "donor",
    supporter: "donor",
    sub: "donor",
    f: "friends",
    friend: "friends",
    friends: "friends"
};

async function reroll(
    role: Role,
    hex?: string,
    interactionUser?: User,
    secondHex?: string
): Promise<CreateMessageOptions & EditMessageOptions> {
    const { color, secondary } = await {
        regular: rerollCotd,
        helper: rerollHelper,
        mod: rerollMod,
        donor: rerollDonor,
        friends: rerollFriends
    }[role](hex, secondHex);
    const image = await drawRoleIcon(color);

    return (
        // Passing empty attachments is a workaround for https://github.com/discord/discord-api-docs/issues/7529
        // FIXME: remove this when Discord fixes the issue
        <ComponentMessage
            attachments={[]}
            files={[
                {
                    name: "blobcatcozy.png",
                    contents: image
                }
            ]}
        >
            <Container accentColor={parseInt(color.slice(1), 16)}>
                <TextDisplay>
                    ### New {role} color of the day: {secondary ? `${color} to ${secondary}` : color}
                </TextDisplay>
                <MediaGallery>
                    <MediaGalleryItem url="attachment://blobcatcozy.png" />
                </MediaGallery>

                {interactionUser && (
                    <TextDisplay>
                        -# Last rerolled {`<t:${Math.round(Date.now() / 1000)}>`} by {interactionUser.mention}
                    </TextDisplay>
                )}

                <ActionRow>
                    <Button
                        style={ButtonStyles.SECONDARY}
                        customID={`reroll:${role}`}
                        disabled={hex != null}
                        emoji={{ name: Emoji.Die }}
                    >
                        Reroll again
                    </Button>
                </ActionRow>
            </Container>
        </ComponentMessage>
    );
}

function parseHex(hex: string): string | null {
    const parsed = Number(hex.replace(/^#/, "0x"));
    return isNaN(parsed) ? null : toHexColorString(parsed);
}

defineCommand({
    name: "reroll",
    description: "Rerolls the color of the day for a role",
    usage: "<role> [hex] [gradient hex]",
    guildOnly: true,
    allowedRoles: STAFF_ROLES,
    async execute({ reply }, roleArg?: string, hex?: string, secondArg?: string) {
        if (!roleArg) {
            return reply(`Please specify a role. Valid roles: ${Object.keys(ROLE_ALIASES).join(", ")}`);
        }

        const role = ROLE_ALIASES[roleArg.toLowerCase()];

        if (!role) {
            return reply(`Unknown role \`${roleArg}\`. Valid roles: ${Object.keys(ROLE_ALIASES).join(", ")}`);
        }

        if (hex) {
            const parsed = parseHex(hex);
            if (!parsed) return reply("wtf is that hex");
            hex = parsed;
        }

        let secondHex: string | undefined;
        if (secondArg) {
            if (!getHomeGuild()!.features.includes("ENHANCED_ROLE_COLORS")) {
                return reply("This server doesn't have gradient roles");
            }
            const parsed = parseHex(secondArg);
            if (!parsed) return reply("wtf is that hex");
            secondHex = parsed;
        }

        const result = await reroll(role, hex, undefined, secondHex);
        return reply(result);
    }
});

handleComponentInteraction({
    customID: "reroll:regular",
    guildOnly: true,
    allowedRoles: STAFF_ROLES,
    async handle(interaction) {
        await interaction.deferUpdate();
        const result = await reroll("regular", undefined, interaction.user);
        await interaction.editOriginal(result);
    }
});

handleComponentInteraction({
    customID: "reroll:helper",
    guildOnly: true,
    allowedRoles: STAFF_ROLES,
    async handle(interaction) {
        await interaction.deferUpdate();
        const result = await reroll("helper", undefined, interaction.user);
        await interaction.editOriginal(result);
    }
});

handleComponentInteraction({
    customID: "reroll:mod",
    guildOnly: true,
    allowedRoles: STAFF_ROLES,
    async handle(interaction) {
        await interaction.deferUpdate();
        const result = await reroll("mod", undefined, interaction.user);
        await interaction.editOriginal(result);
    }
});

handleComponentInteraction({
    customID: "reroll:donor",
    guildOnly: true,
    allowedRoles: STAFF_ROLES,
    async handle(interaction) {
        await interaction.deferUpdate();
        const result = await reroll("donor", undefined, interaction.user);
        await interaction.editOriginal(result);
    }
});

handleComponentInteraction({
    customID: "reroll:friends",
    guildOnly: true,
    allowedRoles: STAFF_ROLES,
    async handle(interaction) {
        await interaction.deferUpdate();
        const result = await reroll("friends", undefined, interaction.user);
        await interaction.editOriginal(result);
    }
});
