import type { Member, Message, User } from "oceanic.js";

import Config from "~/config";
import { Millis } from "~/constants";
import { db } from "~/db";
import { Deduper } from "~/util/Deduper";
import { Vaius } from "~/Vaius";

const MAX_INT32 = 2_147_483_647;

export function getXpForLevel(level: number): number {
    return Math.ceil((5 / 2) * (-1 + 20 * Math.pow(level, 2)));
}

export function getLevelForXp(xp: number): number {
    return Math.floor(Math.sqrt(2 * xp + 5) / 10);
}

export function getRequiredXpForNextLevel(xp: number): number {
    return getXpForLevel(getLevelForXp(xp) + 1);
}

export function getXpForMessage(message: Message) {
    return Math.min(Math.ceil((message.content.length / 10) ** 2), 30);
}

export function calculateRetroactiveXp(messageCount: number): { awardedXp: number; capped: boolean } {
    const safeCount = Math.max(0, Math.floor(messageCount));
    const { xpPerMessage, maxXp } = Config.xp.retroactive;
    const rawXp = Math.min(safeCount * xpPerMessage, MAX_INT32);

    if (maxXp > 0 && rawXp > maxXp) {
        return { awardedXp: maxXp, capped: true };
    }

    return { awardedXp: rawXp, capped: false };
}

export async function getXpForUser(user: Pick<User, "id">) {
    return (await db.selectFrom("xp").selectAll().where("userId", "=", user.id).executeTakeFirst()) ?? { xp: 0 };
}

export function getRetroactiveXpClaim(user: Pick<User, "id">) {
    return db.selectFrom("xpRetroactiveClaims").selectAll().where("userId", "=", user.id).executeTakeFirst();
}

export async function addXpForUser(user: User, xp: number): Promise<number> {
    const result = await db
        .insertInto("xp")
        .values({
            userId: user.id,
            xp
        })
        .onConflict(oc =>
            oc.column("userId").doUpdateSet({
                xp: eb => eb("xp.xp", "+", xp)
            })
        )
        .returning("xp")
        .executeTakeFirstOrThrow();

    return result.xp;
}

export async function claimRetroactiveXp(
    user: Pick<User, "id">,
    messageCount: number,
    awardedXp: number
): Promise<{ claimed: true; totalXp: number } | { claimed: false }> {
    return db.transaction().execute(async trx => {
        const inserted = await trx
            .insertInto("xpRetroactiveClaims")
            .values({
                userId: user.id,
                messageCount,
                awardedXp
            })
            .onConflict(oc => oc.column("userId").doNothing())
            .returning("userId")
            .executeTakeFirst();

        if (!inserted) return { claimed: false };

        if (awardedXp <= 0) {
            const existing = await trx.selectFrom("xp").select("xp").where("userId", "=", user.id).executeTakeFirst();
            return { claimed: true, totalXp: existing?.xp ?? 0 };
        }

        const result = await trx
            .insertInto("xp")
            .values({
                userId: user.id,
                xp: awardedXp
            })
            .onConflict(oc =>
                oc.column("userId").doUpdateSet({
                    xp: eb => eb("xp.xp", "+", awardedXp)
                })
            )
            .returning("xp")
            .executeTakeFirstOrThrow();

        return { claimed: true, totalXp: result.xp };
    });
}

export async function syncXpRewardRoles(member: Member, currentLevel: number) {
    for (const [level, roleId] of Object.entries(Config.xp.rewards)) {
        const requiredLevel = Number(level);

        if (requiredLevel > currentLevel) break;
        if (member.roles.includes(roleId)) continue;

        await member.addRole(roleId, "level up!");
    }
}

const cooldowns = new Deduper(1 * Millis.MINUTE);

async function updateXpForMessage(msg: Message): Promise<number> {
    const gainedXp = getXpForMessage(msg);
    const currentXp = await addXpForUser(msg.author, gainedXp);
    const xpLevel = getLevelForXp(currentXp);
    return xpLevel;
}

Vaius.on("messageCreate", async msg => {
    if (!msg.inCachedGuildChannel()) return;
    if (msg.author.bot) return;
    if (!msg.channel.parentID || !Config.xp.eligibleCategories.includes(msg.channel.parentID)) return;
    if (!msg.content) return;
    if (cooldowns.getOrAdd(msg.author.id)) return;

    const currentLevel = await updateXpForMessage(msg);
    await syncXpRewardRoles(msg.member, currentLevel);
});
