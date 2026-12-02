import { Client, REST, Routes, SlashCommandBuilder } from 'discord.js';

function buildSlashPayload(client: Client) {
    return Array.from(client.commands.values()).map((cmd) =>
        new SlashCommandBuilder()
            .setName(cmd.slashName)
            .setDescription(cmd.description)
            .toJSON()
    );
}

/**
 * Registers guild-scoped slash commands so updates appear immediately in Discord.
 */
export async function registerSlashCommandsForGuild(client: Client, guildId: string): Promise<boolean> {
    const token = process.env.DISCORD_TOKEN;
    const appId = client.application?.id || client.user?.id;
    if (!token || !appId) return false;

    try {
        const rest = new REST({ version: '10' }).setToken(token);
        const body = buildSlashPayload(client);
        await rest.put(Routes.applicationGuildCommands(appId, guildId), { body });
        return true;
    } catch (err: any) {
        console.error(`[Slash] Ошибка регистрации команд для гильдии ${guildId}:`, err?.message || err);
        return false;
    }
}

export async function registerSlashCommandsAllGuilds(client: Client): Promise<void> {
    const guildIds = Array.from(client.guilds.cache.keys());
    if (guildIds.length === 0) return;

    const results = await Promise.allSettled(
        guildIds.map((guildId) => registerSlashCommandsForGuild(client, guildId))
    );
    const okCount = results.filter((r) => r.status === 'fulfilled' && r.value).length;
    console.log(`[Slash] Зарегистрировано ${client.commands.size} слэш-команд на ${okCount}/${guildIds.length} серверах.`);
}
