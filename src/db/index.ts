import { Generated, Kysely, PostgresDialect } from "kysely";
import { Pool, types } from "pg";

export interface DB {
    stickyroles: {
        id: string;
        roleids: string;
    };

    linkedgithubs: {
        githubid: string;
        discordid: string;
    };

    tickets: {
        id: Generated<number>;
        userId: string;
        channelId: string;
    };

    expressions: {
        id: string;
        name: string;
        formatType: string;
    };

    expressionUses: {
        id: string;
        expressionType: string;
        usageType: string;
        userId: string;
        messageId: string;
    };

    userAvatarEmojis: {
        userId: string;
        emojiId: string;
        avatarHash: string;
    };

    xp: {
        userId: string;
        xp: number;
    };

    xpRetroactiveClaims: {
        userId: string;
        messageCount: number;
        awardedXp: number;
        claimedAt: Generated<Date>;
    };

    autoResponses: {
        name: string;
        match: string;
        response: string;
        contentTypes: string;
        channelIds: string | null;
    };
}

// count() and sum() return int8 and numeric, which pg parses as strings by default
types.setTypeParser(types.builtins.INT8, Number);
types.setTypeParser(types.builtins.NUMERIC, Number);

const pool = new Pool({
    connectionString: process.env.POSTGRES_URI
});

const dialect = new PostgresDialect({
    pool
});

export const db = new Kysely<DB>({
    dialect
});

export const enum ExpressionType {
    EMOJI = "emoji",
    STICKER = "sticker"
}

export const enum ExpressionUsageType {
    MESSAGE = "message",
    REACTION = "reaction"
}

export const enum ExpressionFormatType {
    PNG = "png",
    APNG = "apng",
    GIF = "gif",
    LOTTIE = "lottie"
}

export enum AutoResponseContentType {
    ALL = "all",
    TEXT = "text",
    IMAGES = "images"
}
