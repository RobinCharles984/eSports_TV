import { useCallback, useEffect, useRef, useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { fetchDisplayPlaylist, getSlideImageUrls } from '../lib/displayService';
import type { DisplaySlide } from '../types/display';

const REFRESH_INTERVAL_MS = 1000 * 60 * 5; // 5 minutos
const MIN_CYCLE_REFETCH_GAP_MS = 1000 * 60; // Evita spam se a playlist for curta

function preloadUrls(urls: string[]) {
  for (const url of urls) {
    const img = new window.Image();
    img.decoding = 'async';
    img.src = url;
  }
}

export function useDisplayPlaylist() {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  const {
    data: slides = [],
    isLoading,
    isError,
    isFetching,
    dataUpdatedAt,
    refetch,
  } = useQuery({
    queryKey: ['display-playlist'],
    queryFn: fetchDisplayPlaylist,
    placeholderData: keepPreviousData,
    refetchInterval: REFRESH_INTERVAL_MS,
    refetchIntervalInBackground: true,
    retry: 3,
    retryDelay: (attempt) => Math.min(1000 * 2 ** attempt, 15000),
  });

  // Garante índice válido caso a quantidade de slides mude após um refresh
  const safeIndex = slides.length > 0 ? currentIndex % slides.length : 0;
  const currentSlide: DisplaySlide | null = slides[safeIndex] ?? null;

  const dataUpdatedAtRef = useRef(dataUpdatedAt);
  dataUpdatedAtRef.current = dataUpdatedAt;

  const goToNext = useCallback(() => {
    if (slides.length === 0) return;

    setCurrentIndex((prev) => {
      const next = (prev + 1) % slides.length;
      if (
        next === 0 &&
        Date.now() - dataUpdatedAtRef.current > MIN_CYCLE_REFETCH_GAP_MS
      ) {
        void refetch();
      }
      return next;
    });
  }, [slides.length, refetch]);

  const goToPrev = useCallback(() => {
    if (slides.length === 0) return;
    setCurrentIndex((prev) => (prev - 1 + slides.length) % slides.length);
  }, [slides.length]);

  const togglePause = useCallback(() => {
    setIsPaused((prev) => !prev);
  }, []);

  // Preload das imagens do slide atual e do próximo para transição sem piscadas
  useEffect(() => {
    if (slides.length === 0) return;
    const nextSlide = slides[(safeIndex + 1) % slides.length];
    preloadUrls([
      ...getSlideImageUrls(currentSlide ?? undefined),
      ...getSlideImageUrls(nextSlide),
    ]);
  }, [slides, safeIndex, currentSlide]);

  // Temporizador automático do slide atual
  useEffect(() => {
    if (isPaused || !currentSlide || slides.length <= 1) return;

    const timerId = window.setTimeout(() => {
      goToNext();
    }, currentSlide.durationSec * 1000);

    return () => window.clearTimeout(timerId);
  }, [isPaused, currentSlide, slides.length, safeIndex, goToNext]);

  // Atalhos de teclado úteis para staff testar no PC do laboratório
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.code === 'Space') {
        event.preventDefault();
        togglePause();
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        goToNext();
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        goToPrev();
      } else if (event.key.toLowerCase() === 'r') {
        void refetch();
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [goToNext, goToPrev, togglePause, refetch]);

  return {
    slides,
    currentSlide,
    currentIndex: safeIndex,
    totalSlides: slides.length,
    isLoading,
    isError,
    isFetching,
    isPaused,
    lastUpdatedAt: dataUpdatedAt,
    goToNext,
    goToPrev,
    togglePause,
    forceRefresh: () => void refetch(),
  };
}