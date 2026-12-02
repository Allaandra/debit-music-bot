import { Client } from 'discord.js';
import { prisma } from '../database';
import { PlayerManager } from './PlayerService';

function getAutoLeaveMinutes(): number {
    const raw = process.env.AUTO_LEAVE_MINUTES;
    if (raw === undefined || raw.trim() === '') return 5;
    const parsed = Number(raw);
    if (!Number.isFinite(parsed)) return 5;
    return parsed <= 0 ? 0 : parsed;
}

/**
 * Monitors Discord voice channels where the bot is connected and automatically
 * disconnects after a configurable timeout once zero human users remain.
 */
class VoiceIdleManagerClass {
    private timers = new Map<string, ReturnType<typeof setTimeout>>();

    clearTimer(guildId: string): void {
        const existing = this.timers.get(guildId);
        if (existing) {
            clearTimeout(existing);
            this.timers.delete(guildId);
        }
    }

    clearAll(): void {
        for (const timer of this.timers.values()) {
            clearTimeout(timer);
        }
        this.timers.clear();
    }

    checkGuildVoiceChannel(client: Client, guildId: string): void {
        const minutes = getAutoLeaveMinutes();
        if (minutes <= 0) {
            this.clearTimer(guildId);
            return;
        }

        const guild = client.guilds.cache.get(guildId);
        const botChannel = guild?.members.me?.voice.channel;

        if (!botChannel) {
            this.clearTimer(guildId);
            return;
        }

        const humanCount = botChannel.members.filter((m) => !m.user.bot).size;
        if (humanCount > 0) {
            if (this.timers.has(guildId)) {
                console.log(`[AutoLeave] Участник вернулся в "${botChannel.name}" — таймер отключения отменён.`);
            }
            this.clearTimer(guildId);
            return;
        }

        if (this.timers.has(guildId)) return;

        const timeoutMs = Math.round(minutes * 60_000);
        console.log(`[AutoLeave] Канал "${botChannel.name}" пуст — автоотключение через ${minutes} мин.`);

        const timer = setTimeout(async () => {
            this.timers.delete(guildId);
            try {
                const currentGuild = client.guilds.cache.get(guildId);
                const currentChannel = currentGuild?.members.me?.voice.channel;
                if (!currentChannel) return;

                const currentHumans = currentChannel.members.filter((m) => !m.user.bot).size;
                if (currentHumans > 0) return;

                console.log(`[AutoLeave] Отключение из пустого канала "${currentChannel.name}" после ${minutes} мин простоя.`);
                const player = PlayerManager.getPlayer(guildId);
                player.onBotDisconnected();

                if (client.user?.id) {
                    await prisma.activeSession.deleteMany({
                        where: { userId: client.user.id }
                    });
                }
            } catch (err) {
                console.error(`[AutoLeave] Ошибка при автоотключении в гильдии ${guildId}:`, err);
            }
        }, timeoutMs);

        this.timers.set(guildId, timer);
    }
}

export const VoiceIdleManager = new VoiceIdleManagerClass();
