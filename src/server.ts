import { join } from "path";

import fastifyStatic from "@fastify/static";
import Fastify from "fastify";

import Config from "./config";
import { PROD } from "./constants";
import { registerFrontend } from "./http/frontend";
import { registerStats } from "./http/stats";

const { enabled, port } = Config.httpServer;
const host = process.env.HTTP_HOST ?? "127.0.0.1";

export const fastify = Fastify({
    logger: !PROD && {
        transport: {
            target: "pino-pretty"
        }
    }
});

if (enabled) {
    fastify.register(registerFrontend);
    fastify.register(registerStats, { prefix: "/api" });

    fastify.register(fastifyStatic, {
        root: join(__dirname, "..", "public"),
        prefix: "/public/"
    });

    fastify.get("/health", () => ({ ok: true }));

    // defer listen to allow for fastify plugins to be registered before starting the server
    setImmediate(() => {
        fastify.listen({ port, host }, err => {
            if (err) {
                fastify.log.error(err);
                process.exit(1);
            }
        });
    });
}
