import React, { useEffect, useMemo, useRef, useState } from 'react';
import { SkipForward } from 'lucide-react';
import { audioManager } from '@vinodam/audio';
import { TICKET_THEMES } from '@vinodam/config';
import { generateNumberSequence } from '@vinodam/fairness';
import {
  callNext, claimInHall, createHall, hallCalled, hallPoints, hallToGo, tickHall,
  type HallLevel, type HallPrizeSet, type HallState,
} from '@vinodam/game-jaldi-five';
import { Button } from '@vinodam/ui';
import { BoardThemePills, useBoardTheme } from '../../components/BoardThemePills';
import { GameScreen } from '../../stage/GameScreen';
import { useStage } from '../../stage/GameStage';
import { StageMore, StageOption } from '../../stage/StageOption';
import { useAppStore } from '../../state/useAppStore';
import { browserRng } from '../solo/shared';
import { TambolaCaller, TambolaTable } from './TambolaTable';

const RIVALS = [{ id: 2, label: '2' }, { id: 4, label: '4' }, { id: 8, label: '8' }] as const;
const TICKETS = [{ id: 1, label: '1' }, { id: 2, label: '2' }, { id: 3, label: '3' }] as const;
const PRIZES = [
  { id: 'lines', label: 'Lines' },
  { id: 'classic', label: 'Classic' },
  { id: 'festive', label: 'Festive' },
] as const satisfies ReadonlyArray<{ id: HallPrizeSet; label: string }>;
const PACES = [
  { id: 0, label: 'I call' },
  { id: 8000, label: 'Relaxed' },
  { id: 5500, label: 'Lively' },
  { id: 3500, label: 'Rapid' },
] as const;
const LEVELS = [
  { id: 'easy', label: 'Sleepy' },
  { id: 'medium', label: 'Awake' },
  { id: 'hard', label: 'Sharp' },
  { id: 'difficult', label: 'Lightning' },
] as const satisfies ReadonlyArray<{ id: HallLevel; label: string }>;
const MARKING = [
  { id: 'help', label: 'Remind me' },
  { id: 'self', label: 'No help' },
  { id: 'auto', label: 'Mark for me' },
] as const;
const PALETTE: Record<string, string> = {
  'traditional-paper': '#FDE68A', 'classic-colorful': '#60A5FA', 'modern-minimal': '#FFFFFF', premium: '#A855F7', festival: '#FB7185', 'high-contrast': '#111827',
};
const TICK = 200;

