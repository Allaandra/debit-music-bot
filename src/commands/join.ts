import { Guild, GuildMember, MessageFlags } from 'discord.js';
import { joinVoiceChannel } from '@discordjs/voice';
import { Command } from '../types';
import { prisma } from '../database';
import { PlayerManager } from '../services/PlayerService';
import { VoiceIdleManager } from '../services/VoiceIdleManager';

async function runJoin(guild: Guild, member: GuildMember | null, userId: string): Promise<string> {
    const voiceChannel = member?.voice.channel;
    if (!voiceChannel) {
        return '⚠️ Вы должны находиться в голосовом канале!';
    }

    const guildId = guild.id;
    try {
        const connection = joinVoiceChannel({
            channelId: voiceChannel.id,
            guildId,
            adapterCreator: guild.voiceAdapterCreator
        });

        const player = PlayerManager.getPlayer(guildId);
        player.connection = connection;

        await prisma.activeSession.upsert({
            where: { userId },
            update: { guildId, channelId: voiceChannel.id },
            create: { userId, guildId, channelId: voiceChannel.id }
        });

        VoiceIdleManager.checkGuildVoiceChannel(guild.client, guildId);
        return '✅ Бот успешно подключился к вашему каналу! Сессия привязана к веб-панели.';
    } catch (error) {
        console.error('Ошибка при входе в канал:', error);
        return 'Произошла системная ошибка при подключении.';
    }
}

export const command: Command = {
    name: '!join',
    slashName: 'join',
    description: 'Подключить бота в ваш голосовой канал и связать веб-панель',
    execute: async (message) => {
        if (!message.guild) return;
        const reply = await runJoin(message.guild, message.member, message.author.id);
        await message.reply(reply);
    },
    executeSlash: async (interaction) => {
        if (!interaction.guild) {
            await interaction.reply({ content: '⚠️ Команда доступна только на сервере.', flags: MessageFlags.Ephemeral });
            return;
        }
        const member =
            interaction.guild.members.cache.get(interaction.user.id) ??
            (await interaction.guild.members.fetch(interaction.user.id).catch(() => null));
        const reply = await runJoin(interaction.guild, member, interaction.user.id);
        await interaction.reply(reply);
    }
};
