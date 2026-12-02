import { MessageFlags } from 'discord.js';
import { Command } from '../types';
import { PlayerManager } from '../services/PlayerService';

function formatSeconds(secs: number): string {
    const m = Math.floor(secs / 60);
    const s = Math.floor(secs % 60);
    return `${m}:${s < 10 ? '0' : ''}${s}`;
}

function createProgressBar(current: number, total: number, size: number = 15): string {
    if (total <= 0) return '🔘' + '▬'.repeat(size - 1);
    const progress = Math.min(Math.max(current / total, 0), 1);
    const progressIndex = Math.round(progress * (size - 1));
    return '▬'.repeat(progressIndex) + '🔘' + '▬'.repeat(size - 1 - progressIndex);
}

function buildNowPlayingReply(guildId: string): string {
    const player = PlayerManager.getPlayer(guildId);
    const status = player.getStatus();

    if (!status.currentTrack || (!status.isPlaying && !status.isPaused)) {
        return '🔇 Сейчас ничего не воспроизводится.';
    }

    const track = status.currentTrack;
    const elapsed = status.elapsed;
    const duration = track.duration || 0;
    const bar = createProgressBar(elapsed, duration);
    const stateIcon = status.isPaused ? '⏸️ [Пауза]' : '▶️ [Играет]';

    return (
        `🎵 **Сейчас играет:**\n` +
        `**${track.title}**\n` +
        `Исполнитель: *${track.artist || 'Неизвестно'}*\n` +
        `Статус: ${stateIcon}\n\n` +
        `\`${formatSeconds(elapsed)}\` ${bar} \`${duration > 0 ? formatSeconds(duration) : '∞'}\``
    );
}

export const command: Command = {
    name: '!np',
    slashName: 'np',
    description: 'Показать текущий играющий трек и прогресс воспроизведения',
    execute: async (message) => {
        if (!message.guildId) return;
        await message.reply(buildNowPlayingReply(message.guildId));
    },
    executeSlash: async (interaction) => {
        if (!interaction.guildId) {
            await interaction.reply({ content: '⚠️ Команда доступна только на сервере.', flags: MessageFlags.Ephemeral });
            return;
        }
        await interaction.reply(buildNowPlayingReply(interaction.guildId));
    }
};
