/** Steamcord primes a chat persona before handing a call notification to Steam. */
export function steamcordNoticeAvatar(sender, store) {
    try {
        if (typeof sender !== "string" || !/^\d{17}$/.test(sender)) return;
        const account = Number(BigInt(sender) - 76561197960265728n);
        if (account < 0xde000000 || account > 0xde0fffff) return;
        const identity = {
            GetAccountID: () => account,
            ConvertTo64BitString: () => sender,
            BIsValid: () => true,
        };
        const persona = store?.GetFriendState(identity)?.m_persona;
        const image = new URL(persona?.avatar_url_full || persona?.avatar_url_medium || persona?.avatar_url_small);
        if (image.protocol === "https:" && !image.port && !image.username && !image.password &&
            ["cdn.discordapp.com", "media.discordapp.net"].includes(image.hostname) &&
            /^\/(?:embed\/)?avatars\//.test(image.pathname)) return image.href;
    } catch { /* The caller can be absent from the persona cache. */ }
}
