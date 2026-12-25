import { DiscordRESTError, Guild, SeparatorSpacingSize, User } from "oceanic.js";
import { ComponentMessage, Container, Section, Separator, TextDisplay, Thumbnail } from "~components";

import { defineCommand } from "~/Commands";
import Config from "~/config";
import { Millis } from "~/constants";
import { getXpLeaders, getXpTotals } from "~/db/leaderboards";
import { getEmoji } from "~/modules/emojiManager";
import {
    calculateRetroactiveXp,
    claimRetroactiveXp,
    getLevelForXp,
    getRequiredXpForNextLevel,
    getRetroactiveXpClaim,
    getXpForUser,
    syncXpRewardRoles
} from "~/modules/xp";
import { silently } from "~/util/functions";
import { Paginator } from "~/util/Paginator";
import { resolveUser } from "~/util/resolvers";
import { Vaius } from "~/Vaius";

import { formatCountAndName } from "../expression-tracker/commands/shared";

const MAX_SEARCH_CHANNELS = 100;
const inFlightClaims = new Set<string>();

function isRetryableSearchError(err: unknown): boolean {
    if (err instanceof DiscordRESTError && err.status === 429) return true;
    if (err instanceof Error && err.message.includes("index not being available")) return true;
    return false;
}

async function countHistoricalMessages(
    guild: Guild,
    userId: string,
    channelIds: string[],
    maxMessageId: string
): Promise<number> {
    let total = 0;

    for (let i = 0; i < channelIds.length; i += MAX_SEARCH_CHANNELS) {
        const chunk = channelIds.slice(i, i + MAX_SEARCH_CHANNELS);
        const res = await guild.searchMessages(
            {
                authorIDs: [userId],
                channelIDs: chunk,
                maxID: maxMessageId,
                includeNSFW: true
            },
            false
        );

        total += res.totalResults;
    }

    return total;
}

async function buildXpEmbed(level: number, xp: number, requiredXp: number, targetUser: User, commandUser: User) {
    return (
        <ComponentMessage>
            <Container>
                <Section accessory={<Thumbnail url={targetUser.avatarURL(undefined, 128)} />}>
                    <TextDisplay>## User XP </TextDisplay>
                    <TextDisplay>
                        **` Level `** {level} {level === 67 ? "<a:Mika67:1499544593182490777>" : ""}
                    </TextDisplay>
                    <TextDisplay>
                        **` XP `** {xp.toLocaleString()} / {requiredXp.toLocaleString()}
                    </TextDisplay>
                </Section>
                <Separator spacing={SeparatorSpacingSize.LARGE} />
                <TextDisplay>
                    -# {getEmoji("vennie")} {targetUser.id === commandUser.id ? "You" : targetUser.username} will need `
                    {(requiredXp - xp).toLocaleString()}` more XP to level up!
                </TextDisplay>
            </Container>
        </ComponentMessage>
    );
}

defineCommand({
    name: "xp",
    aliases: ["level"],
    description: "Get your XP and level",
    usage: null,
    guildOnly: true,
    async execute({ msg, reply }, userResolvable) {
        const user = (await resolveUser(userResolvable)) ?? msg.author;

        const userXp = await getXpForUser(user);
        const level = getLevelForXp(userXp.xp);
        const requiredXp = getRequiredXpForNextLevel(userXp.xp);

        return reply(await buildXpEmbed(level, userXp.xp, requiredXp, user, msg.author));
    }
});

defineCommand({
    name: "xp-leaderboard",
    aliases: ["xplb", "xp-lb", "xptop"],
    description: "Get the XP leaderboard",
    usage: null,
    guildOnly: true,
    async execute({ msg, reply }) {
        if (Config.httpServer.domain) {
            return reply(`${Config.httpServer.domain}/xp`);
        }

        const xpStats = await getXpTotals();
        if (!xpStats.userCount) {
            return reply("No one has talked yet! Keep in mind that I only track XP from this server :3");
        }

        const PAGE_SIZE = 20;

        const paginator = new Paginator(
            "XP Leaderboard",
            Array(xpStats.userCount),
            PAGE_SIZE,
            async (_data, page) => {
                const offset = PAGE_SIZE * page;
                const users = await getXpLeaders(offset, PAGE_SIZE);

                return formatCountAndName(
                    users.map(({ userId, xp }, idx) => {
                        const name = userId === msg.author.id ? `**>> <@${userId}> <<**` : `<@${userId}>`;

                        return [`#${offset + idx + 1}`, `${name} - Level ${getLevelForXp(xp)}`];
                    })
                );
            },
            `${xpStats.userCount.toLocaleString()} users have earned XP • ${xpStats.totalXp.toLocaleString()} total XP earned`
        );

        return paginator.create(msg);
    }
});

