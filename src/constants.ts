import { mkdirSync } from "fs";
import { join } from "path";

import { makeConstants } from "~/util/objects";

import Config from "./config";

export const EQUICORD_SITE = "https://equicord.org";
export const IGNORE_BADGES = ["Equicord Translator", "Equicord Founder (real trust)"];
export const ASSET_DIR = join(__dirname, "..", "assets");
export const DATA_DIR = join(__dirname, "..", "data");
mkdirSync(DATA_DIR, { recursive: true });

export const PROD = Config.mode === "production";

export const SUPPORT_ALLOWED_CHANNELS = [Config.channels.support, ...Config.channels.supportAllowedChannels];

export const REGULAR_ROLES = [Config.roles.regular];

export const ADMIN_ROLES = [Config.roles.admin].filter(Boolean);
export const TEAM_ROLES = [Config.roles.admin, Config.roles.team].filter(Boolean);
export const MOD_ROLES = [...TEAM_ROLES, Config.roles.mod].filter(Boolean);
export const STAFF_ROLES = [...MOD_ROLES, Config.roles.helper].filter(Boolean);

export const MANAGEABLE_ROLES = [
    Config.roles.donor,
    Config.roles.regular,
    Config.roles.vip,
    Config.roles.fileWhitelist,
    Config.roles.contributor,
    Config.roles.vencordContrib,
    Config.roles.pkgMaintainers,
    Config.roles.distributors,
    Config.roles.artists,
    Config.roles.bugHunter,
    ...Config.roles.manageableRoles
];

export const enum Seconds {
    SECOND = 1,
    MINUTE = 60,
    HOUR = 60 * 60,
    DAY = 24 * 60 * 60,
    WEEK = 7 * 24 * 60 * 60
}

export const enum Millis {
    SECOND = 1000,
    MINUTE = 60 * 1000,
    HOUR = 60 * 60 * 1000,
    DAY = 24 * 60 * 60 * 1000,
    WEEK = 7 * 24 * 60 * 60 * 1000
}

export const enum Bytes {
    KB = 1024,
    MB = 1024 * 1024
}

export const Emoji = makeConstants({
    X: "❌",
    CheckMark: "✅",
    QuestionMark: "❓",
    Anger: "💢",
    TrashCan: "🗑️",
    Hammer: "🔨",
    Boot: "👢",

    GreenDot: "🟢",
    RedDot: "🔴",

    DoubleLeft: "⏪",
    Left: "◀️",
    InputNumbers: "🔢",
    Right: "▶️",
    DoubleRight: "⏩",

    Claim: "🛄",

    SeeNoEvil: "🙈",
    Owl: "🦉",

    Die: "🎲",
    Coin: "🪙",
    Earth: "🌍"
});

export const ZWSP = "\u200B";

export const Colors = makeConstants({
    Pink: 0xffb3ba,
    Green: 0xbaffc9,
    Red: 0xff6961,
    Banana: 0xffffba
});
