import {
    ActivityTypes,
    AnyTextableGuildChannel,
    ButtonStyles,
    ChannelTypes,
    CommandInteraction,
    ComponentInteraction,
    ComponentTypes,
    InteractionTypes,
    MessageFlags,
    ModalSubmitInteraction,
    PrivateThreadChannel,
    SeparatorSpacingSize,
    TextChannel,
    TextInputStyles,
    User
} from "oceanic.js";
import {
    ActionRow,
    Button,
    ComponentMessage,
    Container,
    File,
    FileUpload,
    MediaGallery,
    MediaGalleryItem,
    ModalLabel,
    Section,
    Separator,
    StringOption,
    StringSelect,
    TextDisplay,
    TextInput,
    Thumbnail
} from "~components";

import Config from "~/config";
import { db } from "~/db";
import { getLevelForXp, getXpForUser } from "~/modules/xp";
import { handleComponentInteraction, handleInteraction, registerChatInputCommand } from "~/SlashCommands";
import { partition } from "~/util/arrays";
import { sendDm } from "~/util/discord";
import { fetchBuffer } from "~/util/fetch";
import { run } from "~/util/functions";
import { isNonNullish, isTruthy } from "~/util/guards";
import { kebabToTitle, stripIndent } from "~/util/text";
import { Vaius } from "~/Vaius";

import { defineCommand } from "../Commands";
import { Colors, Emoji, MANAGEABLE_ROLES, PROD } from "../constants";

const { banRoleId, channelId, enabled, logChannelId, modRoleId } = Config.modmail;
const TICKET_ROLE_ID = "1553932869754421268";
const DONOR_TICKET_USER_ID = "929208515883569182";

const enum Ids {
    OPEN_TICKET = "modmail:open_ticket",
    OPEN_DONOR_TICKET = "modmail:open_donor_ticket",
    OPEN_SUBMIT = "modmail:open_submit",

    REASON_SUPPORT = "modmail:support",
    REASON_MOD = "modmail:mod",
    REASON_DONOR = "modmail:donor",
    REASON_CSS = "modmail:css",
    REASON_JS = "modmail:js"
}

const ChannelNameAndPrompt: Record<string, [string, string]> = {
    [Ids.REASON_DONOR]: [
        "donor-perks",
        stripIndent`
        If you are here to redeem donor perks, provide the following:

        1. Receipt in the form of a downloaded PDF file
        2. A photo and tooltip for the custom badge you would like *(for donations of $5 or more)*
    `
    ],
    [Ids.REASON_MOD]: ["ticket", "Please post any supporting media or information that you have."],
    [Ids.REASON_CSS]: [
        "css-submission",
        "Please post the full message + image(s) that you would like to post in the css snippet channel."
    ],
    [Ids.REASON_JS]: [
        "js-submission",
        "Please post the full message + image(s) that you would like to post in the js snippet channel."
    ]
};

const COMMAND_NAME = PROD ? "modmail" : "devmodmail";

const SUBMISSION_REASONS: string[] = [Ids.REASON_CSS, Ids.REASON_JS];
const SUBMISSION_MIN_LEVEL = 5;

type GuildInteraction =
    | ComponentInteraction<ComponentTypes.BUTTON, AnyTextableGuildChannel>
    | CommandInteraction<AnyTextableGuildChannel>;

