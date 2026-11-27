import { useState } from 'react';
import { LogOut, Monitor, ShieldCheck, Trophy, Users } from 'lucide-react';
import { PlayersManager } from '../components/admin/PlayerManager';
import { useAuth } from '../contexts/AuthContext';
import { TournamentsManager } from '../components/admin/TournamentsManager';

type AdminTab = 'players' | 'tournaments';

export function AdminPage() {
  const { user, signOut } = useAuth();
  const [activeTab, setActiveTab] = useState<AdminTab>('players');

  return (
    <div className="min-h-screen bg-[#060913] text-slate-100">
      <header className="sticky top-0 z-20 border-b border-slate-800/80 bg-[#060913]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-cyan-500/30 bg-cyan-500/10 text-cyan-400">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h1 className="font-display text-xl font-bold tracking-wider text-white uppercase">
                Inatel eSports
              </h1>
              <p className="text-xs text-slate-400">
                Logado como <span className="text-slate-200">{user?.email}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <a
              href="/"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-medium text-slate-200 transition hover:border-cyan-500/50 hover:text-cyan-300"
            >
              <Monitor className="h-4 w-4" />
              Abrir Telão
            </a>
            <button
              type="button"
              onClick={signOut}
              className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3.5 py-2 text-xs font-medium text-rose-300 transition hover:bg-rose-500/20"
            >
              <LogOut className="h-4 w-4" />
              Sair
            </button>
          </div>
        </div>

        <div className="mx-auto flex max-w-7xl gap-2 px-6">
          <button
            type="button"
            onClick={() => setActiveTab('players')}
            className={`inline-flex cursor-pointer items-center gap-2 border-b-2 px-4 py-3 text-sm font-medium transition ${
              activeTab === 'players'
                ? 'border-cyan-400 text-cyan-300'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Users className="h-4 w-4" />
            Jogadores (Roster)
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('tournaments')}
            className={`inline-flex cursor-pointer items-center gap-2 border-b-2 px-4 py-3 text-sm font-medium transition ${
              activeTab === 'tournaments'
                ? 'border-cyan-400 text-cyan-300'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Trophy className="h-4 w-4" />
            Torneios & Anúncios
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-6 py-8">
        {activeTab === 'players' ? <PlayersManager /> : <TournamentsManager />}
      </main>
    </div>
  );
}