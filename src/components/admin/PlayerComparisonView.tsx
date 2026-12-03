import { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowLeft,
  ArrowLeftRight,
  Award,
  Crosshair,
  Gamepad2,
  Layers,
  Loader2,
  RefreshCw,
  Sparkles,
  Swords,
  Trophy,
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import {
  buildComparisonMetrics,
  computeCoreStats,
  computePickPool,
  getGamePerformanceModule,
  type ComparisonMetricRow,
} from '../../lib/gamePerformanceRegistry';
import type {
  MatchRecord,
  PlayerPerformanceOverview,
} from '../../types/esports';

type PeriodFilter = '7d' | '30d' | 'all';

interface PlayerComparisonViewProps {
  initialPlayerA: PlayerPerformanceOverview;
  initialPlayerB: PlayerPerformanceOverview;
  allPlayers: PlayerPerformanceOverview[];
  initialGame?: string;
  onBack: () => void;
}

async function fetchPlayerMatches(discordId: string): Promise<MatchRecord[]> {
  const { data, error } = await supabase
    .from('matches')
    .select('id, game, status, stats, created_at, player_id')
    .eq('player_id', discordId)
    .order('created_at', { ascending: false })
    .limit(300);

  if (error) throw new Error(error.message);

  return ((data ?? []) as MatchRecord[]).filter(
    (m) => (m.status ?? 'finished') === 'finished'
  );
}

function filterByGameAndPeriod(
  matches: MatchRecord[],
  game: string,
  period: PeriodFilter
): MatchRecord[] {
  const now = Date.now();
  const cutoff =
    period === '7d'
      ? now - 7 * 24 * 60 * 60 * 1000
      : period === '30d'
        ? now - 30 * 24 * 60 * 60 * 1000
        : 0;

  return matches.filter((m) => {
    if (m.game !== game) return false;
    if (cutoff > 0 && new Date(m.created_at).getTime() < cutoff) return false;
    return true;
  });
}

function ComparisonRowItem({ row }: { row: ComparisonMetricRow }) {
  const valA = row.valueA ?? 0;
  const valB = row.valueB ?? 0;
  const maxVal = Math.max(valA, valB, 0.001);

  const pctA = row.valueA !== null ? Math.max(8, Math.round((valA / maxVal) * 100)) : 0;
  const pctB = row.valueB !== null ? Math.max(8, Math.round((valB / maxVal) * 100)) : 0;

  const isWinnerA = row.winner === 'A';
  const isWinnerB = row.winner === 'B';

  return (
    <div className="rounded-xl border border-slate-800/90 bg-slate-950/60 px-4 py-3.5">
      <div className="grid grid-cols-12 items-center gap-3">
        {/* Valor A */}
        <div className="col-span-3 text-left sm:col-span-2">
          <span
            className={`font-display text-xl font-bold sm:text-2xl ${
              isWinnerA
                ? 'text-cyan-300'
                : row.valueA === null
                  ? 'text-slate-600'
                  : 'text-slate-300'
            }`}
          >
            {row.formattedA}
          </span>
        </div>

        {/* Barra A + Rótulo Central + Barra B */}
        <div className="col-span-6 space-y-2 sm:col-span-8">
          <div className="flex flex-wrap items-center justify-center gap-2 text-center">
            <span className="text-xs font-semibold tracking-wider text-slate-200 uppercase">
              {row.label}
            </span>
            {row.deltaLabel && (
              <span className="rounded-md bg-slate-800/90 px-2 py-0.5 font-mono text-[10px] text-slate-400">
                {row.deltaLabel}
              </span>
            )}
            {row.helper && (
              <span className="text-[10px] text-slate-500">({row.helper})</span>
            )}
          </div>

          <div className="grid grid-cols-2 items-center gap-2">
            {/* Barra esquerda (cresce da direita para a esquerda) */}
            <div className="flex h-2 w-full justify-end overflow-hidden rounded-full bg-slate-800/90">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  isWinnerA
                    ? 'bg-gradient-to-l from-cyan-400 to-sky-500'
                    : 'bg-slate-600/80'
                }`}
                style={{ width: `${pctA}%` }}
              />
            </div>

            {/* Barra direita (cresce da esquerda para a direita) */}
            <div className="flex h-2 w-full justify-start overflow-hidden rounded-full bg-slate-800/90">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  isWinnerB
                    ? 'bg-gradient-to-r from-fuchsia-400 to-violet-500'
                    : 'bg-slate-600/80'
                }`}
                style={{ width: `${pctB}%` }}
              />
            </div>
          </div>
        </div>

        {/* Valor B */}
        <div className="col-span-3 text-right sm:col-span-2">
          <span
            className={`font-display text-xl font-bold sm:text-2xl ${
              isWinnerB
                ? 'text-fuchsia-300'
                : row.valueB === null
                  ? 'text-slate-600'
                  : 'text-slate-300'
            }`}
          >
            {row.formattedB}
          </span>
        </div>
      </div>
    </div>
  );
}