async function log(data: { color: number; user: User; title: string; viewLink: string; footer?: any }) {
    const { color, user, title, viewLink, footer } = data;

    return Vaius.rest.channels.createMessage(
        logChannelId,
        <ComponentMessage>
            <Container accentColor={color}>
                <Section accessory={<Thumbnail url={user.avatarURL(undefined, 128)} />}>
                    <TextDisplay>## {title}</TextDisplay>
                    <TextDisplay>**{user.tag}**</TextDisplay>
                    <TextDisplay>
                        -# {`<@${user.id}>`} - {user.id}
                    </TextDisplay>
                </Section>

                <Separator spacing={footer ? SeparatorSpacingSize.SMALL : SeparatorSpacingSize.SMALL} />

                {footer && <TextDisplay>-# {footer}</TextDisplay>}

                <ActionRow>
                    <Button style={ButtonStyles.LINK} url={viewLink}>
                        View
                    </Button>
                </ActionRow>
            </Container>
        </ComponentMessage>
    );
}

function getThreadParent() {
    const c = Vaius.getChannel(channelId);
    if (!c) throw new Error("Modmail category not found");

    return c as TextChannel;
}

async function createModmailModal(interaction: GuildInteraction) {
    if (interaction.member.roles.includes(banRoleId)) {
        return interaction.createMessage({
            content: "You are banned from using modmail.",
            flags: MessageFlags.EPHEMERAL
        });
    }

    const options = [
        {
            label: "I need help with Equicord",
            value: Ids.REASON_SUPPORT + 1,
            emoji: { name: "🛟" }
        },
        {
            label: "My Equicord is broken!",
            value: Ids.REASON_SUPPORT + 2,
            emoji: { name: "🛟" }
        },
        {
            label: "I need to talk to a moderator",
            value: Ids.REASON_MOD,
            emoji: { name: "👥" }
        },
        {
            label: "I want to claim or manage donor perks",
            value: Ids.REASON_DONOR,
            emoji: { name: "❤️" }
        },
        {
            label: "I want to submit my css snippet",
            value: Ids.REASON_CSS,
            emoji: { name: "🎨" }
        },
        {
            label: "I want to submit my js snippet",
            value: Ids.REASON_JS,
            emoji: { name: "🛠️" }
        }
    ];

    await interaction.createModal({
        title: "Open a Ticket",
        customID: Ids.OPEN_SUBMIT,
        components: (
            <>
                <TextDisplay>
                    {stripIndent`
                    Before submitting your ticket, please make sure it follows the rules:
                    - Tickets are **only for issues regarding this server** that require moderator attention
                    - Tickets are **not for Equicord support or questions**! Use <#${Config.channels.support}>
                    - We only moderate things that happen in this server. **Don't report users for things that happened elsewhere**. This includes DMs! Block users to stop them from messaging you.
                    - Submitting css/js snippets requires being at least level ${SUBMISSION_MIN_LEVEL}.
                `}
                </TextDisplay>

                <ModalLabel label="Why are you opening this ticket?">
                    <StringSelect placeholder="Choose a Reason" customID="reason" required>
                        {options}
                    </StringSelect>
                </ModalLabel>

                <ModalLabel label="Type your message" description="Include any relevant information.">
                    <TextInput
                        style={TextInputStyles.PARAGRAPH}
                        placeholder="Write your message here..."
                        customID="message"
                        minLength={20}
                        maxLength={1000}
                        required
                    />
                </ModalLabel>
                <ModalLabel label="Add supporting media" description="Include any relevant attachments.">
                    <FileUpload customID="attachments" minValues={0} maxValues={10} required={false} />
                </ModalLabel>
            </>
        )
    });
}

defineCommand({
    enabled,
    name: "modmail:post",
    ownerOnly: true,
    description: "Post the modmail message",
    usage: null,
    execute() {
        return Vaius.rest.channels.createMessage(
            channelId,
            <ComponentMessage>
                <Container>
                    <TextDisplay># Equicord Modmail</TextDisplay>

                    <TextDisplay>Do you need to talk to a moderator? Get in touch by opening a ticket!</TextDisplay>

                    <Separator spacing={SeparatorSpacingSize.LARGE} />

                    <TextDisplay>## Get Support</TextDisplay>
                    <TextDisplay>
                        Do you need help with Equicord or have a question about it? Ask in our support channel!
                    </TextDisplay>
                    <ActionRow>
                        <Button
                            style={ButtonStyles.LINK}
                            emoji={{ name: "🫂" }}
                            url={`https://discord.com/channels/${Config.homeGuildId}/${Config.channels.support}`}
                        >
                            Get help with Equicord
                        </Button>
                    </ActionRow>

                    <Separator spacing={SeparatorSpacingSize.LARGE} />

                    <TextDisplay>## Open a Ticket</TextDisplay>
                    <TextDisplay>
                        - To claim or manage Donor Perks, use the Claim Donor Perks button below.
                        <br />- Only for matters that require a moderator. For Equicord support or general questions,
                        see above.
                        <br />- We only moderate things that happen **in this server**. Don't report anything that
                        happens in DMs or other servers/platforms.
                    </TextDisplay>
                    <ActionRow>
                        <Button style={ButtonStyles.SECONDARY} customID={Ids.OPEN_TICKET} emoji={{ name: "🗣️" }}>
                            Talk to a Mod
                        </Button>
                        <Button style={ButtonStyles.SECONDARY} customID={Ids.OPEN_DONOR_TICKET} emoji={{ name: "❤️" }}>
                            Claim Donor Perks
                        </Button>
                    </ActionRow>
                </Container>
            </ComponentMessage>
        );
    }
});

if (enabled) {
    registerChatInputCommand(
        {
            name: COMMAND_NAME,
            description: "Open a modmail ticket"
        },
        {
            guildOnly: true,
            homeGuildOnly: true,
            handle: createModmailModal
        }
    );

    handleComponentInteraction({
        customID: Ids.OPEN_TICKET,
        guildOnly: true,
        handle: createModmailModal
    });

    handleComponentInteraction({
        customID: Ids.OPEN_DONOR_TICKET,
        guildOnly: true,
        async handle(interaction) {
            if (interaction.member.roles.includes(banRoleId)) {
                return interaction.createMessage({
                    content: "You are banned from using modmail.",
                    flags: MessageFlags.EPHEMERAL
                });
            }

            await interaction.defer(MessageFlags.EPHEMERAL);

            const [channelName, prompt] = ChannelNameAndPrompt[Ids.REASON_DONOR];
            const thread = await db.transaction().execute(async t => {
                const { channelId, id } = await t
                    .insertInto("tickets")
                    .values({
                        channelId: "0",
                        userId: interaction.user.id
                    })
                    .onConflict(oc => oc.column("userId").doUpdateSet({ id: eb => eb.ref("excluded.id") }))
                    .returning(["channelId", "id"])
                    .executeTakeFirstOrThrow();

                if (channelId !== "0") {
                    await interaction.createFollowup({
                        content: `You already have a modmail ticket open: <#${channelId}>`,
                        flags: MessageFlags.EPHEMERAL
                    });
                    return null;
                }

                const thread = (await getThreadParent().startThreadWithoutMessage({
                    type: ChannelTypes.PRIVATE_THREAD,
                    name: `${channelName}-${id}`,
                    invitable: false
                })) as PrivateThreadChannel;

                await t.updateTable("tickets").set("channelId", thread.id).where("id", "=", id).execute();

                return thread;
            });

            if (!thread) return;

            await thread.createMessage(
                <ComponentMessage
                    allowedMentions={{
                        users: [interaction.user.id, DONOR_TICKET_USER_ID],
                        roles: [TICKET_ROLE_ID]
                    }}
                >
                    <Container>
                        <TextDisplay>
                            👋 {interaction.user.mention} {`<@${DONOR_TICKET_USER_ID}>`} {`<@&${TICKET_ROLE_ID}>`}
                            <br />
                            <br />
                            {prompt}
                            <br />
                            A moderator will be with you shortly!
                        </TextDisplay>
                    </Container>

                    <ActionRow>
                        <Button
                            customID={`modmail:close:${thread.id}`}
                            style={ButtonStyles.DANGER}
                            emoji={{ name: Emoji.TrashCan }}
                        >
                            Close ticket
                        </Button>
                    </ActionRow>
                </ComponentMessage>
            );

            await interaction.createFollowup({
                content: `📩 👉 ${thread.mention}`,
                flags: MessageFlags.EPHEMERAL
            });

            await log({
                color: Colors.Green,
                user: interaction.user,
                title: `${kebabToTitle(thread.name)} opened`,
                viewLink: `https://discord.com/channels/${interaction.guild.id}/${thread.id}`
            });
        }
    });

    handleInteraction({
        type: InteractionTypes.MODAL_SUBMIT,
        isMatch: i => i.data.customID === Ids.OPEN_SUBMIT,
        async handle(interaction: ModalSubmitInteraction<TextChannel>) {
            if (interaction.member.roles.includes(banRoleId)) {
                return interaction.createMessage({
                    content: "You are banned from using modmail.",
                    flags: MessageFlags.EPHEMERAL
                });
            }

            const reason = interaction.data.components.getStringSelectValues("reason", true)[0];

            if (reason.startsWith(Ids.REASON_SUPPORT)) {
                return await interaction.createMessage({
                    content: `To get Equicord support, use <#${Config.channels.support}>`,
                    flags: MessageFlags.EPHEMERAL
                });
            }

            if (SUBMISSION_REASONS.includes(reason) && !interaction.member.roles.includes(Config.roles.contributor)) {
                const { xp } = await getXpForUser(interaction.user);

                if (getLevelForXp(xp) < SUBMISSION_MIN_LEVEL) {
                    return interaction.createMessage({
                        content: "You need to be an active member of our community to submit plugins or snippets.",
                        flags: MessageFlags.EPHEMERAL
                    });
                }
            }

            await interaction.defer(MessageFlags.EPHEMERAL);

            const [channelName, prompt] = ChannelNameAndPrompt[reason];
            if (!channelName)
                return interaction.createFollowup({ content: "Something went wrong", flags: MessageFlags.EPHEMERAL });

            const thread = await db.transaction().execute(async t => {
                const { channelId, id } = await t
                    .insertInto("tickets")
                    .values({
                        channelId: "0",
                        userId: interaction.user.id
                    })
                    .onConflict(oc => oc.column("userId").doUpdateSet({ id: eb => eb.ref("excluded.id") }))
                    .returning(["channelId", "id"])
                    .executeTakeFirstOrThrow();

                if (channelId !== "0") {
                    interaction.createFollowup({
                        content: `You already have a modmail ticket open: <#${channelId}>`,
                        flags: MessageFlags.EPHEMERAL
                    });
                    return null;
                }

                const thread = (await getThreadParent().startThreadWithoutMessage({
                    type: ChannelTypes.PRIVATE_THREAD,
                    name: `${channelName}-${id}`,
                    invitable: false
                })) as PrivateThreadChannel;

                await t.updateTable("tickets").set("channelId", thread.id).where("id", "=", id).execute();

                return thread;
            });

            if (!thread) return;

            const message = interaction.data.components.getTextInput("message", true);
            const ephemeralAttachments = interaction.data.components.getFileUploadValues("attachments") ?? [];

            // need to reupload attachments as the ephemeral ones will expire
            const files = await Promise.all(
                ephemeralAttachments.map(async ({ url, filename, contentType }, i) => {
                    const buf = await fetchBuffer(url);

                    return {
                        name: `${i}-${filename}`,
                        contents: buf,
                        contentType
                    };
                })
            );

            const [images, otherFiles] = partition(files, f => f.contentType?.startsWith("image/") ?? false);

            const isDonor = reason === Ids.REASON_DONOR;
            const staffMention = isDonor ? `<@${DONOR_TICKET_USER_ID}> <@&${TICKET_ROLE_ID}>` : `<@&${TICKET_ROLE_ID}>`;

            const msg = await thread.createMessage(
                <ComponentMessage
                    allowedMentions={{
                        users: isDonor ? [interaction.user.id, DONOR_TICKET_USER_ID] : [interaction.user.id],
                        roles: [TICKET_ROLE_ID]
                    }}
                    files={files}
                >
                    <Container>
                        <TextDisplay>
                            👋 {interaction.user.mention} {staffMention}
                            <br />
                            <br />
                            {prompt}
                            <br />
                            A moderator will be with you shortly!
                        </TextDisplay>
                    </Container>

                    <Container>
                        <TextDisplay>
                            ### User Message
                            <br />
                            {message}
                        </TextDisplay>

                        {files.length > 0 && <Separator spacing={SeparatorSpacingSize.LARGE} divider={false} />}

                        {images.length > 0 && (
                            <MediaGallery>
                                {images.map(f => (
                                    <MediaGalleryItem url={`attachment://${f.name}`} />
                                ))}
                            </MediaGallery>
                        )}
                        {otherFiles.map(f => (
                            <File filename={f.name} />
                        ))}
                    </Container>

                    <ActionRow>
                        <Button
                            customID={`modmail:close:${thread.id}`}
                            style={ButtonStyles.DANGER}
                            emoji={{ name: Emoji.TrashCan }}
                        >
                            Close ticket
                        </Button>
                        <Button
                            customID={`modmail:close-ban:${thread.id}`}
                            style={ButtonStyles.DANGER}
                            emoji={{ name: Emoji.Hammer }}
                        >
                            Close ticket & modmail-ban user
                        </Button>
                        <Button
                            customID={`modmail:manage-roles:${thread.id}`}
                            style={ButtonStyles.SECONDARY}
                            emoji={{ name: "👤" }}
                        >
                            Manage Roles
                        </Button>
                    </ActionRow>
                </ComponentMessage>
            );

            await interaction.createFollowup({
                content: `📩 👉 ${thread.mention}`,
                flags: MessageFlags.EPHEMERAL
            });

            await log({
                color: Colors.Green,
                user: interaction.user,
                title: `${kebabToTitle(thread.name)} opened`,
                viewLink: `https://discord.com/channels/${interaction.guild.id}/${thread.id}`
            });
        }
    });

    handleInteraction({
        type: InteractionTypes.MESSAGE_COMPONENT,
        guildOnly: true,
        isMatch: i => i.data.customID.startsWith("modmail:close:") || i.data.customID.startsWith("modmail:close-ban:"),
        async handle(interaction) {
            if (interaction.channel.type !== ChannelTypes.PRIVATE_THREAD || interaction.channel.threadMetadata.archived)
                return;

            const isBan = interaction.data.customID.startsWith("modmail:close-ban:");
            const isModAction = interaction.member.roles.includes(modRoleId);
            const canClose = isModAction || interaction.member.roles.includes(TICKET_ROLE_ID);

            if (isBan && !isModAction) {
                return interaction.createMessage({
                    content: "You don't have permission to ban users from modmail.",
                    flags: MessageFlags.EPHEMERAL
                });
            }

            const res = await db
                .selectFrom("tickets")
                .where("channelId", "=", interaction.channel.id)
                .select(["userId", "id"])
                .executeTakeFirst();
            if (!res) return;

            if (res.userId !== interaction.user.id && !canClose) {
                return interaction.createMessage({
                    content: "You don't have permission to close this ticket.",
                    flags: MessageFlags.EPHEMERAL
                });
            }

            await interaction.defer(MessageFlags.EPHEMERAL);

            await interaction.channel.edit({ archived: true, locked: true });
            await db.deleteFrom("tickets").where("id", "=", res.id).execute();

            const footer = [isBan && "Banned from Modmail -", "Closed by", interaction.user.username]
                .filter(isTruthy)
                .join(" ");

            await log({
                color: Colors.Pink,
                user: interaction.client.users.get(res.userId) ?? (await interaction.client.rest.users.get(res.userId)),
                title: `${kebabToTitle(interaction.channel.name)} closed`,
                viewLink: `https://discord.com/channels/${interaction.guild.id}/${interaction.channel.id}`,
                footer
            });

            await interaction.createFollowup({
                content: "Ticket closed.",
                flags: MessageFlags.EPHEMERAL
            });

            const member = await interaction.guild.getMember(res.userId).catch(() => null);
            if (!member) return;

            const messageContent = run(() => {
                if (isBan) {
                    member.addRole(banRoleId);
                    return stripIndent`
                        Your modmail ticket has been closed and you have been banned from creating tickets.

                        This is most likely because you didn't follow the modmail rules. See <#${channelId}> for more information.
                    `;
                } else {
                    return stripIndent`
                        Your modmail ticket has been closed as resolved.

                        It will remain accessible at ${interaction.channel.mention} for future reference. (If it says \`#unknown\`, just click on it to load it)
                    `;
                }
            });

            const sentDm = await sendDm(member.user, { content: messageContent });
            if (!sentDm) {
                await interaction.channel.createMessage({
                    allowedMentions: { users: [member.id] },
                    content: stripIndent`
                        ${member.user.mention}

                        This ticket has been closed as resolved${isBan ? " and you have been banned from creating tickets due to breaking the rules.\n" : ". "}You can find this ticket again in the future via the Threads tab.
                    `
                });
                await interaction.channel.edit({ archived: true, locked: true });
            }
        }
    });

    handleInteraction({
        type: InteractionTypes.MESSAGE_COMPONENT,
        guildOnly: true,
        isMatch: i => i.data.customID.startsWith("modmail:manage-roles:"),
        async handle(interaction) {
            const isModAction = interaction.member.roles.includes(modRoleId);
            if (!isModAction) return;

            const options = MANAGEABLE_ROLES.map(roleId => interaction.guild.roles.get(roleId))
                .filter(isNonNullish)
                .sort((a, b) => a.name.localeCompare(b.name))
                .slice(0, 25)
                .map(role => <StringOption label={role.name} value={role.id} />);

            await interaction.createMessage(
                <ComponentMessage flags={MessageFlags.EPHEMERAL}>
                    <Container>
                        <TextDisplay>## Manage User Roles</TextDisplay>
                        <ActionRow>
                            <StringSelect
                                customID={interaction.data.customID.replace("manage-roles", "add-role")}
                                placeholder="Add role"
                            >
                                {options}
                            </StringSelect>
                        </ActionRow>
                        <ActionRow>
                            <StringSelect
                                customID={interaction.data.customID.replace("manage-roles", "remove-role")}
                                placeholder="Remove role"
                            >
                                {options}
                            </StringSelect>
                        </ActionRow>
                    </Container>
                </ComponentMessage>
            );
        }
    });

    handleInteraction({
        type: InteractionTypes.MESSAGE_COMPONENT,
        guildOnly: true,
        isMatch: i =>
            i.data.customID.startsWith("modmail:add-role:") || i.data.customID.startsWith("modmail:remove-role:"),
        async handle(interaction: ComponentInteraction<ComponentTypes.STRING_SELECT, AnyTextableGuildChannel>) {
            const isModAction = interaction.member.roles.includes(modRoleId);
            if (!isModAction) return;

            const roleId = interaction.data.values.getStrings()[0];
            if (!roleId || !MANAGEABLE_ROLES.includes(roleId)) return;

            const isAdd = interaction.data.customID.startsWith("modmail:add-role:");

            await interaction.defer();

            const res = await db
                .selectFrom("tickets")
                .where("channelId", "=", interaction.channel.id)
                .select(["userId", "id"])
                .executeTakeFirst();
            if (!res) return;

            await interaction.guild[isAdd ? "addMemberRole" : "removeMemberRole"](
                res.userId,
                interaction.data.values.getStrings()[0],
                `${isAdd ? "Added" : "Removed"} by ${interaction.user.tag} via ticket ${res.id}`
            );

            await interaction.createFollowup({
                allowedMentions: { users: [res.userId] },
                content: `<@${res.userId}>\n\nThe role <@&${roleId}> has been ${isAdd ? "added to" : "removed from"} you by ${interaction.user.tag}.`
            });
        }
    });

    Vaius.once("ready", () => {
        if (PROD) {
            Vaius.editStatus("online", [
                {
                    type: ActivityTypes.LISTENING,
                    name: "/modmail"
                }
            ]);
        }
    });
}
