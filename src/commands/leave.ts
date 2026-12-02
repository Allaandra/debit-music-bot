import { Client, MessageFlags } from 'discord.js';
import { Command } from '../types';
import { PlayerManager } from '../services/PlayerService';
import { VoiceIdleManager } from '../services/VoiceIdleManager';
import { prisma } from '../database';

async function runLeave(client: Client, guildId: string): Promise<string> {
    try {
        VoiceIdleManager.clearTimer(guildId);

        const player = PlayerManager.getPlayer(guildId);
        player.onBotDisconnected();

        if (client.user?.id) {
            await prisma.activeSession.deleteMany({
                where: { userId: client.user.id }
            });
        }

        return '🛑 Бот отключился от голосового канала. Воспроизведение остановлено, а очередь очищена.';
    } catch (error) {
        console.error('Ошибка при отключении бота:', error);
        return 'Произошла системная ошибка при отключении.';
    }
}

export const command: Command = {
    name: '!leave',
    slashName: 'leave',
    description: 'Отключить бота, остановить воспроизведение и очистить очередь',
    execute: async (message) => {
        if (!message.guildId) return;
        const reply = await runLeave(message.client, message.guildId);
        await message.reply(reply);
    },
    executeSlash: async (interaction) => {
        if (!interaction.guildId) {
            await interaction.reply({ content: '⚠️ Команда доступна только на сервере.', flags: MessageFlags.Ephemeral });
            return;
        }
        const reply = await runLeave(interaction.client, interaction.guildId);
        await interaction.reply(reply);
    }
};
