import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createServerBundle } from '../../apps/server/src/index.js';
import { loadEnv } from '../../apps/server/src/config/env.js';
import { createVinodamSocket, type VinodamSocket } from '../../packages/multiplayer/src/index.js';
import type { ApiResponse, GenericGameStateDto, LeaderboardDto, PlayDto, PlayerSessionDto, ProfileDto, RoomDto } from '../../packages/shared-types/src/index.js';

/** Runs on memory, and on a real MongoDB as well when TEST_MONGODB_URI names one */
const stores = [{ STORAGE_MODE: 'memory' }, ...(process.env.TEST_MONGODB_URI ? [{ STORAGE_MODE: 'mongo', MONGODB_URI: process.env.TEST_MONGODB_URI }] : [])];

const ack = <T>(send: (cb: (res: ApiResponse<T>) => void) => void): Promise<T> =>
  new Promise((resolve, reject) => send((res) => (res.ok ? resolve(res.data) : reject(new Error(res.error.code)))));

type Opened = { token: string; session: PlayerSessionDto; profile: ProfileDto; recoveryCode: string };

describe.each(stores)('accounts ($STORAGE_MODE)', (storage) => {
  let bundle: Awaited<ReturnType<typeof createServerBundle>>;
  let baseUrl = '';
  const run = Date.now().toString(36);
  const name = (who: string) => `${who}_${run}`;
  const PASSWORD = 'carrom board 42';

  beforeAll(async () => {
    bundle = await createServerBundle({ env: loadEnv({ NODE_ENV: 'test', PORT: '0', LOG_LEVEL: 'silent', RATE_LIMIT_MAX_REQUESTS: '5000', ...storage }) });
    await new Promise<void>((resolve) => bundle.httpServer.listen(0, '127.0.0.1', () => resolve()));
    baseUrl = `http://127.0.0.1:${(bundle.httpServer.address() as { port: number }).port}`;
  });
  afterAll(async () => {
    await bundle?.shutdown();
  });

  const call = async <T = Record<string, unknown>>(method: string, path: string, token?: string | null, body?: unknown) => {
    const res = await fetch(`${baseUrl}/api/v1${path}`, {
      method,
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    const json = (await res.json()) as { data: T; error?: { code: string } };
    return { status: res.status, data: json.data, code: json.error?.code };
  };
  const register = (who: string, token?: string, extra = {}) =>
    call<Opened>('POST', '/auth/register', token, { username: name(who), password: PASSWORD, displayName: who, avatarId: 'sakura-idol', ...extra });
  let n = 0;
  const play = (minutesAgo: number, over: Partial<PlayDto> = {}): PlayDto => ({
    id: `play-${run}-${n++}`, gameId: 'chess', kind: 'win', mode: 'solo', variant: 'Hard', durationMs: 60_000,
    playedAt: new Date(Date.now() - minutesAgo * 60_000).toISOString(), ...over,
  });

  it('turns a guest into a member without losing their seat, and retires the old token', async () => {
    const guest = await call<Opened>('POST', '/auth/guest', null, { nickname: 'Asha', avatarId: 'sakura-idol' });
    const made = await register('asha', guest.data.token);
    expect(made.status).toBe(201);
    expect(made.data.session).toMatchObject({ playerId: guest.data.session.playerId, isGuest: false });
    expect(JSON.stringify(made.data)).not.toMatch(/passwordHash|recoveryHash|usr_[^"]*"[^}]*tokenHash/);
    expect((await call('GET', '/auth/session', guest.data.token)).status).toBe(401);
    expect((await call('GET', '/me', made.data.token)).status).toBe(200);
    expect((await register('asha')).code).toBe('USERNAME_TAKEN');
  });

  it('refuses weak passwords and wrong ones, without telling whether the name exists', async () => {
    await register('bala');
    expect((await call('POST', '/auth/register', null, { username: name('weak'), password: 'password', displayName: 'Weak', avatarId: 'sakura-idol' })).status).toBe(400);
    const wrong = await call('POST', '/auth/login', null, { username: name('bala'), password: 'not this one' });
    const nobody = await call('POST', '/auth/login', null, { username: name('nobody'), password: 'not this one' });
    expect([wrong.status, wrong.code]).toEqual([nobody.status, nobody.code]);
    expect((await call('POST', '/auth/login', null, { username: name('bala').toUpperCase(), password: PASSWORD })).status).toBe(200);
  });

  it('stops guessing at one name, even when the guesses arrive together', async () => {
    await register('chitti');
    const tries = await Promise.all(Array.from({ length: 12 }, () => call('POST', '/auth/login', null, { username: name('chitti'), password: 'guess guess' })));
    expect(tries.filter((t) => t.code === 'INVALID_CREDENTIALS')).toHaveLength(8);
    expect((await call('POST', '/auth/login', null, { username: name('chitti'), password: PASSWORD })).code).toBe('TOO_MANY_TRIES');
  });

  it('gets back in with the recovery code, once, and signs out everyone else', async () => {
    const { data: first } = await register('divya');
    const ask = (recoveryCode: string) => call<Opened>('POST', '/auth/recover', null, { username: name('divya'), recoveryCode, newPassword: 'a new long one' });
    expect((await ask('AAAA-BBBB-CCCC-DDDD')).status).toBe(401);
    const back = await ask(first.recoveryCode.toLowerCase().replace(/-/g, ' '));
    expect(back.status).toBe(200);
    expect((await call('GET', '/me', first.token)).status).toBe(401);
    expect((await ask(first.recoveryCode)).status).toBe(401);
    expect((await call('POST', '/auth/login', null, { username: name('divya'), password: PASSWORD })).status).toBe(401);
  });

  it('counts each game once and leaves out the impossible ones', async () => {
    const { data } = await register('esha');
    const good = play(60);
    const plays = [
      good,
      play(30, { kind: 'loss' }),
      play(29.8, { gameId: 'ludo' }), // overlaps the one before
      play(-60), // not played yet
      play(60 * 24 * 60), // two months old
      play(10, { durationMs: 100 }), // over before it began
    ];
    const sent = await call<{ profile: ProfileDto; counted: string[] }>('POST', '/me/plays', data.token, { tzOffset: -330, plays });
    expect(sent.data.counted).toHaveLength(2);
    const again = await call<{ profile: ProfileDto; counted: string[] }>('POST', '/me/plays', data.token, { tzOffset: -330, plays: [good] });
    expect(again.data.counted).toHaveLength(0);
    expect(again.data.profile.stats).toMatchObject({ plays: 2, wins: 1, losses: 1, timeMs: 120_000 });
    expect(again.data.profile.stats.achievements).toHaveProperty('chess-hard');
    expect((await call<PlayDto[]>('GET', '/me/plays', data.token)).data.map((p) => p.kind)).toEqual(['loss', 'win']);
    expect((await call('POST', '/me/plays', data.token, { tzOffset: 0, plays: [{ ...play(5), mode: 'online' }] })).status).toBe(400);
    // Both at once must not lose either
    await Promise.all([play(200), play(190)].map((p) => call('POST', '/me/plays', data.token, { tzOffset: -330, plays: [p] })));
    expect((await call<ProfileDto>('GET', '/me', data.token)).data.stats.plays).toBe(4);
  });

  it('ranks players, shares places on equal numbers, and keeps hidden players out', async () => {
    const people = await Promise.all(['farah', 'gopi', 'hari', 'indu'].map((w) => register(w, undefined, { showOnRanks: w !== 'indu' })));
    const wins = [3, 2, 2, 5];
    await Promise.all(people.map((p, i) =>
      call('POST', '/me/plays', p.data.token, { tzOffset: 0, plays: Array.from({ length: wins[i]! }, (_, k) => play(5 + k * 5, { gameId: 'checkers' })) })));
    const board = (token: string) => call<LeaderboardDto>('GET', '/leaderboards?metric=wins&game=checkers', token);
    const { data } = await board(people[2]!.data.token);
    const mine = data.rows.filter((r) => r.player.username.endsWith(run));
    expect(mine.map((r) => [r.player.displayName, r.value])).toEqual(expect.arrayContaining([['farah', 3], ['gopi', 2], ['hari', 2]]));
    expect(mine.map((r) => r.player.displayName)).not.toContain('indu');
    const rankOf = (who: string) => mine.find((r) => r.player.displayName === who)!.rank;
    expect(rankOf('gopi')).toBe(rankOf('hari'));
    expect(data.me!.rank).toBe(rankOf('hari'));
    expect((await board(people[3]!.data.token)).data.me).toBeNull();
    expect((await call('GET', `/players/${name('indu')}`)).status).toBe(404);
    expect((await call('GET', `/players/${name('farah')}`)).status).toBe(200);
    expect(JSON.stringify((await call('GET', `/players/${name('farah')}`)).data)).not.toMatch(/Hash|usr_|ply_/);
    expect((await call<LeaderboardDto>('GET', '/leaderboards?period=week')).data.period).toBe('week');
  });

  it('edits the profile, but not with a title that was not earned', async () => {
    const { data } = await register('jaya');
    const edited = await call<ProfileDto>('PATCH', '/me', data.token, { displayName: 'Jaya K', banner: 'mint', favoriteGameId: 'ludo', title: 'Newcomer' });
    expect(edited.data.account).toMatchObject({ displayName: 'Jaya K', banner: 'mint', favoriteGameId: 'ludo', title: 'Newcomer' });
    expect((await call('PATCH', '/me', data.token, { title: 'Legend' })).code).toBe('TITLE_LOCKED');
    expect((await call<PlayerSessionDto>('GET', '/auth/session', data.token)).data.nickname).toBe('Jaya K');
  });

  it('records an online game for both players, and deletes everything when asked', async () => {
    const [a, b] = (await Promise.all([register('kiran'), register('latha')])).map((r) => r.data) as [Opened, Opened];
    const socks: VinodamSocket[] = await Promise.all([a, b].map(async ({ token }) => {
      const sock = createVinodamSocket(baseUrl, token);
      await new Promise<void>((resolve, reject) => { sock.on('connect', () => resolve()); sock.on('connect_error', reject); });
      return sock;
    }));
    const { data: { roomCode } } = await call<RoomDto>('POST', '/rooms', a.token, { name: 'Test', mode: 'party', maxPlayers: 4, selectedGameId: 'tic-tac-toe' });
    for (const s of socks) await ack((cb) => s.emit('room:join', { roomCode }, cb as never));
    let now = await ack<GenericGameStateDto>((cb) => socks[0]!.emit('game:start', { roomCode, idempotencyKey: `s-${run}` }, cb as never));
    const seat = { [a.session.playerId]: socks[0]!, [b.session.playerId]: socks[1]! };
    for (const cellIndex of [0, 3, 1, 4, 2]) {
      if (now.status !== 'IN_PROGRESS') break;
      now = await ack((cb) => seat[now.currentTurnPlayerId!]!.emit('game:action', { roomCode, gameId: now.gameId, action: { type: 'place', cellIndex } }, cb as never));
    }
    // A match can be best of several: finish it by letting the same side win again
    for (let i = 0; i < 60 && now.status === 'IN_PROGRESS'; i++) {
      const board = now.state.board as Array<string | null>;
      const cellIndex = board.findIndex((c) => !c);
      now = await ack<GenericGameStateDto>((cb) => seat[now.currentTurnPlayerId!]!.emit('game:action', { roomCode, gameId: now.gameId, action: cellIndex < 0 ? { type: 'next-round' } : { type: 'place', cellIndex } }, cb as never)).catch(() => now);
    }
    expect(now.status).toBe('COMPLETED');
    await expect.poll(async () => {
      const [x, y] = await Promise.all([a, b].map(async (p) => (await call<ProfileDto>('GET', '/me', p.token)).data.stats));
      return [x!.onlinePlays, y!.onlinePlays, x!.onlineWins + y!.onlineWins + (now.isDraw ? 1 : 0)];
    }).toEqual([1, 1, 1]);

    socks.forEach((s) => s.disconnect());
    expect((await call('POST', '/me/delete', a.token, { password: 'wrong wrong' })).status).toBe(401);
    expect((await call('POST', '/me/delete', a.token, { password: PASSWORD })).status).toBe(200);
    expect((await call('GET', '/me', a.token)).status).toBe(401);
    expect((await call('GET', `/players/${name('kiran')}`)).status).toBe(404);
    expect((await register('kiran')).status).toBe(201);
  });

  it('counts visits without keeping who came, and shows the totals to anyone', async () => {
    const visit = (agent: string, body: object) => fetch(`${baseUrl}/api/v1/visits`, { method: 'POST', headers: { 'content-type': 'application/json', 'user-agent': agent }, body: JSON.stringify(body) }).then((r) => r.status);
    type Site = { days: Array<{ views: number; visitors: number; plays: number }>; pages: Array<{ page: string; views: number }>; games: Array<{ gameId: string; plays: number }>; players: number; now: number; total: { views: number } };
    const seen = async (days: number) => (await call<Site>('GET', `/stats/site?days=${days}`)).data;
    const before = await seen(7);
    for (const page of ['home', 'games', 'home']) expect(await visit(`Phone ${run}`, { kind: 'view', page, device: 'phone', first: true })).toBe(204);
    await visit(`Laptop ${run}`, { kind: 'view', page: 'home', device: 'computer' });
    await visit(`Laptop ${run}`, { kind: 'play', game: 'brainvita', device: 'computer' });
    // Nonsense is dropped without a word
    expect(await visit('x', { kind: 'view', page: '../../etc' })).toBe(204);
    const after = await seen(30);
    expect(after.days).toHaveLength(30);
    const [a, b] = [before.days.at(-1)!, after.days.at(-1)!];
    expect([b.views - a.views, b.visitors - a.visitors, b.plays - a.plays]).toEqual([4, 2, 1]);
    expect(after.pages.find((p) => p.page === 'home')!.views - (before.pages.find((p) => p.page === 'home')?.views ?? 0)).toBe(3);
    expect(after.now).toBeGreaterThanOrEqual(2);
    expect(JSON.stringify(after)).not.toMatch(/127\.0\.0\.1|Phone|Laptop/);
  });

  it('ranks the fastest at the same setup, and leaves help out', async () => {
    const setup = `English ${run} marbles`;
    const time = (ms: number, variant = setup) => ({ gameId: 'brainvita' as const, variant, durationMs: 60_000, score: { value: ms, label: String(ms), better: 'low' as const } });
    const [slow, quick] = [await register('slow'), await register('quick')];
    await call('POST', '/me/plays', slow.data.token, { tzOffset: 0, plays: [play(20, time(90_000)), play(10, time(70_000))] });
    await call('POST', '/me/plays', quick.data.token, { tzOffset: 0, plays: [play(20, time(41_000)), play(10, time(5000, `${setup}, with hints`)), play(5, time(4000, `${setup}, again`))] });
    const board = (await call<LeaderboardDto>('GET', `/leaderboards?metric=fast&game=brainvita&variant=${encodeURIComponent(setup)}`, slow.data.token)).data;
    expect(board.rows.map((r) => [r.rank, r.value])).toEqual([[1, 41_000], [2, 70_000]]);
    expect(board.me).toMatchObject({ rank: 2, value: 70_000 });
    expect(board.variants!.some((v) => /with hints|, again/.test(v))).toBe(false);
    // The puzzle of the day has a rank of its own
    await call('POST', '/me/plays', quick.data.token, { tzOffset: 0, plays: [play(2, { gameId: 'one-path', variant: 'Daily', durationMs: 60_000, score: { value: 33_000, label: '0:33.0', better: 'low' } })] });
    expect((await call<LeaderboardDto>('GET', '/leaderboards?metric=fast&game=one-path&variant=Daily')).data.rows.some((r) => r.value === 33_000)).toBe(true);
  });

  it('keeps the hearts on the account, and shows them to nobody else', async () => {
    const who = await register('hearts');
    expect(who.data.profile.account.favoriteGames).toEqual([]);
    const patch = (favoriteGames: unknown) => call<ProfileDto>('PATCH', '/me', who.data.token, { favoriteGames });
    expect((await patch(['ludo', 'crowns', 'ludo'])).data.account.favoriteGames).toEqual(['ludo', 'crowns']);
    expect((await patch(['not-a-game'])).status).toBe(400);
    expect((await call<ProfileDto>('GET', '/me', who.data.token)).data.account.favoriteGames).toEqual(['ludo', 'crowns']);
    expect(JSON.stringify(await call('GET', `/players/${who.data.profile.account.username}`))).not.toContain('favoriteGames');
    expect((await patch([])).data.account.favoriteGames).toEqual([]);
  });

  it('ranks the puzzles of the day: each one, all ten, the puzzle rank and the streaks', async () => {
    // A day of its own, so no other test can stand in these ranks
    const at = new Date(Date.now() - 3 * 86_400_000);
    const day = at.toISOString().slice(0, 10);
    const daily = (k: number, gameId: 'crowns' | 'quilt', ms: number, variant = 'Daily') => ({ ...play(0, { gameId, variant, durationMs: 4000, score: { value: ms, label: String(ms), better: 'low' } }), playedAt: `${day}T12:0${k}:00.000Z` });
    const [quick, busy, helped] = [await register('dayquick'), await register('daybusy'), await register('dayhelp')];
    const send = (who: typeof quick, plays: unknown[]) => call<{ profile: ProfileDto; counted: string[] }>('POST', '/me/plays', who.data.token, { tzOffset: 0, plays });
    await send(quick, [daily(1, 'crowns', 20_000)]);
    const mine = await send(busy, [daily(1, 'crowns', 50_000), daily(2, 'quilt', 60_000), daily(3, 'crowns', 9000)]);
    expect(mine.data.profile.stats.daily).toMatchObject({ solved: 2, current: 1, today: { day, times: { crowns: 50_000, quilt: 60_000 } } });
    await send(helped, [daily(1, 'crowns', 5000, 'Daily, with hints')]);
    const board = async (q: string, who = busy) => (await call<LeaderboardDto>('GET', `/leaderboards?${q}`, who.data.token)).data;
    const names = (b: LeaderboardDto) => b.rows.map((r) => r.player.username);
    const [q, b, h] = [quick, busy, helped].map((x) => x.data.profile.account.username) as [string, string, string];

    const crowns = await board(`metric=daily&game=crowns&day=${day}`);
    expect(crowns).toMatchObject({ gameId: 'crowns', day, total: 2, me: { rank: 2, value: 50_000 } });
    expect(names(crowns)).toEqual([q, b]);
    const all = await board(`metric=daily&day=${day}`);
    expect(names(all)).toEqual([b, q]);
    expect(all.me!.rank).toBe(1);
    expect((await board(`metric=daily&day=${day}`, helped)).me).toBeNull();
    expect((await board('metric=daily&day=2020-01-01')).rows).toEqual([]);
    expect(names(await board('metric=rating'))).toEqual(expect.arrayContaining([b, q, h]));
    expect((await board('metric=dailystreak')).me).toMatchObject({ value: 1 });
    expect((await call('GET', '/leaderboards?metric=daily&day=yesterday')).status).toBe(400);
  });
});
