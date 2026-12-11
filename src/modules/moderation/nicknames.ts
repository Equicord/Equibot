import { Member } from "oceanic.js";

import Config from "~/config";
import { silently } from "~/util/functions";

const HoistCharactersRegex = /^[!"#$%'+,.*-\s]+/;

export async function moderateNick(member: Member) {
    if (member.bot || !member.guild.permissionsOf(member.client.user.id).has("MANAGE_NICKNAMES")) return;

    const ignoredRoles = [Config.roles.mod, Config.roles.helper];
    if (member.roles.some(role => ignoredRoles.includes(role))) return;

    const name = member.displayName;
    const normalizedName =
        name
            .normalize("NFKC")
            .replace(HoistCharactersRegex, "")
            .replace(/[\u0300-\u036f\u0489]/g, "") // diacritics
            .replace(/[\u20df\u3099-\u309C]/g, "") // renders as a space and can be used for "empty" usernames
            .replace(/[\p{Script=Cuneiform}\p{Script=Egyptian_Hieroglyphs}]/gu, "")
            .replaceAll("﷽", "")
            .trim() ||
        member.username.replace(HoistCharactersRegex, "").trim() ||
        "unknown username";

    if (name !== normalizedName) silently(member.edit({ nick: normalizedName }));
}