export function PlayerComparisonView({
  initialPlayerA,
  initialPlayerB,
  allPlayers,
  initialGame,
  onBack,
}: PlayerComparisonViewProps) {
  const [playerAId, setPlayerAId] = useState(initialPlayerA.discord_id);
  const [playerBId, setPlayerBId] = useState(initialPlayerB.discord_id);
  const [period, setPeriod] = useState<PeriodFilter>('30d');

  const playerA = useMemo(
    () =>
      allPlayers.find((p) => p.discord_id === playerAId) ?? initialPlayerA,
    [allPlayers, playerAId, initialPlayerA]
  );

  const playerB = useMemo(
    () =>
      allPlayers.find((p) => p.discord_id === playerBId) ?? initialPlayerB,
    [allPlayers, playerBId, initialPlayerB]
  );

  // Modalidades compartilhadas entre os dois jogadores
  const sharedGames = useMemo(() => {
    const gamesB = new Set(playerB.games_played);
    return playerA.games_played.filter((g) => gamesB.has(g));
  }, [playerA.games_played, playerB.games_played]);

  const fallbackGames = useMemo(() => {
    return Array.from(
      new Set([...playerA.games_played, ...playerB.games_played])
    );
  }, [playerA.games_played, playerB.games_played]);

  const availableGames = sharedGames.length > 0 ? sharedGames : fallbackGames;

  const [selectedGame, setSelectedGame] = useState<string>(() => {
    if (initialGame && initialGame !== 'all' && availableGames.includes(initialGame)) {
      return initialGame;
    }
    return availableGames[0] ?? 'Valorant';
  });

  useEffect(() => {
    if (availableGames.length === 0) return;
    if (!availableGames.includes(selectedGame)) {
      setSelectedGame(availableGames[0]);
    }
  }, [availableGames, selectedGame]);

  const comparisonQuery = useQuery({
    queryKey: ['admin-player-comparison', playerA.discord_id, playerB.discord_id],
    queryFn: async () => {
      const [matchesA, matchesB] = await Promise.all([
        fetchPlayerMatches(playerA.discord_id),
        fetchPlayerMatches(playerB.discord_id),
      ]);
      return { matchesA, matchesB };
    },
  });

  const matchesA = useMemo(
    () =>
      filterByGameAndPeriod(
        comparisonQuery.data?.matchesA ?? [],
        selectedGame,
        period
      ),
    [comparisonQuery.data?.matchesA, selectedGame, period]
  );

  const matchesB = useMemo(
    () =>
      filterByGameAndPeriod(
        comparisonQuery.data?.matchesB ?? [],
        selectedGame,
        period
      ),
    [comparisonQuery.data?.matchesB, selectedGame, period]
  );

  const gameModule = useMemo(
    () => getGamePerformanceModule(selectedGame),
    [selectedGame]
  );

  const coreA = useMemo(
    () => computeCoreStats(matchesA, gameModule.kdaAssistWeight),
    [matchesA, gameModule]
  );

  const coreB = useMemo(
    () => computeCoreStats(matchesB, gameModule.kdaAssistWeight),
    [matchesB, gameModule]
  );

  const scoreA = useMemo(
    () => gameModule.computeScore(matchesA, coreA),
    [gameModule, matchesA, coreA]
  );

  const scoreB = useMemo(
    () => gameModule.computeScore(matchesB, coreB),
    [gameModule, matchesB, coreB]
  );

  const metricRows = useMemo(
    () =>
      buildComparisonMetrics(
        selectedGame,
        matchesA,
        matchesB,
        coreA,
        coreB,
        scoreA,
        scoreB
      ),
    [selectedGame, matchesA, matchesB, coreA, coreB, scoreA, scoreB]
  );

  const coreRows = metricRows.filter((r) => r.group === 'core');
  const gameRows = metricRows.filter((r) => r.group === 'game');
  const dynamicRows = metricRows.filter((r) => r.group === 'dynamic');

  const leadCount = useMemo(() => {
    let a = 0;
    let b = 0;
    for (const row of metricRows) {
      if (row.winner === 'A') a += 1;
      if (row.winner === 'B') b += 1;
    }
    return { a, b };
  }, [metricRows]);

  const poolA = useMemo(
    () => computePickPool(matchesA, gameModule.pickKey, gameModule.kdaAssistWeight),
    [matchesA, gameModule]
  );

  const poolB = useMemo(
    () => computePickPool(matchesB, gameModule.pickKey, gameModule.kdaAssistWeight),
    [matchesB, gameModule]
  );

  const usageA = useMemo(
    () => gameModule.buildUsageBreakdown(matchesA),
    [gameModule, matchesA]
  );

  const usageB = useMemo(
    () => gameModule.buildUsageBreakdown(matchesB),
    [gameModule, matchesB]
  );

  const combinedUsageSlots = useMemo(() => {
    if (!usageA && !usageB) return [];
    const slotOrder = Array.from(
      new Set([
        ...(usageA?.items.map((i) => i.slot) ?? []),
        ...(usageB?.items.map((i) => i.slot) ?? []),
      ])
    );

    const mapA = new Map(usageA?.items.map((i) => [i.slot, i.average]) ?? []);
    const mapB = new Map(usageB?.items.map((i) => [i.slot, i.average]) ?? []);

    return slotOrder.map((slot) => ({
      slot,
      avgA: mapA.get(slot) ?? null,
      avgB: mapB.get(slot) ?? null,
    }));
  }, [usageA, usageB]);

  function handleSwapSides() {
    setPlayerAId(playerBId);
    setPlayerBId(playerAId);
  }

  return (
    <section className="space-y-6">
      {/* Barra superior de navegação e filtros */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-800 bg-slate-900/50 p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-xs font-semibold text-slate-200 transition hover:border-cyan-500/60 hover:text-cyan-300"
          >
            <ArrowLeft className="h-4 w-4" />
            Voltar ao grid
          </button>

          {availableGames.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {availableGames.map((game) => {
                const mod = getGamePerformanceModule(game);
                const active = selectedGame === game;
                return (
                  <button
                    key={game}
                    type="button"
                    onClick={() => setSelectedGame(game)}
                    className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold tracking-wider uppercase transition ${
                      active
                        ? mod.badgeClass
                        : 'border-slate-800 bg-slate-950/70 text-slate-400 hover:border-slate-700 hover:text-slate-200'
                    }`}
                  >
                    {game === 'Valorant' ? (
                      <Crosshair className="h-3.5 w-3.5" />
                    ) : game === 'LoL' ? (
                      <Swords className="h-3.5 w-3.5" />
                    ) : (
                      <Gamepad2 className="h-3.5 w-3.5" />
                    )}
                    {game}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex rounded-xl border border-slate-800 bg-slate-950 p-1">
            {(
              [
                { id: '7d', label: '7 dias' },
                { id: '30d', label: '30 dias' },
                { id: 'all', label: 'Tudo' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setPeriod(opt.id)}
                className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  period === opt.id
                    ? 'bg-cyan-500/20 text-cyan-300'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => void comparisonQuery.refetch()}
            disabled={comparisonQuery.isFetching}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-medium text-slate-300 transition hover:border-cyan-500/50 hover:text-cyan-300"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${
                comparisonQuery.isFetching ? 'animate-spin' : ''
              }`}
            />
            Atualizar
          </button>
        </div>
      </div>

      {/* Aviso se os dois jogadores não compartilham partidas na mesma modalidade */}
      {sharedGames.length === 0 && (
        <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/35 bg-amber-500/10 px-4 py-3 text-xs text-amber-200">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
          <span>
            Esses dois jogadores ainda não possuem partidas registradas na mesma modalidade. Troque um dos jogadores abaixo ou altere o filtro para comparar dados em comum.
          </span>
        </div>
      )}

      {/* Cabeçalho Confronto: Jogador A vs Jogador B */}
      <div className="grid grid-cols-1 items-center gap-4 rounded-2xl border border-slate-800 bg-gradient-to-r from-cyan-500/8 via-slate-900/90 to-fuchsia-500/8 p-5 lg:grid-cols-11">
        {/* Lado A (Ciano) */}
        <div className="space-y-3 lg:col-span-5">
          <select
            value={playerA.discord_id}
            onChange={(e) => setPlayerAId(e.target.value)}
            className="w-full rounded-xl border border-cyan-500/35 bg-slate-950/90 px-3 py-2 text-xs font-semibold text-cyan-200 outline-none focus:border-cyan-400"
          >
            {allPlayers.map((p) => (
              <option
                key={p.discord_id}
                value={p.discord_id}
                disabled={p.discord_id === playerB.discord_id}
              >
                {p.display_nick}
                {p.full_name ? ` (${p.full_name})` : ''}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-4">
            <div className="h-20 w-20 shrink-0 overflow-hidden rounded-2xl border-2 border-cyan-400/50 bg-slate-950">
              {playerA.avatar_url ? (
                <img
                  src={playerA.avatar_url}
                  alt={playerA.full_name || playerA.display_nick}
                  className="h-full w-full object-cover object-top"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center font-display text-2xl font-bold text-slate-500 uppercase">
                  {playerA.display_nick.slice(0, 2)}
                </div>
              )}
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="rounded bg-cyan-500/20 px-2 py-0.5 text-[10px] font-bold tracking-wider text-cyan-300 uppercase">
                  Jogador A
                </span>
                {playerA.division && (
                  <span className="rounded bg-slate-800 px-2 py-0.5 text-[10px] font-semibold text-slate-300 uppercase">
                    {playerA.division}
                  </span>
                )}
              </div>
              <h2 className="font-display mt-1 truncate text-2xl font-bold text-white uppercase sm:text-3xl">
                {playerA.display_nick}
              </h2>
              <p className="truncate text-xs text-slate-400">
                {playerA.full_name || 'Sem nome cadastrado'}
              </p>
              <p className="mt-1 text-xs text-slate-300">
                <strong>{coreA.matchesPlayed}</strong> jogos ({coreA.wins}V /{' '}
                {coreA.losses}D)
              </p>
            </div>
          </div>

          {coreA.recentForm.length > 0 && (
            <div className="flex flex-wrap items-center gap-1">
              {coreA.recentForm.slice(0, 8).map((res, idx) => (
                <span
                  key={idx}
                  className={`flex h-5 w-5 items-center justify-center rounded text-[10px] font-bold ${
                    res === 'W'
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : 'bg-rose-500/20 text-rose-300'
                  }`}
                >
                  {res === 'W' ? 'V' : 'D'}
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Centro VS + Placar de Atributos */}
        <div className="flex flex-col items-center justify-center gap-2 py-2 lg:col-span-1">
          <button
            type="button"
            onClick={handleSwapSides}
            className="inline-flex cursor-pointer items-center justify-center rounded-xl border border-slate-700 bg-slate-950 p-2.5 text-slate-300 transition hover:border-cyan-500/50 hover:text-cyan-300"
            title="Inverter lados"
          >
            <ArrowLeftRight className="h-4 w-4" />
          </button>
          <span className="font-display text-2xl font-bold tracking-widest text-slate-500">
            VS
          </span>
          <div className="rounded-lg border border-slate-800 bg-slate-950/90 px-2.5 py-1 font-mono text-xs">
            <span className="font-bold text-cyan-300">{leadCount.a}</span>
            <span className="mx-1 text-slate-600">-</span>
            <span className="font-bold text-fuchsia-300">{leadCount.b}</span>
          </div>
        </div>

        {/* Lado B (Fúcsia) */}
        <div className="space-y-3 lg:col-span-5">
          <select
            value={playerB.discord_id}
            onChange={(e) => setPlayerBId(e.target.value)}
            className="w-full rounded-xl border border-fuchsia-500/35 bg-slate-950/90 px-3 py-2 text-xs font-semibold text-fuchsia-200 outline-none focus:border-fuchsia-400"
          >
            {allPlayers.map((p) => (
              <option
                key={p.discord_id}
                value={p.discord_id}
                disabled={p.discord_id === playerA.discord_id}
              >
                {p.display_nick}
                {p.full_name ? ` (${p.full_name})` : ''}
              </option>
            ))}
          </select>

          <div className="flex flex-row-reverse items-center gap-4 text-right lg:flex-row-reverse">
            <div className="h-20 w-20 shrink-0 overflow-hidden rounded-2xl border-2 border-fuchsia-400/50 bg-slate-950">
              {playerB.avatar_url ? (
                <img
                  src={playerB.avatar_url}
                  alt={playerB.full_name || playerB.display_nick}
                  className="h-full w-full object-cover object-top"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center font-display text-2xl font-bold text-slate-500 uppercase">
                  {playerB.display_nick.slice(0, 2)}
                </div>
              )}
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center justify-end gap-1.5">
                {playerB.division && (
                  <span className="rounded bg-slate-800 px-2 py-0.5 text-[10px] font-semibold text-slate-300 uppercase">
                    {playerB.division}
                  </span>
                )}
                <span className="rounded bg-fuchsia-500/20 px-2 py-0.5 text-[10px] font-bold tracking-wider text-fuchsia-300 uppercase">
                  Jogador B
                </span>
              </div>
              <h2 className="font-display mt-1 truncate text-2xl font-bold text-white uppercase sm:text-3xl">
                {playerB.display_nick}
              </h2>
              <p className="truncate text-xs text-slate-400">
                {playerB.full_name || 'Sem nome cadastrado'}
              </p>
              <p className="mt-1 text-xs text-slate-300">
                <strong>{coreB.matchesPlayed}</strong> jogos ({coreB.wins}V /{' '}
                {coreB.losses}D)
              </p>
            </div>
          </div>

          {coreB.recentForm.length > 0 && (
            <div className="flex flex-wrap items-center justify-end gap-1">
              {coreB.recentForm.slice(0, 8).map((res, idx) => (
                <span
                  key={idx}
                  className={`flex h-5 w-5 items-center justify-center rounded text-[10px] font-bold ${
                    res === 'W'
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : 'bg-rose-500/20 text-rose-300'
                  }`}
                >
                  {res === 'W' ? 'V' : 'D'}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Corpo da comparação */}
      {comparisonQuery.isLoading ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-slate-800 bg-slate-900/40 py-16 text-slate-400">
          <Loader2 className="h-7 w-7 animate-spin text-cyan-400" />
          <p className="text-sm">Comparando estatísticas em {selectedGame}...</p>
        </div>
      ) : comparisonQuery.isError ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-rose-500/30 bg-rose-500/10 py-12 text-center">
          <AlertCircle className="h-7 w-7 text-rose-400" />
          <p className="text-sm text-rose-200">
            Erro ao carregar partidas para comparação:{' '}
            {comparisonQuery.error instanceof Error
              ? comparisonQuery.error.message
              : 'Falha desconhecida'}
          </p>
        </div>
      ) : matchesA.length === 0 && matchesB.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-800 bg-slate-900/30 px-6 py-16 text-center">
          <p className="text-sm font-medium text-slate-300">
            Nenhum dos dois jogadores possui partidas de {selectedGame} neste período.
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Tente ampliar o recorte para &ldquo;Tudo&rdquo; no filtro acima.
          </p>
        </div>
      ) : (
        <>
          {/* Bloco 1: Métricas Gerais */}
          <div className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900/50 p-5">
            <h3 className="font-display inline-flex items-center gap-2 text-base font-bold text-white uppercase">
              <Trophy className="h-4 w-4 text-amber-400" />
              Desempenho Geral ({selectedGame})
            </h3>
            <div className="space-y-2.5">
              {coreRows.map((row) => (
                <ComparisonRowItem key={row.key} row={row} />
              ))}
            </div>
          </div>

          {/* Bloco 2: Métricas Específicas da Modalidade */}
          {gameRows.length > 0 && (
            <div className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900/50 p-5">
              <h3 className="font-display inline-flex items-center gap-2 text-base font-bold text-white uppercase">
                <Gamepad2 className="h-4 w-4 text-cyan-400" />
                Indicadores de {gameModule.label}
              </h3>
              <div className="space-y-2.5">
                {gameRows.map((row) => (
                  <ComparisonRowItem key={row.key} row={row} />
                ))}
              </div>
            </div>
          )}

          {/* Bloco 3: Campos Numéricos Extras Detectados do Bot */}
          {dynamicRows.length > 0 && (
            <div className="space-y-3 rounded-2xl border border-cyan-500/25 bg-cyan-500/5 p-5">
              <h3 className="font-display inline-flex items-center gap-2 text-base font-bold text-white uppercase">
                <Sparkles className="h-4 w-4 text-cyan-400" />
                Métricas Adicionais do Bot
              </h3>
              <div className="space-y-2.5">
                {dynamicRows.map((row) => (
                  <ComparisonRowItem key={row.key} row={row} />
                ))}
              </div>
            </div>
          )}

          {/* Bloco 4: Pool de Picks (Lado a Lado) */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {[
              {
                title: `Top ${gameModule.pickLabel}s | ${playerA.display_nick}`,
                pool: poolA,
                accent: 'border-cyan-500/30',
                badge: 'text-cyan-300',
              },
              {
                title: `Top ${gameModule.pickLabel}s | ${playerB.display_nick}`,
                pool: poolB,
                accent: 'border-fuchsia-500/30',
                badge: 'text-fuchsia-300',
              },
            ].map((side) => (
              <div
                key={side.title}
                className={`rounded-2xl border ${side.accent} bg-slate-900/50 p-5`}
              >
                <h3 className="font-display mb-4 inline-flex items-center gap-2 text-base font-bold text-white uppercase">
                  <Award className={`h-4 w-4 ${side.badge}`} />
                  {side.title}
                </h3>

                {side.pool.length === 0 ? (
                  <p className="py-6 text-center text-xs text-slate-500">
                    Sem partidas registradas neste período.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {side.pool.slice(0, 4).map((pick) => (
                      <div
                        key={pick.name}
                        className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/70 px-4 py-3"
                      >
                        <div>
                          <p className="font-display text-base font-bold text-white uppercase">
                            {pick.name}
                          </p>
                          <p className="text-xs text-slate-400">
                            {pick.matches} {pick.matches === 1 ? 'jogo' : 'jogos'} ({pick.wins}V /{' '}
                            {pick.matches - pick.wins}D)
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="font-mono text-sm font-semibold text-slate-200">
                            {pick.avgKills}/{pick.avgDeaths}/{pick.avgAssists}
                          </p>
                          <p className={`text-[11px] font-semibold ${side.badge}`}>
                            KDA {pick.kda.toFixed(2)} | WR {pick.winRate}%
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Bloco 5: Comparação de Habilidades / Magias (quando houver telemetria) */}
          {combinedUsageSlots.length > 0 && (
            <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-5">
              <div className="mb-4">
                <h3 className="font-display inline-flex items-center gap-2 text-base font-bold text-white uppercase">
                  <Layers className="h-4 w-4 text-cyan-400" />
                  {usageA?.title || usageB?.title} (Média por partida)
                </h3>
                <p className="text-xs text-slate-500">
                  Comparativo de uso médio entre {playerA.display_nick} (Ciano) e{' '}
                  {playerB.display_nick} (Fúcsia).
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {combinedUsageSlots.map(({ slot, avgA, avgB }) => (
                  <div
                    key={slot}
                    className="rounded-xl border border-slate-800 bg-slate-950/70 p-4 text-center"
                  >
                    <span className="inline-block rounded-md bg-slate-800 px-2.5 py-0.5 font-display text-xs font-bold text-slate-200 uppercase">
                      {slot}
                    </span>
                    <div className="mt-3 flex items-baseline justify-center gap-2 font-display text-2xl font-bold">
                      <span className="text-cyan-300">
                        {avgA !== null ? avgA : '-'}
                      </span>
                      <span className="text-sm text-slate-600">vs</span>
                      <span className="text-fuchsia-300">
                        {avgB !== null ? avgB : '-'}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}