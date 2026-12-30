import crypto from 'node:crypto';
import type { GameId, SiteStatsDto } from '@vinodam/shared-types';
import type { DataStore, SiteDayRecord } from '../db/store.js';

const NOW_MS = 5 * 60_000;
const DAY_MS = 24 * 3600_000;
const BOTS = /bot|crawl|spider|slurp|preview|monitor|lighthouse|headless|curl|wget|python|axios|node-fetch/i;
/** The site's days run by India's clock, where most of its players are */
export const indiaDayOf = (t: number): string => new Date(t + 5.5 * 3600_000).toISOString().slice(0, 10);

export interface Visit { kind: 'view' | 'play'; page?: string; game?: GameId; device: 'phone' | 'tablet' | 'computer'; first: boolean }

/**
 * Counts visits without knowing who made them. An address and browser are mixed with a random value that is thrown
 * away with the day, and only the result is kept, for two days, to tell a second visit from a first one.
 */
export class SiteStatsService {
  private salt: { day: string; value: string } | null = null;
  private readonly lately = new Map<string, number>();
  private cache: { days: number; at: number; stats: SiteStatsDto } | null = null;

  constructor(private readonly store: DataStore, private readonly countRobots = false) {}

  private async key(day: string, ip: string, agent: string): Promise<string> {
    if (this.salt?.day !== day) this.salt = { day, value: await this.store.daySalt(day, crypto.randomBytes(24).toString('hex')) };
    return crypto.createHash('sha256').update(`${day}|${this.salt.value}|${ip}|${agent}`).digest('base64url').slice(0, 32);
  }

  async record(visit: Visit, ip: string, agent: string, now = Date.now()): Promise<void> {
    if (!agent || (BOTS.test(agent) && !this.countRobots)) return;
    const day = indiaDayOf(now);
    const key = await this.key(day, ip, agent);
    this.lately.set(key, now);
    if (this.lately.size > 5000) this.sweep(now);
    if (visit.kind === 'play') {
      if (visit.game) await this.store.addSiteCount(day, { plays: 1, game: visit.game });
      return;
    }
    const fresh = await this.store.markVisitor(key);
    await this.store.addSiteCount(day, { views: 1, visitors: fresh ? 1 : 0, page: visit.page ?? 'other', ...(fresh ? { device: visit.device } : {}) });
  }

  private sweep(now: number): void {
    for (const [k, t] of this.lately) if (now - t > NOW_MS) this.lately.delete(k);
  }

  async read(days: number, now = Date.now()): Promise<SiteStatsDto> {
    this.sweep(now);
    if (this.cache && this.cache.days === days && now - this.cache.at < 20_000) return { ...this.cache.stats, now: this.lately.size };
    const names = Array.from({ length: days }, (_, i) => indiaDayOf(now - (days - 1 - i) * DAY_MS));
    const [found, players] = await Promise.all([this.store.listSiteDays([...names, 'total']), this.store.countUsers()]);
    const byDay = new Map(found.map((d) => [d.day, d]));
    const total = byDay.get('total');
    const sum = (pick: (d: SiteDayRecord) => Record<string, number>) => {
      const out: Record<string, number> = {};
      for (const n of names) for (const [k, v] of Object.entries(byDay.has(n) ? pick(byDay.get(n)!) : {})) out[k] = (out[k] ?? 0) + v;
      return out;
    };
    const ranked = (o: Record<string, number>, max: number) => Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, max);
    const devices = sum((d) => d.devices);
    const stats: SiteStatsDto = {
      days: names.map((day) => ({ day, views: byDay.get(day)?.views ?? 0, visitors: byDay.get(day)?.visitors ?? 0, plays: byDay.get(day)?.plays ?? 0 })),
      total: { since: total?.since ?? names[names.length - 1]!, views: total?.views ?? 0, visitors: total?.visitors ?? 0, plays: total?.plays ?? 0 },
      pages: ranked(sum((d) => d.pages), 10).map(([page, views]) => ({ page, views })),
      games: ranked(sum((d) => d.games), 12).map(([gameId, plays]) => ({ gameId: gameId as GameId, plays })),
      devices: { phone: devices.phone ?? 0, tablet: devices.tablet ?? 0, computer: devices.computer ?? 0 },
      players,
      now: this.lately.size,
    };
    this.cache = { days, at: now, stats };
    return stats;
  }
}
