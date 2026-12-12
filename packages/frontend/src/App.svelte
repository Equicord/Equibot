<script lang="ts">
    const mascot = "https://equicord.org/assets/favicon.png";

    import BotStats from "./BotStats.svelte";
    import Leaderboard from "./Leaderboard.svelte";
    import { boards } from "./navigation";

    const path = location.pathname.slice(1);
    const isHome = path === "";
    const board = Object.hasOwn(boards, path) ? (path as keyof typeof boards) : "xp";
    const linkResult = document.querySelector<HTMLTemplateElement>("#link-result");
    const isLink = Boolean(linkResult) || path === "github/callback";
    const linked = linkResult?.dataset.status === "200";
    const isStats = path === "stats";
    const title = {
        "": "Equibot",
        stats: "Bot stats",
        ...boards
    }[path];
    const pageTitle = isLink ? "GitHub account linking" : title;
</script>

<svelte:head>
    <title>{isHome ? "Equibot" : `${pageTitle} | Equibot`}</title>
</svelte:head>

<header>
    <nav class="wrap site-nav" aria-label="Main navigation">
        <a class="brand" href="/" aria-label="Equibot home">
            <img src={mascot} alt="" width="34" height="34" />
            Equibot
        </a>
        <div class="nav-links">
            <a href="/" aria-current={isHome ? "page" : undefined}>Home</a>
            <a href="/xp" aria-current={Object.hasOwn(boards, path) ? "page" : undefined}>Leaderboards</a>
            <a href="/stats" aria-current={isStats ? "page" : undefined}>Bot stats</a>
        </div>
    </nav>
</header>

<main class="wrap">
    {#if isLink}
        <h1>GitHub account linking</h1>
        <section class="panel result">
            <h2>{linked ? "Account linked" : "Couldn't complete linking"}</h2>
            <p>{linkResult?.content.textContent ?? "Open the authorization link Equibot sent you in Discord."}</p>
        </section>
    {:else if isStats}
        <h1>Bot stats</h1>
        <BotStats />
    {:else}
        {#if isHome}
            <div class="intro">
                <img src={mascot} alt="" width="76" height="76" />
                <div>
                    <h1>Equibot</h1>
                    <p>
                        The community bot for the <a href="https://equicord.org/discord">Equicord Discord server</a>
                    </p>
                </div>
            </div>
        {:else}
            <h1>Server leaderboards</h1>
        {/if}
        <Leaderboard {board} />
    {/if}
</main>

<footer>
    <div class="wrap">
        <a href="/source">Source code</a>
        <a href="https://equicord.org">Equicord</a>
    </div>
</footer>

<style>
    .wrap {
        width: 60%;
        max-width: 64rem;
        margin-inline: auto;
    }
    header {
        position: sticky;
        top: 0;
        z-index: 1;
        background: rgb(10 10 10 / 80%);
        backdrop-filter: blur(12px);
        border-bottom: 1px solid var(--surface);
    }
    footer {
        border-top: 1px solid var(--surface);
    }
    footer a {
        color: var(--muted);
        text-decoration: none;
    }
    footer a:hover {
        color: var(--heading);
        text-decoration: none;
    }
    .site-nav,
    .nav-links,
    .brand,
    .intro,
    footer .wrap {
        display: flex;
        align-items: center;
    }
    .site-nav {
        min-height: 4.25rem;
        justify-content: space-between;
        gap: 1rem;
    }
    .brand {
        gap: 0.55rem;
        font-size: 1.3rem;
        font-weight: 700;
        color: var(--heading);
        text-decoration: none;
    }
    .brand img,
    .intro img {
        object-fit: contain;
    }
    .nav-links {
        gap: 1.2rem;
    }
    .nav-links a {
        color: var(--muted);
        font-weight: 500;
        text-decoration: none;
    }
    .brand:hover,
    .nav-links a:hover,
    .nav-links a[aria-current] {
        color: var(--heading);
        text-decoration: none;
    }
    main {
        flex: 1;
        padding-block: 2.5rem 4rem;
    }
    .intro {
        gap: 1.2rem;
        margin-bottom: 2.5rem;
    }
    .intro h1 {
        margin-bottom: 0.3rem;
    }
    .result p {
        white-space: pre-line;
        overflow-wrap: anywhere;
    }
    footer .wrap {
        gap: 1.2rem;
        min-height: 3.5rem;
        font-size: 0.9rem;
    }

    @media (max-width: 1200px) {
        .wrap {
            width: 90%;
        }
    }

    @media (max-width: 520px) {
        .site-nav {
            display: grid;
            justify-content: stretch;
            gap: 0.25rem;
            padding-top: 0.45rem;
        }
        .brand {
            width: fit-content;
            min-height: 44px;
        }
        .nav-links {
            justify-content: space-between;
            gap: 0.5rem;
        }
        .nav-links a {
            display: grid;
            place-items: center;
            min-height: 44px;
            padding-inline: 0.5rem;
        }
        main {
            padding-top: 1.5rem;
        }
        .intro img {
            width: 3.5rem;
            height: 3.5rem;
        }
    }
</style>
