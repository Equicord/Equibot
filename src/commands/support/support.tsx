import { join } from "path";

import {
    CreateMessageOptions,
    GuildComponentSelectMenuInteraction,
    InteractionTypes,
    MessageFlags,
    SeparatorSpacingSize,
    User
} from "oceanic.js";
import * as v from "valibot";
import {
    ActionRow,
    Button,
    ButtonStyles,
    Collapsible,
    CollapsibleItem,
    ComponentMessage,
    Container,
    MediaGallery,
    MediaGalleryItem,
    Separator,
    StringOption,
    StringSelect,
    TextDisplay
} from "~components";

import { defineCommand } from "~/Commands";
import { ASSET_DIR, Emoji } from "~/constants";
import { handleInteraction } from "~/SlashCommands";
import { run, silently } from "~/util/functions";
import { loadContentCollection } from "~/util/markdown";
import { toInlineCode } from "~/util/text";

export interface SupportButton {
    label: string;
    url: string;
}

export interface SupportCollapsibleItem {
    label: string;
    content: string;
    expanded: boolean;
}

export type SupportBlock =
    | { type: "text"; content: string }
    | { type: "divider" }
    | { type: "collapsible"; items: SupportCollapsibleItem[] };

export interface SupportTag {
    name: string;
    title: string;
    content: string;
    blocks: SupportBlock[];
    emoji: string;
    aliases: string[];
    images?: string[];
    buttons?: SupportButton[];
}

export const SupportInstructions = Object.create(null) as Record<string, SupportTag>;
export const SupportTagList = [] as string[][];

function chunk<T>(items: T[], size: number): T[][] {
    const chunks: T[][] = [];
    for (let i = 0; i < items.length; i += size) {
        chunks.push(items.slice(i, i + size));
    }
    return chunks;
}

function parseContentBlocks(content: string): SupportBlock[] {
    const blocks: SupportBlock[] = [];

    const pushPlain = (chunkText: string) => {
        const parts = chunkText
            .split(/\n---\n/)
            .map(s => s.trim())
            .filter(Boolean);

        parts.forEach((part, idx) => {
            if (idx > 0) blocks.push({ type: "divider" });
            blocks.push({ type: "text", content: part });
        });
    };

    const detailsRegex = /<details(\s+open)?>\s*<summary>(.*?)<\/summary>([\s\S]*?)<\/details>/g;
    let lastIndex = 0;
    let match: RegExpExecArray | null;

    while ((match = detailsRegex.exec(content)) !== null) {
        const before = content.slice(lastIndex, match.index).trim();
        if (before) pushPlain(before);

        const item: SupportCollapsibleItem = {
            label: match[2].trim(),
            content: match[3].trim(),
            expanded: Boolean(match[1])
        };

        const prev = blocks[blocks.length - 1];
        if (prev?.type === "collapsible" && prev.items.length < 10) {
            prev.items.push(item);
        } else {
            blocks.push({ type: "collapsible", items: [item] });
        }

        lastIndex = detailsRegex.lastIndex;
    }

    const after = content.slice(lastIndex).trim();
    if (after) pushPlain(after);

    return blocks;
}

export function buildSupportComponents(
    tag: SupportTag,
    invoker?: User,
    options: CreateMessageOptions = {}
): CreateMessageOptions {
    const buttonRows = tag.buttons?.length ? chunk(tag.buttons, 5) : [];

    return (
        <ComponentMessage {...options}>
            <Container accentColor={0x5865f2}>
                {tag.blocks.map(block => {
                    if (block.type === "divider") {
                        return <Separator spacing={SeparatorSpacingSize.SMALL} divider />;
                    }

                    if (block.type === "text") {
                        return <TextDisplay>{block.content}</TextDisplay>;
                    }

                    return (
                        <Collapsible>
                            {block.items.map(item => (
                                <CollapsibleItem label={item.label} expanded={item.expanded}>
                                    <TextDisplay>{item.content}</TextDisplay>
                                </CollapsibleItem>
                            ))}
                        </Collapsible>
                    );
                })}

                {tag.images?.length ? (
                    <MediaGallery>
                        {tag.images.map(url => (
                            <MediaGalleryItem url={url} />
                        ))}
                    </MediaGallery>
                ) : null}

                {buttonRows.map(row => (
                    <ActionRow>
                        {row.map(btn => (
                            <Button style={ButtonStyles.LINK} url={btn.url}>
                                {btn.label}
                            </Button>
                        ))}
                    </ActionRow>
                ))}

                {invoker ? (
                    <>
                        <Separator spacing={SeparatorSpacingSize.SMALL} />
                        <TextDisplay>-# Auto-response invoked by {invoker.mention}</TextDisplay>
                    </>
                ) : null}
            </Container>
        </ComponentMessage>
    );
}

