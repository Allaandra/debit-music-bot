import { ChatInputCommandInteraction, Message } from 'discord.js';

export interface Command {
    name: string;
    slashName: string;
    description: string;
    execute: (message: Message) => Promise<void> | void;
    executeSlash: (interaction: ChatInputCommandInteraction) => Promise<void>;
}