defineCommand({
    name: "xp-claim",
    aliases: ["claim-xp", "xp-sync"],
    description: "Claim one-time retroactive XP for messages sent before the XP system launched",
    usage: null,
    guildOnly: true,
    enabled: Config.xp.retroactive.enabled,
    rateLimit: 30 * Millis.SECOND,
    async execute({ msg, reply }) {
        if (msg.guildID !== Config.homeGuildId) {
            return reply("This command can only be used in the main server.");
        }

        if (inFlightClaims.has(msg.author.id)) {
            return reply("Your retroactive XP claim is already in progress.");
        }

        inFlightClaims.add(msg.author.id);

        try {
            const existingClaim = await getRetroactiveXpClaim(msg.author);
            if (existingClaim) {
                if (existingClaim.awardedXp > 0) {
                    return reply(
                        `You have already claimed your retroactive XP (**${existingClaim.awardedXp.toLocaleString()} XP** from **${existingClaim.messageCount.toLocaleString()}** messages).`
                    );
                }

                return reply(
                    "You have already checked for retroactive XP (no eligible messages found before the cutoff)."
                );
            }

            const guild = msg.guild ?? Vaius.guilds.get(msg.guildID);
            if (!guild) {
                return reply("Unable to access server channels right now. Please try again later.");
            }

            const eligibleChannelIds = Array.from(guild.channels.values())
                .filter(
                    channel =>
                        channel.parentID != null &&
                        Config.xp.eligibleCategories.includes(channel.parentID) &&
                        channel.permissionsOf(Vaius.user.id).has("READ_MESSAGE_HISTORY")
                )
                .map(channel => channel.id);

            if (!eligibleChannelIds.length) {
                return reply("No eligible XP channels are configured.");
            }

            let messageCount: number;
            try {
                messageCount = await countHistoricalMessages(
                    guild,
                    msg.author.id,
                    eligibleChannelIds,
                    Config.xp.retroactive.maxMessageId
                );
            } catch (err) {
                if (isRetryableSearchError(err)) {
                    return reply(
                        "Discord's message search is currently busy or still indexing. Please try again in a few seconds."
                    );
                }
                throw err;
            }

            const { awardedXp, capped } = calculateRetroactiveXp(messageCount);
            const result = await claimRetroactiveXp(msg.author, messageCount, awardedXp);

            if (!result.claimed) {
                return reply("You have already claimed your retroactive XP.");
            }

            if (awardedXp === 0) {
                return reply("No eligible messages were found before the XP cutoff.");
            }

            const newLevel = getLevelForXp(result.totalXp);
            if (msg.member) {
                await silently(syncXpRewardRoles(msg.member, newLevel));
            }

            const capNote = capped ? " (capped)" : "";
            return reply(
                `Claimed **${awardedXp.toLocaleString()} XP**${capNote} from **${messageCount.toLocaleString()}** historical messages! You now have **${result.totalXp.toLocaleString()} XP** (**Level ${newLevel}**).`
            );
        } finally {
            inFlightClaims.delete(msg.author.id);
        }
    }
});
