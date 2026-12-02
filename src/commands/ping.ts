import { Command } from '../types';

function buildPingReply(wsPing: number, latency: number): string {
    return (
        `🏓 **Понг!**\n` +
        `• Задержка ответа: \`${Math.max(0, latency)} ms\`\n` +
        `• Discord WebSocket: \`${wsPing >= 0 ? wsPing : 0} ms\``
    );
}

export const command: Command = {
    name: '!ping',
    slashName: 'ping',
    description: 'Проверить задержку и сетевой пинг бота',
    execute: async (message) => {
        const wsPing = Math.round(message.client.ws.ping);
        const latency = Date.now() - message.createdTimestamp;
        await message.reply(buildPingReply(wsPing, latency));
    },
    executeSlash: async (interaction) => {
        const wsPing = Math.round(interaction.client.ws.ping);
        const latency = Date.now() - interaction.createdTimestamp;
        await interaction.reply(buildPingReply(wsPing, latency));
    }
};
