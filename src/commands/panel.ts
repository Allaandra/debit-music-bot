import { MessageFlags } from 'discord.js';
import { Command } from '../types';

function buildPanelReply(): string {
    const port = process.env.PORT || 3001;
    return (
        `🎛️ **Веб-пульт управления звуком:**\n` +
        `• Локальный адрес: http://localhost:${port}\n` +
        `*(Если бот запущен на удаленном сервере или в локальной сети, используйте его локальный IP или домен)*`
    );
}

export const command: Command = {
    name: '!panel',
    slashName: 'panel',
    description: 'Получить ссылку на веб-пульт управления звуком',
    execute: async (message) => {
        await message.reply(buildPanelReply());
    },
    executeSlash: async (interaction) => {
        await interaction.reply({ content: buildPanelReply(), flags: MessageFlags.Ephemeral });
    }
};
