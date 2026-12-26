import { NextResponse } from 'next/server';
import { requireGuildManager } from '@/lib/guildAuth';

const BOT_API_URL = process.env.BOT_API_URL || 'http://bot:4000';

const settingsEnabled = (d) => Boolean(d?.settings?.enabled);
const hasItem = (key, test = () => true) => (d) => Array.isArray(d?.[key]) && d[key].some(test);

// Panel modülü -> [bot ucu, "aktif mi" kuralı]
const MODULES = {
  autorole: ['autorole', settingsEnabled],
  welcome: ['welcome', (d) => Boolean(d?.settings?.welcomeEnabled || d?.settings?.leaveEnabled)],
  autoresponder: ['autoresponder', hasItem('items', (x) => x.enabled)],
  'custom-commands': ['custom-commands', hasItem('commands', (x) => x.enabled)],
  modlog: ['modlog', settingsEnabled],
  register: ['register', settingsEnabled],
  clantag: ['clantag', settingsEnabled],
  buttonroles: ['buttonroles', hasItem('panels')],
  reactionroles: ['reactionroles', hasItem('panels')],
  captcha: ['captcha', settingsEnabled],
  tickets: ['tickets', settingsEnabled],
  guard: ['guard', settingsEnabled],
  economy: ['economy', settingsEnabled],
  schedules: ['schedules', hasItem('schedules', (x) => x.enabled)],
  levels: ['levels', settingsEnabled],
  tempvoice: ['tempvoice', settingsEnabled],
  invites: ['invites', settingsEnabled],
  media: ['media-channels', hasItem('items')],
  giveaways: ['giveaways', hasItem('giveaways', (x) => x.status === 'ACTIVE')],
  streams: ['streams', hasItem('items', (x) => x.enabled !== false)],
  birthdays: ['birthdays', settingsEnabled],
  warnings: ['warnings', settingsEnabled],
  minigames: ['minigames', (d) => Boolean(d?.settings?.wordEnabled || d?.settings?.bomEnabled)],
};

/** Tüm modüllerin açık/kapalı durumunu tek istekte döndürür. */
export async function GET(request, { params }) {
  const guildId = params?.id;
  const auth = await requireGuildManager(guildId);
  if (!auth.ok) return auth.response;

  const entries = await Promise.all(
    Object.entries(MODULES).map(async ([key, [endpoint, isActive]]) => {
      try {
        const res = await fetch(
          `${BOT_API_URL}/api/${endpoint}?guildId=${encodeURIComponent(guildId)}`,
          { headers: auth.headers, cache: 'no-store', signal: AbortSignal.timeout(8000) }
        );
        return [key, res.ok ? isActive(await res.json()) : false];
      } catch {
        return [key, false];
      }
    })
  );

  return NextResponse.json({ statuses: Object.fromEntries(entries) });
}
