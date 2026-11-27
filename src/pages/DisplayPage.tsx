import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence } from 'framer-motion';
import {
  ChevronLeft,
  ChevronRight,
  Loader2,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RefreshCw,
  Settings,
  WifiOff,
} from 'lucide-react';
import { useDisplayPlaylist } from '../hooks/useDisplayPlaylist';
import { MvpSlideView } from '../components/display/MvpSlideView';
import { RankingSlideView } from '../components/display/RankingSlideView';
import { TournamentSlideView } from '../components/display/TournamentSlideView';
import { getGameTheme } from '../components/display/displayTheme';
import type { DisplaySlide } from '../types/display';

function getProgressGradient(slide: DisplaySlide | null): string {
  if (!slide) return 'from-cyan-400 via-sky-400 to-indigo-400';
  if (slide.type === 'tournament') return 'from-amber-400 via-orange-400 to-amber-200';
  if (slide.period === 'month') return 'from-amber-400 via-yellow-300 to-amber-500';
  return getGameTheme(slide.game).progressGradient;
}

export function DisplayPage() {
  const {
    currentSlide,
    currentIndex,
    totalSlides,
    isLoading,
    isError,
    isFetching,
    isPaused,
    goToNext,
    goToPrev,
    togglePause,
    forceRefresh,
  } = useDisplayPlaylist();

  const [controlsVisible, setControlsVisible] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const hideTimerRef = useRef<number | null>(null);

  const toggleFullscreen = useCallback(async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Alguns navegadores bloqueiam fullscreen sem gesto direto do usuário
    }
  }, []);

  useEffect(() => {
    function onFullscreenChange() {
      setIsFullscreen(Boolean(document.fullscreenElement));
    }

    function onKeyDown(event: KeyboardEvent) {
      if (event.key.toLowerCase() === 'f') {
        void toggleFullscreen();
      }
    }

    document.addEventListener('fullscreenchange', onFullscreenChange);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('fullscreenchange', onFullscreenChange);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [toggleFullscreen]);

  function handleMouseMove() {
    setControlsVisible(true);
    if (hideTimerRef.current) {
      window.clearTimeout(hideTimerRef.current);
    }
    hideTimerRef.current = window.setTimeout(() => {
      setControlsVisible(false);
    }, 3000);
  }

  useEffect(() => {
    return () => {
      if (hideTimerRef.current) {
        window.clearTimeout(hideTimerRef.current);
      }
    };
  }, []);

  return (
    <main
      onMouseMove={handleMouseMove}
      className={`relative h-screen w-screen overflow-hidden bg-[#060913] text-slate-100 select-none ${
        controlsVisible ? 'cursor-default' : 'cursor-none'
      }`}
    >
      {/* Marca discreta fixa de broadcast no topo esquerdo */}
      <div className="pointer-events-none fixed top-6 left-8 z-30 flex items-center gap-3">
        <span className="h-2.5 w-2.5 rounded-full bg-cyan-400 shadow-[0_0_12px_rgba(34,211,238,0.9)]" />
        <span className="font-display text-sm font-bold tracking-[0.28em] text-slate-300/90 uppercase">
          Inatel eSports
        </span>
      </div>

      {/* Indicador discreto caso a última atualização silenciosa falhe */}
      {isError && totalSlides > 0 && (
        <div className="fixed top-5 right-8 z-40 inline-flex items-center gap-2 rounded-full border border-amber-500/40 bg-amber-500/15 px-3 py-1 text-xs font-medium text-amber-300 backdrop-blur-sm">
          <WifiOff className="h-3.5 w-3.5" />
          Modo cache (reconectando...)
        </div>
      )}

      {/* Palco dos slides com transições Framer Motion */}
      {isLoading && totalSlides === 0 ? (
        <div className="flex h-full w-full flex-col items-center justify-center gap-4">
          <Loader2 className="h-10 w-10 animate-spin text-cyan-400" />
          <p className="font-display text-lg tracking-widest text-slate-300 uppercase">
            Carregando Telão Inatel eSports...
          </p>
        </div>
      ) : !currentSlide ? (
        <div className="flex h-full w-full flex-col items-center justify-center gap-4 px-8 text-center">
          <span className="rounded-full border border-cyan-500/30 bg-cyan-500/10 px-4 py-1 text-xs font-semibold tracking-[0.25em] text-cyan-300 uppercase">
            Standby
          </span>
          <h1 className="font-display text-6xl font-bold tracking-wider text-white uppercase">
            Inatel eSports
          </h1>
          <p className="max-w-lg text-sm text-slate-400">
            Nenhum treino ativo ou torneio encontrado no momento. Assim que um jogador ativo registrar partidas ou um torneio for publicado no Painel Manager, o telão inicia automaticamente.
          </p>
        </div>
      ) : (
        <AnimatePresence mode="wait">
          {currentSlide.type === 'mvp' && (
            <MvpSlideView key={currentSlide.id} slide={currentSlide} />
          )}
          {currentSlide.type === 'ranking' && (
            <RankingSlideView key={currentSlide.id} slide={currentSlide} />
          )}
          {currentSlide.type === 'tournament' && (
            <TournamentSlideView key={currentSlide.id} slide={currentSlide} />
          )}
        </AnimatePresence>
      )}

      {/* Barra de progresso do slide atual no rodapé */}
      {currentSlide && totalSlides > 1 && (
        <div className="fixed right-0 bottom-0 left-0 z-30 h-1.5 bg-slate-900/90">
          <div
            key={`${currentSlide.id}-${currentIndex}-${isPaused ? 'paused' : 'play'}`}
            className={`h-full bg-gradient-to-r ${getProgressGradient(currentSlide)}`}
            style={{
              width: isPaused ? '100%' : undefined,
              animation: isPaused
                ? 'none'
                : `slide-progress ${currentSlide.durationSec}s linear forwards`,
            }}
          />
        </div>
      )}

      {/* Barra flutuante de controle (só aparece ao mexer o mouse) */}
      <div
        className={`fixed bottom-5 left-1/2 z-40 flex -translate-x-1/2 items-center gap-2 rounded-2xl border border-slate-700/80 bg-slate-950/90 px-4 py-2.5 shadow-2xl backdrop-blur-md transition-opacity duration-300 ${
          controlsVisible ? 'opacity-100' : 'pointer-events-none opacity-0'
        }`}
      >
        <span className="mr-2 font-mono text-xs text-slate-400">
          {totalSlides > 0 ? `${currentIndex + 1} / ${totalSlides}` : '0 / 0'}
        </span>

        <button
          type="button"
          onClick={goToPrev}
          disabled={totalSlides <= 1}
          className="cursor-pointer rounded-lg p-1.5 text-slate-300 transition hover:bg-slate-800 hover:text-white disabled:opacity-40"
          title="Slide anterior (←)"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={togglePause}
          disabled={totalSlides <= 1}
          className="cursor-pointer rounded-lg bg-cyan-500/15 p-1.5 text-cyan-300 transition hover:bg-cyan-500 hover:text-slate-950 disabled:opacity-40"
          title={isPaused ? 'Retomar (Espaço)' : 'Pausar (Espaço)'}
        >
          {isPaused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
        </button>

        <button
          type="button"
          onClick={goToNext}
          disabled={totalSlides <= 1}
          className="cursor-pointer rounded-lg p-1.5 text-slate-300 transition hover:bg-slate-800 hover:text-white disabled:opacity-40"
          title="Próximo slide (→)"
        >
          <ChevronRight className="h-4 w-4" />
        </button>

        <div className="mx-1 h-4 w-px bg-slate-800" />

        <button
          type="button"
          onClick={forceRefresh}
          disabled={isFetching}
          className="cursor-pointer rounded-lg p-1.5 text-slate-300 transition hover:bg-slate-800 hover:text-cyan-300"
          title="Atualizar dados agora (R)"
        >
          <RefreshCw className={`h-4 w-4 ${isFetching ? 'animate-spin' : ''}`} />
        </button>

        <button
          type="button"
          onClick={toggleFullscreen}
          className="cursor-pointer rounded-lg p-1.5 text-slate-300 transition hover:bg-slate-800 hover:text-cyan-300"
          title="Tela cheia (F)"
        >
          {isFullscreen ? (
            <Minimize2 className="h-4 w-4" />
          ) : (
            <Maximize2 className="h-4 w-4" />
          )}
        </button>

        <Link
          to="/admin"
          className="ml-1 inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-200 transition hover:border-cyan-500/50 hover:text-cyan-300"
          title="Ir para o Painel Manager"
        >
          <Settings className="h-3.5 w-3.5" />
          Manager
        </Link>
      </div>
    </main>
  );
}