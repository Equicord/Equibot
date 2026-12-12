import { ActivityTypes } from "oceanic.js";

import { BotState } from "~/db/botState";
import { Vaius } from "~/Vaius";

export async function setBotStatus(status: string) {
    await Vaius.editStatus("online", [{ name: status, type: ActivityTypes.GAME }]);
    BotState.status = status;
}
