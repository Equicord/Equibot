CREATE TABLE IF NOT EXISTS tickets (
    id          SERIAL PRIMARY KEY,
    "userId"    TEXT UNIQUE NOT NULL,
    "channelId" TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS stickyroles (
    id      TEXT NOT NULL PRIMARY KEY,
    roleids TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS linkedgithubs (
    githubid  TEXT NOT NULL PRIMARY KEY,
    discordid TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS "discordIdIndex" ON linkedgithubs (discordid);

CREATE TABLE IF NOT EXISTS expressions (
    id           TEXT NOT NULL PRIMARY KEY,
    name         TEXT NOT NULL,
    "formatType" TEXT NOT NULL CHECK ("formatType" IN ('png', 'apng', 'gif', 'lottie'))
);

CREATE TABLE IF NOT EXISTS "expressionUses" (
    id               TEXT NOT NULL REFERENCES expressions (id),
    "expressionType" TEXT NOT NULL CHECK ("expressionType" IN ('emoji', 'sticker')),
    "usageType"      TEXT NOT NULL CHECK ("usageType" IN ('message', 'reaction')),
    "userId"         TEXT NOT NULL,
    "messageId"      TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS "expressionTypeIndex" ON "expressionUses" ("expressionType");
CREATE INDEX IF NOT EXISTS "expressionRankingIndex" ON "expressionUses" ("expressionType", "usageType", id, "userId");
CREATE INDEX IF NOT EXISTS "memberExpressionIndex" ON "expressionUses" ("userId", "expressionType", "usageType", id);

CREATE TABLE IF NOT EXISTS "userAvatarEmojis" (
    "userId"     TEXT NOT NULL PRIMARY KEY,
    "emojiId"    TEXT NOT NULL,
    "avatarHash" TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS xp (
    "userId" TEXT NOT NULL PRIMARY KEY,
    xp       INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS "xpRankingIndex" ON xp (xp DESC, "userId");

CREATE TABLE IF NOT EXISTS "autoResponses" (
    name           TEXT NOT NULL PRIMARY KEY,
    match          TEXT NOT NULL,
    response       TEXT NOT NULL,
    "contentTypes" TEXT NOT NULL CHECK ("contentTypes" IN ('all', 'images', 'text')),
    -- comma separated channel IDs
    "channelIds"   TEXT
);
