import { motion } from 'framer-motion';
import { Award, Crosshair, Crown, Flame, Shield, Swords } from 'lucide-react';
import type { MvpSlide } from '../../types/display';
import {
  BROADCAST_EASE,
  formatCompactDamage,
  getDivisionBadgeClass,
  getDivisionLabel,
  getGameTheme,
  getPeriodTheme,
} from './displayTheme';

interface MvpSlideViewProps {
  slide: MvpSlide;
}

export function MvpSlideView({ slide }: MvpSlideViewProps) {
  const { player, game, period, division } = slide;
  const gameTheme = getGameTheme(game);
  const periodTheme = getPeriodTheme(period);
  const isMonth = period === 'month';

  const secondaryStats =
    game === 'Valorant'
      ? [
          { label: 'ACS Médio', value: String(Math.round(player.avg_acs)) },
          { label: 'HS %', value: `${player.avg_hs}%` },
          ...(player.avg_adr > 0
            ? [{ label: 'ADR Médio', value: String(Math.round(player.avg_adr)) }]
            : []),
          { label: 'Win Rate', value: `${player.win_rate}%` },
          { label: 'Partidas', value: String(player.matches_played) },
        ]
      : [
          { label: 'Farm Médio', value: `${Math.round(player.avg_farm)} CS` },
          ...(player.avg_damage > 0
            ? [{ label: 'Dano Médio', value: formatCompactDamage(player.avg_damage) }]
            : []),
          ...(player.avg_vision > 0
            ? [{ label: 'Visão Média', value: String(player.avg_vision) }]
            : []),
          { label: 'Win Rate', value: `${player.win_rate}%` },
          { label: 'Partidas', value: String(player.matches_played) },
        ];

  return (
    <motion.section
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, scale: 0.985, transition: { duration: 0.22 } }}
      className="relative flex h-full w-full items-center justify-center overflow-hidden px-10 py-14 lg:px-20"
    >
      {/* Atmosfera de fundo (sem peso na GPU) */}
      <div
        className={`pointer-events-none absolute -top-24 -left-24 h-[520px] w-[520px] rounded-full blur-[120px] ${gameTheme.glowBg}`}
      />
      <div
        className={`pointer-events-none absolute -right-24 -bottom-24 h-[480px] w-[480px] rounded-full blur-[130px] ${
          isMonth ? 'bg-amber-500/20' : 'bg-cyan-500/15'
        }`}
      />

      {/* Marca d'água gigante ao fundo */}
      <motion.span
        initial={{ opacity: 0, x: 40 }}
        animate={{ opacity: 0.045, x: 0 }}
        transition={{ duration: 0.55, ease: BROADCAST_EASE }}
        className="font-display pointer-events-none absolute right-10 bottom-6 text-[11rem] leading-none font-bold tracking-tighter text-white uppercase select-none lg:text-[15rem]"
      >
        {isMonth ? 'MVP MÊS' : 'MVP'}
      </motion.span>

      <div className="relative z-10 grid w-full max-w-[1440px] grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-14">
        {/* 1º ELEMENTO (0.00s): FOTO DO JOGADOR */}
        <motion.div
          initial={{ opacity: 0, x: -72, scale: 0.94 }}
          animate={{ opacity: 1, x: 0, scale: 1 }}
          transition={{ duration: 0.36, delay: 0, ease: BROADCAST_EASE }}
          className="relative mx-auto flex w-full max-w-[460px] justify-center lg:col-span-5 lg:max-w-none"
        >
          <div
            className={`relative aspect-[4/5] w-full max-h-[74vh] overflow-hidden rounded-3xl border-2 ${periodTheme.frameBorder} bg-gradient-to-b from-slate-900 via-[#0b1325] to-[#060913] shadow-[0_0_80px_rgba(0,0,0,0.65)]`}
          >
            <div
              className={`pointer-events-none absolute inset-0 bg-gradient-to-tr ${periodTheme.frameGlow}`}
            />

            {player.avatar_url ? (
              <img
                src={player.avatar_url}
                alt={player.full_name}
                className="relative z-10 h-full w-full object-cover object-top"
              />
            ) : (
              <div className="relative z-10 flex h-full w-full flex-col items-center justify-center bg-slate-950/70">
                <span className="font-display text-8xl font-bold text-slate-700 uppercase">
                  {player.display_nick.slice(0, 2)}
                </span>
              </div>
            )}

            {/* Gradiente inferior + Selo de Score sobre a moldura */}
            <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-36 bg-gradient-to-t from-[#060913] via-[#060913]/65 to-transparent" />
            <div className="absolute right-5 bottom-5 left-5 z-30 flex items-end justify-between">
              <div>
                <p className="text-xs font-semibold tracking-[0.2em] text-slate-400 uppercase">
                  MVP Score
                </p>
                <p className={`font-display text-4xl font-bold ${periodTheme.accentText}`}>
                  {player.mvp_score}
                </p>
              </div>
              <div
                className={`flex h-12 w-12 items-center justify-center rounded-2xl border backdrop-blur-md ${periodTheme.scoreBg}`}
              >
                {isMonth ? <Crown className="h-6 w-6" /> : <Flame className="h-6 w-6" />}
              </div>
            </div>
          </div>
        </motion.div>

        {/* COLUNA DIREITA: INFORMAÇÕES ESCALONADAS */}
        <div className="flex flex-col lg:col-span-7">
          {/* 2º ELEMENTO (0.12s): MODALIDADE + PERÍODO + DIVISÃO */}
          <motion.div
            initial={{ opacity: 0, x: 48 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.28, delay: 0.12, ease: BROADCAST_EASE }}
            className="flex flex-wrap items-center gap-3"
          >
            <span
              className={`inline-flex items-center gap-2 rounded-xl border px-4 py-1.5 text-sm font-bold tracking-[0.18em] uppercase ${periodTheme.badgeClass}`}
            >
              {isMonth ? <Crown className="h-4 w-4" /> : <Award className="h-4 w-4" />}
              {periodTheme.mvpBadge}
            </span>

            <span
              className={`inline-flex items-center gap-2 rounded-xl border px-4 py-1.5 text-sm font-bold tracking-[0.16em] uppercase ${gameTheme.badgeClass}`}
            >
              {game === 'Valorant' ? (
                <Crosshair className="h-4 w-4" />
              ) : (
                <Swords className="h-4 w-4" />
              )}
              {gameTheme.label}
            </span>

            <span
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-1.5 text-sm font-bold tracking-[0.15em] uppercase ${getDivisionBadgeClass(
                division
              )}`}
            >
              <Shield className="h-3.5 w-3.5" />
              {getDivisionLabel(division)}
            </span>
          </motion.div>

          {/* 3º ELEMENTO (0.22s): NICK EM DESTAQUE */}
          <motion.h1
            initial={{ opacity: 0, x: 56 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.28, delay: 0.22, ease: BROADCAST_EASE }}
            className="font-display mt-5 truncate text-6xl leading-[1.02] font-bold tracking-tight text-white uppercase lg:text-8xl"
          >
            {player.display_nick}
          </motion.h1>

          {/* 4º ELEMENTO (0.34s): NOME COMPLETO + MAIN PICK */}
          <motion.div
            initial={{ opacity: 0, x: 48 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.26, delay: 0.34, ease: BROADCAST_EASE }}
            className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-2"
          >
            <p className="text-2xl font-medium text-slate-300 lg:text-3xl">
              {player.full_name}
            </p>
            {player.main_pick && (
              <span className="inline-flex items-center gap-2 rounded-lg border border-slate-700/80 bg-slate-900/80 px-3 py-1 text-sm text-slate-300">
                <span className="text-xs tracking-wider text-slate-500 uppercase">
                  {gameTheme.pickLabel}:
                </span>
                <strong className="font-semibold text-white">{player.main_pick}</strong>
              </span>
            )}
          </motion.div>

          {/* 5º ELEMENTO (0.46s -> conclui em 0.78s): FRAG E STATS DO PERÍODO */}
          <motion.div
            initial={{ opacity: 0, y: 28 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.32, delay: 0.46, ease: BROADCAST_EASE }}
            className="mt-8 space-y-4"
          >
            {/* Card Principal de Frag (K/D/A + KDA Ratio) */}
            <div className="rounded-3xl border border-slate-800/90 bg-slate-900/75 p-6 backdrop-blur-md">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-bold tracking-[0.22em] text-slate-400 uppercase">
                    {periodTheme.fragHeading}
                  </p>
                  <div className="font-display mt-2 flex items-baseline gap-3 text-5xl font-bold tracking-tight lg:text-6xl">
                    <span className="text-emerald-400">{player.avg_kills}</span>
                    <span className="text-3xl text-slate-600">/</span>
                    <span className="text-rose-400">{player.avg_deaths}</span>
                    <span className="text-3xl text-slate-600">/</span>
                    <span className="text-sky-400">{player.avg_assists}</span>
                  </div>
                  <p className="mt-1 text-xs tracking-widest text-slate-500 uppercase">
                    Abates / Mortes / Assistências por partida
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-700/80 bg-slate-950/80 px-6 py-4 text-right">
                  <p className="text-xs font-bold tracking-[0.2em] text-slate-400 uppercase">
                    KDA Ratio
                  </p>
                  <p className={`font-display mt-1 text-5xl font-bold ${periodTheme.accentText}`}>
                    {player.kda.toFixed(2)}
                  </p>
                </div>
              </div>
            </div>

            {/* Grade de Estatísticas Complementares */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-5">
              {secondaryStats.map((stat) => (
                <div
                  key={stat.label}
                  className="rounded-2xl border border-slate-800/80 bg-slate-900/55 px-4 py-3.5"
                >
                  <p className="text-[11px] font-semibold tracking-[0.16em] text-slate-400 uppercase">
                    {stat.label}
                  </p>
                  <p className="font-display mt-1 text-2xl font-bold text-white lg:text-3xl">
                    {stat.value}
                  </p>
                </div>
              ))}
            </div>
          </motion.div>
        </div>
      </div>
    </motion.section>
  );
}