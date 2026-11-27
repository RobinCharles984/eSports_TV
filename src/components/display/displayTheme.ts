import type {
  GameType,
  LeaderboardDivision,
  PeriodType,
} from '../../types/esports';

export const BROADCAST_EASE = [0.22, 1, 0.36, 1] as const;

export function getDivisionLabel(division: LeaderboardDivision): string {
  if (division === 'masculino') return 'Masculino';
  if (division === 'feminino') return 'Feminino';
  return 'Geral';
}

export function getDivisionBadgeClass(division: LeaderboardDivision): string {
  if (division === 'feminino') {
    return 'border-fuchsia-400/40 bg-fuchsia-500/15 text-fuchsia-200';
  }
  if (division === 'masculino') {
    return 'border-cyan-400/40 bg-cyan-500/15 text-cyan-200';
  }
  return 'border-indigo-400/40 bg-indigo-500/15 text-indigo-200';
}

export function getGameTheme(game: GameType) {
  if (game === 'Valorant') {
    return {
      label: 'VALORANT',
      accentText: 'text-rose-400',
      badgeClass: 'border-rose-500/40 bg-rose-500/15 text-rose-200',
      glowBg: 'bg-rose-500/20',
      progressGradient: 'from-rose-500 via-orange-400 to-amber-300',
      pickLabel: 'Agente Principal',
    };
  }

  return {
    label: 'LEAGUE OF LEGENDS',
    accentText: 'text-sky-400',
    badgeClass: 'border-sky-500/40 bg-sky-500/15 text-sky-200',
    glowBg: 'bg-sky-500/20',
    progressGradient: 'from-sky-400 via-cyan-400 to-amber-300',
    pickLabel: 'Campeão Principal',
  };
}

export function getPeriodTheme(period: PeriodType) {
  if (period === 'month') {
    return {
      mvpBadge: 'MVP DO MÊS',
      rankingBadge: 'RANKING DO MÊS',
      fragHeading: 'Frag do Mês (Média)',
      badgeClass: 'border-amber-400/50 bg-amber-400/15 text-amber-200',
      frameBorder: 'border-amber-400/50',
      frameGlow: 'from-amber-400/30 via-amber-500/10 to-transparent',
      accentText: 'text-amber-300',
      scoreBg: 'border-amber-400/40 bg-amber-500/15 text-amber-200',
    };
  }

  return {
    mvpBadge: 'MVP DA SEMANA',
    rankingBadge: 'RANKING DA SEMANA',
    fragHeading: 'Frag da Semana (Média)',
    badgeClass: 'border-cyan-400/50 bg-cyan-400/15 text-cyan-200',
    frameBorder: 'border-cyan-400/50',
    frameGlow: 'from-cyan-400/30 via-sky-500/10 to-transparent',
    accentText: 'text-cyan-300',
    scoreBg: 'border-cyan-400/40 bg-cyan-500/15 text-cyan-200',
  };
}

export function formatCompactDamage(value: number): string {
  if (value >= 1000) {
    return `${(value / 1000).toFixed(1)}k`;
  }
  return String(Math.round(value));
}

export function formatCountdownLabel(isoDate: string): string {
  const target = new Date(isoDate);
  if (Number.isNaN(target.getTime())) return 'Em breve';

  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfTarget = new Date(
    target.getFullYear(),
    target.getMonth(),
    target.getDate()
  ).getTime();

  const diffDays = Math.round((startOfTarget - startOfToday) / (1000 * 60 * 60 * 24));

  if (diffDays < 0) return 'Em andamento';
  if (diffDays === 0) return 'É HOJE!';
  if (diffDays === 1) return 'AMANHÃ';
  return `FALTAM ${diffDays} DIAS`;
}