export function buildSupportListComponents(
    ownerId: string,
    isReply: boolean,
    options: CreateMessageOptions = {}
): CreateMessageOptions {
    const lines = SupportTagList.map(n => `${toInlineCode(SupportInstructions[n[0]].emoji)} ` + n.join(", "));

    return (
        <ComponentMessage {...options}>
            <Container accentColor={0x5865f2}>
                <TextDisplay># Support Tags</TextDisplay>
                <TextDisplay>{lines.join("\n")}</TextDisplay>
                <Separator spacing={SeparatorSpacingSize.SMALL} />
                <ActionRow>
                    <StringSelect
                        customID={`support:select:${ownerId}:${isReply ? 1 : 0}`}
                        placeholder="Select a support tag"
                    >
                        {SupportTagList.slice(0, 25).map(([name, ...aliases]) => {
                            const tag = SupportInstructions[name];
                            return (
                                <StringOption
                                    label={tag.title}
                                    value={name}
                                    description={aliases.length ? aliases.join(", ").slice(0, 100) : undefined}
                                    emoji={{ name: tag.emoji }}
                                />
                            );
                        })}
                    </StringSelect>
                </ActionRow>
            </Container>
        </ComponentMessage>
    );
}

defineCommand({
    name: "support",
    aliases: ["s"],
    description: "Query a support tag",
    usage: "[topic]",
    async execute({ msg, createMessage, react }, ...guide) {
        const isReply = !!msg.referencedMessage;

        if (guide.length === 0 || (guide.length === 1 && ["help", "list"].includes(guide[0].toLowerCase()))) {
            if (isReply) silently(msg.delete());

            return createMessage(
                buildSupportListComponents(msg.author.id, isReply, {
                    messageReference: { messageID: msg.referencedMessage?.id ?? msg.id },
                    allowedMentions: { repliedUser: isReply }
                })
            );
        }

        const tag = SupportInstructions[guide.join(" ").toLowerCase()];
        if (!tag) return react(Emoji.QuestionMark);

        if (isReply) silently(msg.delete());

        return createMessage(
            buildSupportComponents(tag, isReply ? msg.author : undefined, {
                messageReference: { messageID: msg.referencedMessage?.id ?? msg.id },
                allowedMentions: { repliedUser: isReply }
            })
        );
    }
});

handleInteraction({
    type: InteractionTypes.MESSAGE_COMPONENT,
    isMatch: i => i.data.customID.startsWith("support:select:"),
    async handle(interaction) {
        const [, , ownerId, replyFlag] = interaction.data.customID.split(":");
        if (interaction.user.id !== ownerId) {
            return interaction.reply({
                content: `This select menu is not for you! ${Emoji.Anger}`,
                flags: MessageFlags.EPHEMERAL
            });
        }

        const choice = (interaction as GuildComponentSelectMenuInteraction).data.values.getStrings()[0];
        const tag = SupportInstructions[choice];
        if (!tag) return;

        const isReply = replyFlag === "1";
        return interaction.editParent(
            buildSupportComponents(tag, isReply ? interaction.user : undefined, {
                allowedMentions: { repliedUser: false }
            })
        );
    }
});

const FrontMatterSchema = v.object({
    title: v.optional(v.string()),
    aliases: v.optional(
        v.pipe(
            v.string(),
            v.transform(p => p.split(",").map(x => x.trim()))
        )
    ),
    emoji: v.string(),
    images: v.optional(
        v.pipe(
            v.string(),
            v.transform(p =>
                p
                    .split(",")
                    .map(url => url.trim())
                    .filter(Boolean)
            )
        )
    ),
    buttons: v.optional(
        v.pipe(
            v.string(),
            v.transform(p =>
                p
                    .split(",")
                    .map(entry => entry.trim())
                    .filter(Boolean)
                    .map(entry => {
                        const [label, url] = entry.split("|").map(part => part.trim());
                        return { label, url };
                    })
            )
        )
    )
});

function formatDefaultTitle(name: string) {
    return name
        .split(/[\s-]+/)
        .map(w => w.charAt(0).toUpperCase() + w.slice(1))
        .join(" ");
}

run(async () => {
    const supportDir = join(ASSET_DIR, "support");

    for (const {
        file,
        frontmatter: { title, emoji, aliases, images, buttons },
        content
    } of await loadContentCollection(supportDir, FrontMatterSchema)) {
        const name = file.slice(0, -3).toLowerCase();
        const normalizedAliases = aliases?.map(a => a.trim().toLowerCase()).filter(Boolean) ?? [];
        const names = [name, ...normalizedAliases];
        const blocks = parseContentBlocks(content);
        const data: SupportTag = {
            name,
            title: title ?? formatDefaultTitle(name),
            content,
            blocks,
            emoji,
            aliases: normalizedAliases,
            images,
            buttons
        };

        SupportInstructions[name] = data;
        normalizedAliases.forEach(a => {
            SupportInstructions[a] = data;
        });

        SupportTagList.push(names);
    }

    SupportTagList.sort((a, b) => a[0].localeCompare(b[0]));
});
