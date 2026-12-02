import { MessageFlags } from 'discord.js';
import { Command } from '../types';

function buildHelpReply(): string {
    return (
        `📜 **Команды TTRPG SoundBot** *(поддерживаются \`/\` и \`!\`)*:\n\n` +
        `• \`/join\` / \`!join\` — Подключить бота в ваш голосовой канал и связать сессию\n` +
        `• \`/leave\` / \`!leave\` — Остановить музыку/эффекты, отключить бота и очистить очередь\n` +
        `• \`/np\` / \`!np\` — Показать текущий играющий трек и прогресс воспроизведения\n` +
        `• \`/panel\` / \`!panel\` — Получить ссылку на веб-пульт ДМа\n` +
        `• \`/ping\` / \`!ping\` — Проверить задержку и сетевой пинг бота\n` +
        `• \`/help\` / \`!help\` — Показать эту справку\n\n` +
        `⏳ *Бот автоматически покидает голосовой канал, если в нём никого не остаётся.*`
    );
}

export const command: Command = {
    name: '!help',
    slashName: 'help',
    description: 'Показать список доступных команд бота',
    execute: async (message) => {
        await message.reply(buildHelpReply());
    },
    executeSlash: async (interaction) => {
        await interaction.reply({ content: buildHelpReply(), flags: MessageFlags.Ephemeral });
    }
};
