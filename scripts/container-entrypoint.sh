#!/bin/sh
set -e

node -e '
const fs = require("fs");
const { Pool } = require("pg");
const pool = new Pool({ connectionString: process.env.POSTGRES_URI });

(async () => {
    try {
        await pool.query(fs.readFileSync("sql/create.sql", "utf8"));
    } finally {
        await pool.end();
    }
})().catch(error => {
    console.error(error);
    process.exitCode = 1;
});
'

exec node --enable-source-maps .
