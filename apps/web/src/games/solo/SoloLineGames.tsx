import React from 'react';
import { Lightbulb, Undo2 } from 'lucide-react';
import { connectFourModule, type ConnectFourChoice, type ConnectFourConfig, type ConnectFourState } from '@vinodam/game-connect-four';
import { ticTacToeModule, type TicTacToeConfig, type TicTacToeState } from '@vinodam/game-tic-tac-toe';
import type { GameModule } from '@vinodam/game-engine';
import { Button } from '@vinodam/ui';
import { GameScreen } from '../../stage/GameScreen';
import { StageMore, StageOption } from '../../stage/StageOption';
import { ConnectFourGameView } from '../ConnectFourGameView';
import { TicTacToeGameView } from '../TicTacToeGameView';
import { BotLevelOption, botLevelLabel, versusResult, VsModeOption } from './shared';
import { useSoloDuel } from './useSoloDuel';

type Duel = ReturnType<typeof useSoloDuel<{ rounds: number }, TicTacToeState | ConnectFourState, object>>;

const DuelScreen: React.FC<{ duel: Duel; variant: string; options: React.ReactNode; children: React.ReactNode }> = ({ duel, variant, options, children }) => {
  const { state, mode, over } = duel;
  const [a, b] = state.playerOrder;
  return (
    <GameScreen
      variant={`${variant}, ${mode === 'bot' ? botLevelLabel(duel.difficulty) : 'pass and play'}`}
      sameDevice={mode === 'local'}
      myTurn={mode === 'bot' && duel.canAct && !state.roundResult}
      status={duel.status}
      setup={
        <>
          <VsModeOption value={mode} onChange={(m) => duel.reset({ m })} />
          {mode === 'bot' && <BotLevelOption value={duel.difficulty} onChange={duel.setDifficulty} />}
          {options}
          <StageOption
            label="Match"
            options={[{ id: 1, label: 'One round' }, { id: 3, label: 'Best of 3' }, { id: 5, label: 'Best of 5' }]}
            value={duel.cfg.rounds}
            onChange={(rounds) => duel.reset({ c: { ...duel.cfg, rounds } })}
          />
          {mode === 'bot' && (
            <StageMore>
              <StageOption label="Who opens" options={[{ id: 'you', label: 'You' }, { id: 'bot', label: 'The bot' }]} value={duel.opener} onChange={(o) => duel.reset({ o })} />
            </StageMore>
          )}
        </>
      }
      revealDelayMs={1700}
      result={
        over
          ? versusResult(state.winnerPlayerId, mode === 'bot', {
              subtitle: state.rounds > 1 ? `${state.wins[a]} to ${state.wins[b]} after ${state.round} rounds.` : state.isDraw ? 'Neither side found a line.' : undefined,
              stats: [{ label: 'Moves in the last round', value: state.moves }],
            })
          : null
      }
      onRestart={() => duel.reset()}
    >
      {children}
    </GameScreen>
  );
};

const tools = (duel: Duel) => (
  <>
    <Button size="sm" variant="secondary" disabled={!duel.canUndo} onClick={duel.undo}><Undo2 className="h-4 w-4" /> Undo</Button>
    <Button size="sm" variant="secondary" disabled={!duel.canHint} onClick={duel.showHint}><Lightbulb className="h-4 w-4" /> Hint</Button>
  </>
);

const TTT_GAMES = [
  { id: 'classic-3', label: '3×3', name: 'Classic' },
  { id: 'classic-4', label: '4×4', name: '4×4' },
  { id: 'classic-5', label: '5×5', name: '5×5' },
  { id: 'vanishing-3', label: 'Vanishing', name: 'Vanishing' },
  { id: 'ultimate-3', label: 'Ultimate', name: 'Ultimate' },
] as const;
const TTT_ABOUT: Record<string, string> = {
  'classic-3': 'Three in a row wins.',
  'classic-4': 'Four in a row wins.',
  'classic-5': 'Four in a row wins.',
  'vanishing-3': 'You keep three marks. Place a fourth and your oldest one disappears.',
  'ultimate-3': 'Nine small boards in one. Win three small boards in a row.',
};

export const SoloTicTacToe: React.FC = () => {
  const duel = useSoloDuel<TicTacToeConfig, TicTacToeState, { cellIndex: number }>(ticTacToeModule, { ...ticTacToeModule.defaultConfig, rounds: 3 });
  const game = `${duel.cfg.variant}-${duel.cfg.boardSize}` as (typeof TTT_GAMES)[number]['id'];
  return (
    <DuelScreen
      duel={duel as unknown as Duel}
      variant={TTT_GAMES.find((g) => g.id === game)!.name}
      options={
        <div>
          <StageOption
            label="Game"
            options={TTT_GAMES}
            value={game}
            onChange={(id) => {
              const [variant, size] = id.split('-') as [TicTacToeConfig['variant'], string];
              duel.reset({ c: { ...duel.cfg, variant, boardSize: Number(size) as 3 | 4 | 5 } });
            }}
          />
          <p className="pt-1.5 text-sm font-semibold text-white/85">{TTT_ABOUT[game]}</p>
        </div>
      }
    >
      <TicTacToeGameView
        state={duel.state}
        playerName={(id) => id}
        myPlayerId={duel.mode === 'bot' ? 'You' : undefined}
        canAct={duel.canAct}
        botThinking={duel.isBotTurn}
        hint={duel.hint?.cellIndex ?? null}
        tools={tools(duel as unknown as Duel)}
        onAction={duel.play}
      />
    </DuelScreen>
  );
};

const C4_GAMES = [
  { id: 'classic', label: 'Classic' },
  { id: 'popout', label: 'Pop out' },
  { id: 'five', label: 'Five in a row' },
] as const;

export const SoloConnectFour: React.FC = () => {
  const duel = useSoloDuel<ConnectFourConfig, ConnectFourState, ConnectFourChoice>(
    connectFourModule as GameModule<ConnectFourConfig, ConnectFourState, ConnectFourChoice | { next: true }>,
    { ...connectFourModule.defaultConfig, rounds: 3 },
  );
  const game = duel.cfg.variant === 'popout' ? 'popout' : duel.cfg.connectLength === 5 ? 'five' : 'classic';
  return (
    <DuelScreen
      duel={duel as unknown as Duel}
      variant={C4_GAMES.find((g) => g.id === game)!.label}
      options={
        <StageOption
          label="Game"
          options={C4_GAMES}
          value={game}
          onChange={(id) => duel.reset({ c: { ...duel.cfg, variant: id === 'popout' ? 'popout' : 'classic', connectLength: id === 'five' ? 5 : 4 } })}
        />
      }
    >
      <ConnectFourGameView
        state={duel.state}
        playerName={(id) => id}
        myPlayerId={duel.mode === 'bot' ? 'You' : undefined}
        canAct={duel.canAct}
        botThinking={duel.isBotTurn}
        hint={duel.hint}
        tools={tools(duel as unknown as Duel)}
        onAction={duel.play}
      />
    </DuelScreen>
  );
};