export const SoloTambola: React.FC = () => {
  const stage = useStage();
  const prefs = useAppStore((s) => s.preferences);
  const setPreferences = useAppStore((s) => s.setPreferences);
  const [setup, setSetup] = useState({
    rivals: 4 as number, ticketsEach: 2 as number, prizeSet: 'classic' as HallPrizeSet, pace: 5500 as number, level: 'medium' as HallLevel, strict: false,
  });
  const [marking, setMarking] = useBoardTheme<(typeof MARKING)[number]['id']>('vt_tambola_marking', MARKING.map((m) => m.id), 'help');
  const deal = (o = setup) => createHall({ ...o, sequence: generateNumberSequence(90, browserRng) }, browserRng);
  const [hall, setHall] = useState<HallState>(() => deal());
  const [marks, setMarks] = useState<ReadonlySet<number>>(new Set());

  const restart = (o = setup) => {
    setSetup(o);
    setHall(deal(o));
    setMarks(new Set());
  };
  const change = (patch: Partial<typeof setup>) => restart({ ...setup, ...patch });

  useEffect(() => {
    if (!stage.active || hall.over) return undefined;
    const t = setInterval(() => setHall((h) => tickHall(h, TICK, browserRng)), TICK);
    return () => clearInterval(t);
  }, [stage.active, hall.over]);

  const drawn = useMemo(() => hallCalled(hall), [hall.sequence, hall.called]);
  const calledRef = useRef(0);
  useEffect(() => {
    if (hall.called > calledRef.current) audioManager.announceNumber(drawn[hall.called - 1]!, prefs.locale);
    calledRef.current = hall.called;
  }, [hall.called, drawn, prefs.locale]);

  const check = hall.check;
  const checkKey = check ? `${check.playerId}-${check.patternId}-${check.ticketId}-${hall.called}` : '';
  useEffect(() => {
    if (!check) return undefined;
    audioManager.playSfx('claim');
    const t = setTimeout(() => audioManager.playSfx(!check.valid ? 'quiz-wrong' : check.playerId === 'you' ? 'winner' : 'complete'), 1100);
    return () => clearTimeout(t);
    // One sound per claim, not one per tick of its countdown
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [checkKey]);

  const me = hall.players[0]!;
  const auto = marking === 'auto';
  const tickets = me.tickets.map((t, ticketIndex) => ({
    ticketId: t.id, gameId: 'solo', playerId: 'you', ticketIndex, grid: t.grid, issuedAt: '',
    marks: t.grid.flat().filter((n): n is number => n !== null && (auto ? drawn.includes(n) : marks.has(n))),
  }));

  const mark = (_ticketId: string, num: number, on: boolean) => {
    if (!stage.active || hall.over) return;
    if (on && !drawn.includes(num)) {
      audioManager.playSfx('error');
      return;
    }
    audioManager.playSfx(on ? 'daub' : 'undaub');
    setMarks((m) => {
      const next = new Set(m);
      if (on) next.add(num);
      else next.delete(num);
      return next;
    });
  };

  const table = hall.players
    .map((p) => ({ id: p.id, name: p.name, points: hallPoints(hall, p.id), togo: hallToGo(hall, p) }))
    .sort((a, b) => b.points - a.points);
  const mine = table.find((p) => p.id === 'you')!;
  const top = table[0]!.points;
  const leaders = table.filter((p) => p.points === top);
  const kind = mine.points < top || top === 0 ? 'loss' : leaders.length > 1 ? 'draw' : 'win';
  const prizesWon = hall.wins.filter((w) => w.playerId === 'you').map((w) => hall.prizes.find((p) => p.id === w.patternId)!.label);

  return (
    <GameScreen
      variant={`${PRIZES.find((p) => p.id === setup.prizeSet)!.label}, ${setup.rivals} rivals`}
      status={hall.over ? 'The hall is closed' : hall.called === 0 ? 'Eyes down' : `${hall.called} called, ${mine.points} points`}
      setup={
        <>
          <StageOption label="Rivals in the hall" options={RIVALS} value={setup.rivals} onChange={(rivals) => change({ rivals })} />
          <StageOption label="Tickets each" options={TICKETS} value={setup.ticketsEach} onChange={(ticketsEach) => change({ ticketsEach })} />
          <StageOption label="Prizes" options={PRIZES} value={setup.prizeSet} onChange={(prizeSet) => change({ prizeSet })} />
          <StageOption label="Calling" options={PACES} value={setup.pace} onChange={(pace) => change({ pace })} />
          <StageMore>
            <StageOption label="Marking" options={MARKING} value={marking} onChange={setMarking} />
            <StageOption label="Rivals are" options={LEVELS} value={setup.level} onChange={(level) => change({ level })} />
            <StageOption
              label="A wrong claim"
              options={[{ id: 'warn', label: 'Is forgiven' }, { id: 'out', label: 'Puts the ticket out' }]}
              value={setup.strict ? 'out' : 'warn'}
              onChange={(v) => change({ strict: v === 'out' })}
            />
            <BoardThemePills
              label="Ticket look"
              noun="Ticket"
              options={TICKET_THEMES.map((t) => ({ id: t.id, label: t.label, swatch: PALETTE[t.id]! }))}
              value={prefs.ticketTheme}
              onChange={(ticketTheme) => setPreferences({ ticketTheme })}
            />
          </StageMore>
        </>
      }
      result={
        hall.over
          ? {
              kind,
              headline: kind === 'win' ? 'You top the hall!' : kind === 'draw' ? 'Level at the top' : `${leaders.map((l) => l.name).join(' and ')} ${leaders.length > 1 ? 'win' : 'wins'}`,
              subtitle: prizesWon.length ? `You won ${prizesWon.join(', ')}.` : 'No prizes this time. Every hall is a fresh start.',
              score: { value: mine.points, label: `${mine.points} points`, better: 'high' },
              stats: table.slice(0, 4).map((p) => ({ label: p.name, value: p.points })),
            }
          : null
      }
      onRestart={() => restart()}
    >
      <TambolaTable
        tickets={tickets}
        outTickets={new Set(hall.outTickets)}
        drawn={drawn}
        prizes={hall.prizes}
        prizeValue={(p) => `${p.rewardCoins} points`}
        wins={hall.wins.map((w) => ({ ...w, name: w.playerId === 'you' ? 'You' : w.playerId, mine: w.playerId === 'you' }))}
        sharing
        check={
          check && {
            key: checkKey,
            name: check.playerId === 'you' ? 'You' : check.playerId,
            prize: hall.prizes.find((p) => p.id === check.patternId)!,
            grid: hall.players.find((p) => p.id === check.playerId)!.tickets.find((t) => t.id === check.ticketId)!.grid,
            valid: check.valid,
            text: check.text,
          }
        }
        autoMark={auto}
        help={marking !== 'self'}
        frozen={Boolean(check) || hall.over}
        onMark={mark}
        onClaim={(ticketId, patternId) => stage.active && setHall((h) => claimInHall(h, 'you', ticketId, patternId))}
        caller={
          <TambolaCaller drawn={drawn} progress={hall.pace ? 1 - hall.nextCallIn / hall.pace : null} waiting="Eyes down...">
            {setup.pace === 0 && (
              <Button size="lg" disabled={Boolean(check) || hall.over} onClick={() => stage.active && setHall((h) => callNext(h, browserRng))}>
                <SkipForward className="h-5 w-5" /> Call
              </Button>
            )}
          </TambolaCaller>
        }
        side={
          <ul className="vt-hall" aria-label="Rivals">
            {hall.players.slice(1).map((p) => {
              const row = table.find((x) => x.id === p.id)!;
              return (
                <li key={p.id} data-hot={row.togo <= 2 || undefined}>
                  <span className="flex justify-between gap-1 font-extrabold"><span className="truncate">{p.name}</span>{row.points > 0 && <span className="tabular-nums">{row.points}</span>}</span>
                  <span className="tabular-nums opacity-80">{row.togo} to go</span>
                </li>
              );
            })}
          </ul>
        }
      />
    </GameScreen>
  );
};
