CREATE TABLE IF NOT EXISTS tickets (
    id          SERIAL PRIMARY KEY,
    "userId"    TEXT UNIQUE NOT NULL,
    "channelId" TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS stickyroles (
    id      TEXT NOT NULL PRIMARY KEY,
    roleids TEXT NOT NULL
);

ALTER TABLE stickyroles ALTER COLUMN roleids SET NOT NULL;

CREATE TABLE IF NOT EXISTS linkedgithubs (
    githubid  TEXT NOT NULL PRIMARY KEY,
    discordid TEXT NOT NULL
);

ALTER TABLE linkedgithubs ALTER COLUMN githubid SET NOT NULL;
ALTER TABLE linkedgithubs ALTER COLUMN discordid SET NOT NULL;

CREATE INDEX IF NOT EXISTS "discordIdIndex" ON linkedgithubs (discordid);

CREATE TABLE IF NOT EXISTS expressions (
    id           TEXT NOT NULL PRIMARY KEY,
    name         TEXT NOT NULL,
    "formatType" TEXT NOT NULL CHECK ("formatType" IN ('png', 'apng', 'gif', 'lottie'))
);

DO $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM information_schema.columns
        WHERE table_schema = current_schema()
            AND table_name = 'expressions'
            AND column_name = 'formattype'
    ) AND NOT EXISTS (
        SELECT 1
        FROM information_schema.columns
        WHERE table_schema = current_schema()
            AND table_name = 'expressions'
            AND column_name = 'formatType'
    ) THEN
        ALTER TABLE expressions RENAME COLUMN formattype TO "formatType";
    END IF;
END;
$$;

ALTER TABLE expressions ALTER COLUMN name SET NOT NULL;
ALTER TABLE expressions ALTER COLUMN "formatType" SET NOT NULL;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conrelid = 'expressions'::regclass
            AND conname = 'expressions_formatType_check'
    ) THEN
        ALTER TABLE expressions
            ADD CONSTRAINT "expressions_formatType_check"
            CHECK ("formatType" IN ('png', 'apng', 'gif', 'lottie'));
    END IF;
END;
$$;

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

CREATE TABLE IF NOT EXISTS "xpRetroactiveClaims" (
    "userId"       TEXT NOT NULL PRIMARY KEY,
    "messageCount" INTEGER NOT NULL,
    "awardedXp"    INTEGER NOT NULL,
    "claimedAt"    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS "autoResponses" (
    name           TEXT NOT NULL PRIMARY KEY,
    match          TEXT NOT NULL,
    response       TEXT NOT NULL,
    "contentTypes" TEXT NOT NULL CHECK ("contentTypes" IN ('all', 'images', 'text')),
    -- comma separated channel IDs
    "channelIds"   TEXT
);
