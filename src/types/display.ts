import type {
  GameType,
  LeaderboardDivision,
  LeaderboardEntry,
  PeriodType,
  Tournament,
} from './esports';

export interface MvpSlide {
  id: string;
  type: 'mvp';
  game: GameType;
  period: PeriodType;
  division: LeaderboardDivision;
  player: LeaderboardEntry;
  durationSec: number;
}

export interface RankingSlide {
  id: string;
  type: 'ranking';
  game: GameType;
  period: PeriodType;
  division: LeaderboardDivision;
  entries: LeaderboardEntry[];
  durationSec: number;
}

export interface TournamentSlide {
  id: string;
  type: 'tournament';
  tournament: Tournament;
  durationSec: number;
}

export type DisplaySlide = MvpSlide | RankingSlide | TournamentSlide;