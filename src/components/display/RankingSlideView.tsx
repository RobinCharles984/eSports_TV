import { motion } from 'framer-motion';
import { Crosshair, Crown, Shield, Swords, Trophy } from 'lucide-react';
import type { RankingSlide } from '../../types/display';
import {
  BROADCAST_EASE,
  getDivisionBadgeClass,
  getDivisionLabel,
  getGameTheme,
  getPeriodTheme,
} from './displayTheme';

interface RankingSlideViewProps {
  slide: RankingSlide;
}

export function RankingSlideView({ slide }: RankingSlideViewProps) {
  const { game, period, division, entries } = slide;
  const gameTheme = getGameTheme(game);
  const periodTheme = getPeriodTheme(period);
  const isMonth = period === 'month';
  const showPlayerDivisionTag = division === 'geral';

  return (
    <motion.section
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, y: -16, transition: { duration: 0.22 } }}
      className="relative flex h-full w-full flex-col justify-center overflow-hidden px-10 py-14 lg:px-20"
    >
      {/* Fundo sutil */}
      <div
        className={`pointer-events-none absolute -top-28 right-1/4 h-[420px] w-[420px] rounded-full blur-[130px] ${gameTheme.glowBg}`}
      />

      <div className="relative z-10 mx-auto flex w-full max-w-[1380px] flex-col gap-7">
        {/* Cabeçalho do Ranking */}
        <motion.header
          initial={{ opacity: 0, y: -24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, ease: BROADCAST_EASE }}
          className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-800/90 pb-5"
        >
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <span
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1 text-xs font-bold tracking-[0.18em] uppercase ${periodTheme.badgeClass}`}
              >
                <Trophy className="h-3.5 w-3.5" />
                {periodTheme.rankingBadge}
              </span>
              <span
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1 text-xs font-bold tracking-[0.16em] uppercase ${gameTheme.badgeClass}`}
              >
                {game === 'Valorant' ? (
                  <Crosshair className="h-3.5 w-3.5" />
                ) : (
                  <Swords className="h-3.5 w-3.5" />
                )}
                {gameTheme.label}
              </span>
              <span
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1 text-xs font-bold tracking-[0.16em] uppercase ${getDivisionBadgeClass(
                  division
                )}`}
              >
                <Shield className="h-3.5 w-3.5" />
                {getDivisionLabel(division)}
              </span>
            </div>

            <h2 className="font-display mt-3 text-4xl font-bold tracking-wide text-white uppercase lg:text-6xl">
              Top {entries.length} • {game} {getDivisionLabel(division)}
            </h2>
          </div>

          <p className="text-xs font-semibold tracking-[0.2em] text-slate-400 uppercase">
            {isMonth ? 'Últimos 30 dias de treino' : 'Últimos 7 dias de treino'}
          </p>
        </motion.header>

        {/* Lista Ranqueada */}
        <div className="space-y-3">
          {entries.map((entry, idx) => {
            const isLeader = entry.rank_position === 1;
            const primaryMetricLabel = game === 'Valorant' ? 'ACS' : 'Farm';
            const primaryMetricValue =
              game === 'Valorant'
                ? String(Math.round(entry.avg_acs))
                : `${Math.round(entry.avg_farm)} CS`;

            return (
              <motion.article
                key={entry.discord_id}
                initial={{ opacity: 0, x: -48 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{
                  duration: 0.28,
                  delay: 0.14 + idx * 0.08,
                  ease: BROADCAST_EASE,
                }}
                className={`grid grid-cols-12 items-center gap-4 rounded-2xl border px-5 py-3.5 backdrop-blur-md lg:px-7 lg:py-4 ${
                  isLeader
                    ? isMonth
                      ? 'border-amber-400/50 bg-gradient-to-r from-amber-500/15 via-slate-900/90 to-slate-900/80 shadow-[0_0_40px_rgba(245,158,11,0.12)]'
                      : 'border-cyan-400/50 bg-gradient-to-r from-cyan-500/15 via-slate-900/90 to-slate-900/80 shadow-[0_0_40px_rgba(34,211,238,0.12)]'
                    : 'border-slate-800/90 bg-slate-900/65'
                }`}
              >
                {/* Posição + Avatar + Identidade */}
                <div className="col-span-6 flex items-center gap-4 lg:col-span-5">
                  <div className="flex w-12 shrink-0 items-center justify-center">
                    {isLeader ? (
                      <div
                        className={`flex h-11 w-11 items-center justify-center rounded-xl border ${periodTheme.scoreBg}`}
                      >
                        <Crown className="h-5 w-5" />
                      </div>
                    ) : (
                      <span className="font-display text-3xl font-bold text-slate-400">
                        #{entry.rank_position}
                      </span>
                    )}
                  </div>

                  <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl border border-slate-700/80 bg-slate-950">
                    {entry.avatar_url ? (
                      <img
                        src={entry.avatar_url}
                        alt={entry.full_name}
                        className="h-full w-full object-cover object-top"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center font-display text-lg font-bold text-slate-500 uppercase">
                        {entry.display_nick.slice(0, 2)}
                      </div>
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <h3 className="font-display truncate text-2xl font-bold text-white uppercase lg:text-3xl">
                        {entry.display_nick}
                      </h3>
                      {showPlayerDivisionTag && (
                        <span
                          className={`shrink-0 rounded-md border px-2 py-0.5 text-[10px] font-bold tracking-wider uppercase ${getDivisionBadgeClass(
                            entry.division
                          )}`}
                        >
                          {entry.division === 'feminino' ? 'FEM' : 'MASC'}
                        </span>
                      )}
                    </div>
                    <p className="truncate text-sm text-slate-400">
                      {entry.full_name}
                      {entry.main_pick ? ` • ${entry.main_pick}` : ''}
                    </p>
                  </div>
                </div>

                {/* Frag Médio (K/D/A) */}
                <div className="col-span-3 text-center lg:col-span-2">
                  <p className="text-[10px] font-bold tracking-[0.18em] text-slate-500 uppercase">
                    K / D / A
                  </p>
                  <p className="font-display mt-0.5 text-xl font-bold text-slate-100 lg:text-2xl">
                    <span className="text-emerald-400">{entry.avg_kills}</span>
                    <span className="mx-1 text-slate-600">/</span>
                    <span className="text-rose-400">{entry.avg_deaths}</span>
                    <span className="mx-1 text-slate-600">/</span>
                    <span className="text-sky-400">{entry.avg_assists}</span>
                  </p>
                </div>

                {/* Métrica Principal do Jogo (ACS / Farm) */}
                <div className="hidden text-center lg:col-span-2 lg:block">
                  <p className="text-[10px] font-bold tracking-[0.18em] text-slate-500 uppercase">
                    {primaryMetricLabel}
                  </p>
                  <p className="font-display mt-0.5 text-2xl font-bold text-white">
                    {primaryMetricValue}
                  </p>
                </div>

                {/* Win Rate + Jogos */}
                <div className="hidden text-center md:col-span-2 md:block lg:col-span-1">
                  <p className="text-[10px] font-bold tracking-[0.18em] text-slate-500 uppercase">
                    Win Rate
                  </p>
                  <p className="font-display mt-0.5 text-xl font-bold text-slate-200">
                    {entry.win_rate}%
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {entry.matches_played} {entry.matches_played === 1 ? 'jogo' : 'jogos'}
                  </p>
                </div>

                {/* MVP Score */}
                <div className="col-span-3 text-right md:col-span-1 lg:col-span-2">
                  <p className="text-[10px] font-bold tracking-[0.18em] text-slate-500 uppercase">
                    Score
                  </p>
                  <p
                    className={`font-display mt-0.5 text-3xl font-bold ${
                      isLeader ? periodTheme.accentText : 'text-white'
                    }`}
                  >
                    {entry.mvp_score}
                  </p>
                </div>
              </motion.article>
            );
          })}
        </div>
      </div>
    </motion.section>
  );
}