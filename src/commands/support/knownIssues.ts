import { ChannelTypes, Client, EmbedOptions, MessageTypes, PublicThreadChannel, User } from "oceanic.js";

import { defineCommand } from "~/Commands";
import Config from "~/config";
import { run, silently } from "~/util/functions";
import { makeEmbedSpaces } from "~/util/text";

const { enabled, knownIssuesForumId, bugReportsForumId, ignoredThreadIds } = Config.knownIssues;

const ignoredThreads = new Set(ignoredThreadIds);

async function findForumThreads(client: Client, forumId: string): Promise<PublicThreadChannel[]> {
    if (!forumId) return [];

    const forumChannel = client.getChannel(forumId);

    if (forumChannel?.type !== ChannelTypes.GUILD_FORUM) return [];

    const threads = new Map<string, PublicThreadChannel>();
    for (const thread of forumChannel.threads.values()) {
        if (!ignoredThreads.has(thread.id)) threads.set(thread.id, thread);
    }

    const archivedThreads = await forumChannel.getPublicArchivedThreads();
    for (const thread of archivedThreads.threads) {
        if (!ignoredThreads.has(thread.id)) threads.set(thread.id, thread);
    }

    return [...threads.values()];
}

async function findGroupedThreads(client: Client) {
    const [knownIssues, bugReports] = await Promise.all([
        findForumThreads(client, knownIssuesForumId),
        findForumThreads(client, bugReportsForumId)
    ]);

    const seen = new Set(knownIssues.map(t => t.id));
    const uniqueBugReports = bugReports.filter(t => !seen.has(t.id));

    return { knownIssues, bugReports: uniqueBugReports };
}

export async function findThreads(client: Client): Promise<PublicThreadChannel[]> {
    const { knownIssues, bugReports } = await findGroupedThreads(client);
    return [...knownIssues, ...bugReports];
}

function formatIssueList(knownIssues: PublicThreadChannel[], bugReports: PublicThreadChannel[]) {
    const sections = [
        { title: "Known Issues", threads: knownIssues },
        { title: "Bug Reports", threads: bugReports }
    ].filter(s => s.threads.length > 0);

    const lines: string[] = [];
    let index = 1;

    for (const section of sections) {
        if (lines.length > 0) lines.push("");
        lines.push(`## ${section.title}`);

        for (const thread of section.threads) {
            lines.push(`**${index}.** ${thread.name}`);
            index++;
        }
    }

    let output = "";
    let shown = 0;
    const total = knownIssues.length + bugReports.length;

    for (const line of lines) {
        const next = output ? `${output}\n${line}` : line;
        if (next.length > 1950) break;
        output = next;
        if (line.startsWith("**")) shown++;
    }

    const remaining = total - shown;
    if (remaining > 0) {
        output += `\n-# ...and ${remaining} more`;
    }

    return output;
}

function buildURL(guildId: string, channelId: string, messageId: string) {
    return `https://discord.com/channels/${guildId}/${channelId}/${messageId}`;
}

export async function buildIssueEmbed(
    thread: PublicThreadChannel,
    invoker: User,
    guildId: string
): Promise<EmbedOptions> {
    const isBugReport = !!bugReportsForumId && thread.parentID === bugReportsForumId;

    const messages = await thread
        .getMessages({ limit: isBugReport ? 1 : 50, after: (BigInt(thread.id) - 1n).toString() })
        .then(res => res.reverse())
        .then(res =>
            res.filter(
                m => m.content && (m.type === MessageTypes.DEFAULT || m.type === MessageTypes.THREAD_STARTER_MESSAGE)
            )
        )
        .then(res => res.slice(0, isBugReport ? 1 : 10));

    if (!messages.length) throw new Error(`Failed to retrieve thread messages from ${thread.mention}`);

    let { content } = messages.shift()!;

    if (!isBugReport) {
        let i = 1;
        for (const msg of messages) {
            const previousContent = content;

            content += "\n\n";
            content += `**[\`🔗\`](${buildURL(guildId, thread.id, msg.id)})${makeEmbedSpaces(2)}Update ${i}**`;
            content += "\n";
            content += msg.content;

            if (content.length > 4096) {
                content = previousContent;
                break;
            }

            i++;
        }
    }

    return {
        title: thread.name,
        color: 0x5865f2,
        description: content,
        url: buildURL(guildId, thread.id, thread.id),
        footer: { text: `Auto-response invoked by ${invoker.tag}` }
    };
}

defineCommand({
    enabled,

    name: "known-issue",
    aliases: ["ki", "i", "issue"],
    description: "Show issues from known-issues and bug-reports channels",
    guildOnly: true,
    usage: "[tag | query]",
    async execute({ msg, createMessage, reply }, query) {
        const { knownIssues, bugReports } = await findGroupedThreads(msg.client);
        const threads = [...knownIssues, ...bugReports];

        if (!threads.length) return reply("I couldn't find any issues :d");

        const match = run(() => {
            if (!query) return;

            const idx = Number(query);
            if (!isNaN(idx)) return threads[idx - 1];

            query = query.toLowerCase();
            return threads.find(t => t.name.toLowerCase().includes(query));
        });

        if (match) {
            const isReply = !!msg.referencedMessage;
            if (isReply) silently(msg.delete());

            return createMessage({
                messageReference: { messageID: msg.referencedMessage?.id ?? msg.id },
                allowedMentions: { repliedUser: isReply },
                embeds: [await buildIssueEmbed(match, msg.author, msg.guild.id)]
            });
        }

        return reply(formatIssueList(knownIssues, bugReports));
    }
});
