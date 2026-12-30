import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createServerBundle } from '../../apps/server/src/index.js';
import { loadEnv } from '../../apps/server/src/config/env.js';
import { MemoryDataStore } from '../../apps/server/src/db/store.js';
import { AccountService } from '../../apps/server/src/services/accountService.js';
import type { RoomService } from '../../apps/server/src/services/roomService.js';
import type { AdminGameDto, AdminHealthDto, AdminLogDto, AdminMessageDto, AdminOverviewDto, AdminPlayerDetailDto, AdminPlayerListDto, AdminRoomDto, ProfileDto } from '../../packages/shared-types/src/index.js';

const PASSWORD = 'correct-horse-9';
const run = Date.now().toString(36).slice(-6);
const stores = [['memory', { STORAGE_MODE: 'memory' }], ...(process.env.TEST_MONGODB_URI ? [['mongo', { STORAGE_MODE: 'mongo', MONGODB_URI: process.env.TEST_MONGODB_URI }]] : [])] as Array<[string, Record<string, string>]>;

describe.each(stores)('admin (%s)', (_mode, storage) => {
  let bundle: Awaited<ReturnType<typeof createServerBundle>>;
  let base = '';
  const boss = `boss_${run}`;
  const player = `asha_${run}`;
  const tokens: Record<string, string> = {};
  let key = '';
  const call = async <T = Record<string, unknown>>(method: string, path: string, who?: string, body?: unknown, adminKey?: string) => {
    const res = await fetch(`${base}/api/v1${path}`, { method, headers: { 'Content-Type': 'application/json', ...(who ? { Authorization: `Bearer ${tokens[who]}` } : {}), ...(adminKey ? { 'X-Admin-Key': adminKey } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) });
    const text = await res.text();
    const json = JSON.parse(text) as { data: T; error?: { code: string } };
    return { status: res.status, data: json.data, code: json.error?.code, text };
  };
  const admin = <T>(method: string, path: string, body?: unknown) => call<T>(method, `/admin${path}`, boss, body, key);

  beforeAll(async () => {
    bundle = await createServerBundle({ env: loadEnv({ NODE_ENV: 'test', PORT: '0', LOG_LEVEL: 'silent', RATE_LIMIT_MAX_REQUESTS: '5000', ADMIN_USERNAMES: ` ${boss.toUpperCase()} , nobody_${run}`, ...storage }) });
    await new Promise<void>((done) => bundle.httpServer.listen(0, '127.0.0.1', done));
    base = `http://127.0.0.1:${(bundle.httpServer.address() as { port: number }).port}`;
    for (const username of [boss, player]) {
      const made = await call<{ token: string; profile: ProfileDto }>('POST', '/auth/register', undefined, { username, password: PASSWORD, displayName: username === boss ? 'Boss' : 'Asha', avatarId: 'sakura-idol' });
      tokens[username] = made.data.token;
      expect(made.data.profile.isAdmin).toBe(username === boss ? true : undefined);
    }
    const at = Date.now();
    const play = (k: number, gameId: string, more = {}) => ({ id: `admin-${run}-${k}`, gameId, kind: 'win', mode: 'solo', variant: 'Medium', durationMs: 60_000, playedAt: new Date(at - k * 120_000).toISOString(), ...more });
    await call('POST', '/me/plays', player, { tzOffset: -330, plays: [play(1, 'chess'), play(2, 'crowns', { variant: 'Daily', score: { value: 60_000, label: '1:00.0', better: 'low' } })] });
  });
  afterAll(async () => { await bundle?.shutdown(); });

  const paths = ['/overview', '/health', '/players', `/players/${player}`, '/rooms', '/games', '/messages', '/log'];

  it('is shut to everybody without all three: a session, a place on the list, the password again', async () => {
    const forged = 'x'.repeat(43);
    for (const p of paths) {
      expect((await call('GET', `/admin${p}`)).status, p).toBe(401);
      expect((await call('GET', `/admin${p}`, player)).status, p).toBe(401);
      expect((await call('GET', `/admin${p}`, boss)).code, p).toBe('ADMIN_LOCKED');
      expect((await call('GET', `/admin${p}`, boss, undefined, forged)).code, p).toBe('ADMIN_LOCKED');
    }
    expect((await call('POST', '/admin/enter', undefined, { password: PASSWORD })).status).toBe(401);
    expect((await call('POST', '/admin/enter', player, { password: PASSWORD })).code).toBe('NOT_ADMIN');
    expect((await call('POST', '/admin/enter', boss, { password: 'wrong-horse-9' })).code).toBe('INVALID_CREDENTIALS');
    expect((await call('POST', '/admin/login', undefined, { email: 'admin@vinodamtime.local', password: PASSWORD })).status).toBe(401);
    for (const [m, p] of [['PATCH', `/players/${player}`], ['POST', `/players/${player}/delete`], ['POST', `/players/${player}/sign-out`], ['PATCH', '/games/ludo'], ['POST', '/rooms/ABC234/close']] as const) {
      expect((await call(m, `/admin${p}`, player, { confirm: player, showOnRanks: false, enabled: false })).status, p).toBe(401);
    }
    const opened = await call<{ key: string }>('POST', '/admin/enter', boss, { password: PASSWORD });
    expect(opened.status).toBe(200);
    key = opened.data.key;
    // The key alone is worth nothing in somebody else's hands
    expect((await call('GET', '/admin/overview', player, undefined, key)).status).toBe(403);
    expect((await call('GET', '/admin/overview', undefined, undefined, key)).status).toBe(401);
  });

  it('counts people, games and days', async () => {
    const { data } = await admin<AdminOverviewDto>('GET', '/overview?days=7');
    expect(data.days).toHaveLength(7);
    expect(data.players.total).toBeGreaterThanOrEqual(2);
    expect(data.players.newWeek).toBeGreaterThanOrEqual(2);
    expect(data.players.activeWeek).toBeGreaterThanOrEqual(1);
    expect(data.days.reduce((s, d) => s + d.signups, 0)).toBe(data.players.newWeek);
    expect(data.finished.total).toBe(data.days.reduce((s, d) => s + d.plays, 0));
    expect(data.finished.byGame.find((g) => g.gameId === 'chess')!.plays).toBeGreaterThanOrEqual(1);
    expect(data.now.signedIn).toBeGreaterThanOrEqual(2);
    const health = (await admin<AdminHealthDto>('GET', '/health')).data;
    expect(health).toMatchObject({ storage: storage.STORAGE_MODE, ledgerIssues: 0 });
    expect(health.collections.find((c) => c.name === 'Players')!.count).toBeGreaterThanOrEqual(2);
    const games = (await admin<AdminGameDto[]>('GET', '/games')).data;
    expect(games.find((g) => g.gameId === 'crowns')).toMatchObject({ online: false, enabled: true });
    expect(games.find((g) => g.gameId === 'crowns')!.finished).toBeGreaterThanOrEqual(1);
  });

  it('finds players in any order, and reads what is typed as plain text', async () => {
    const list = async (q: string) => (await admin<AdminPlayerListDto>('GET', `/players?${q}`)).data;
    expect((await list(`q=${player.toUpperCase()}`)).rows.map((r) => r.username)).toEqual([player]);
    expect((await list('q=.*')).total).toBe(0);
    expect((await list('q=%5B')).total).toBe(0);
    for (const sort of ['joined', 'seen', 'xp', 'plays', 'time', 'streak', 'rating', 'name']) {
      const names = (await list(`q=${run}&sort=${sort}`)).rows.map((r) => r.username);
      expect(names, sort).toHaveLength(2);
      if (['seen', 'xp', 'plays', 'time', 'streak', 'rating', 'name'].includes(sort)) expect(names[0], sort).toBe(player);
    }
    const first = await list(`q=${run}&sort=name&limit=1`);
    expect([first.total, first.rows.length]).toEqual([2, 1]);
    expect((await list(`q=${run}&sort=name&limit=1&skip=1`)).rows[0]!.username).toBe(boss);
    expect((await list(`q=${player}`)).rows[0]).toMatchObject({ plays: 2, puzzles: 1, dailyStreak: 1 });
    expect((await admin('GET', '/players?sort=passwordHash')).status).toBe(400);
  });

  it('never sends a password, a recovery code or a session key', async () => {
    for (const p of paths) {
      const { text } = await admin('GET', p);
      expect(text, p).not.toMatch(/hash|recovery|token|scrypt|nonce|genericState|sequence/i);
      for (const t of Object.values(tokens)) expect(text).not.toContain(t);
    }
  });

  it('hides, renames, signs out and deletes, and writes it all down', async () => {
    const one = `/players/${player}`;
    expect((await admin<AdminPlayerDetailDto>('PATCH', one, { showOnRanks: false })).data.player.showOnRanks).toBe(false);
    expect((await call('GET', `/players/${player}`)).status).toBe(404);
    expect((await admin<AdminPlayerDetailDto>('PATCH', one, { displayName: 'Asha B' })).data.player.displayName).toBe('Asha B');
    expect((await admin('PATCH', one, {})).status).toBe(400);
    expect((await admin<AdminPlayerDetailDto>('GET', one)).data).toMatchObject({ sessions: [{}], plays: [{ gameId: 'chess' }, { gameId: 'crowns' }] });
    expect((await call('GET', '/me', player)).status).toBe(200);
    await admin('POST', `${one}/sign-out`);
    expect((await call('GET', '/me', player)).status).toBe(401);
    expect((await admin('POST', `${one}/delete`, { confirm: 'somebody' })).code).toBe('NOT_CONFIRMED');
    expect((await admin('POST', `/players/${boss}/delete`, { confirm: boss })).code).toBe('IS_ADMIN');
    expect((await admin('POST', `${one}/delete`, { confirm: player })).status).toBe(200);
    expect((await admin('GET', one)).status).toBe(404);
    const log = (await admin<AdminLogDto[]>('GET', '/log')).data.filter((l) => l.adminId === boss).map((l) => l.action);
    expect(log.slice(0, 4).sort()).toEqual(['CHANGE_PLAYER', 'CHANGE_PLAYER', 'DELETE_PLAYER', 'SIGN_OUT_PLAYER']);
    expect(log).toContain('ENTER');
  });

  it('closes rooms and games, and keeps messages in order', async () => {
    const room = await call<{ roomCode: string }>('POST', '/rooms', boss, { name: 'Test room', mode: 'party', maxPlayers: 4, selectedGameId: 'ludo' });
    const code = room.data.roomCode;
    const open = async () => (await admin<{ rooms: AdminRoomDto[] }>('GET', '/rooms')).data.rooms.find((r) => r.roomCode === code);
    expect(await open()).toMatchObject({ name: 'Test room', gameId: 'ludo', players: [{ nickname: 'Boss', isHost: true }] });
    expect((await admin('POST', `/rooms/${code}/close`)).status).toBe(200);
    expect(await open()).toBeUndefined();
    expect((await admin('POST', `/rooms/${code}/close`)).status).toBe(404);

    await admin('PATCH', '/games/ludo', { enabled: false });
    expect((await admin<AdminGameDto[]>('GET', '/games')).data.find((g) => g.gameId === 'ludo')!.enabled).toBe(false);
    await admin('PATCH', '/games/ludo', { enabled: true });

    const text = `Please add marbles ${run}`;
    await call('POST', '/feedback', undefined, { category: 'suggestion', message: text });
    const found = async () => (await admin<AdminMessageDto[]>('GET', '/messages')).data.find((m) => m.message === text)!;
    expect((await found()).status).toBe('new');
    await admin('PATCH', `/messages/${(await found()).reportId}`, { status: 'resolved' });
    expect((await found()).status).toBe('resolved');
  });

  it('shuts at once when the name leaves the list', async () => {
    (bundle.env.adminUsernames as Set<string>).delete(boss);
    expect((await admin('GET', '/overview')).status).toBe(403);
    expect((await call<ProfileDto>('GET', '/me', boss)).data.isAdmin).toBeUndefined();
  });
});

it('always has the owner on the list, whatever else is set', () => {
  for (const ADMIN_USERNAMES of ['', 'somebody']) expect(loadEnv({ NODE_ENV: 'test', ADMIN_USERNAMES }).adminUsernames.has('usernamechandu')).toBe(true);
  expect(loadEnv({ NODE_ENV: 'test', ADMIN_USERNAMES: '' }).adminUsernames.size).toBe(1);
});

it('lets nobody sign up under a name from the admin list in production', async () => {
  const service = new AccountService(new MemoryDataStore(), {} as RoomService, new Set(['owner']), true);
  await expect(service.register(null, { username: 'owner', password: PASSWORD, displayName: 'X', avatarId: 'sakura-idol', showOnRanks: true })).rejects.toMatchObject({ code: 'USERNAME_TAKEN' });
});
