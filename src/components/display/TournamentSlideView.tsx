import { motion } from 'framer-motion';
import { Calendar, Clock, QrCode, Trophy } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import type { TournamentSlide } from '../../types/display';
import { BROADCAST_EASE, formatCountdownLabel } from './displayTheme';

interface TournamentSlideViewProps {
  slide: TournamentSlide;
}

function formatFullEventDate(isoDate: string): { dateText: string; timeText: string } {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) {
    return { dateText: 'Data a confirmar', timeText: '' };
  }

  const dateText = new Intl.DateTimeFormat('pt-BR', {
    weekday: 'long',
    day: '2-digit',
    month: 'long',
  }).format(date);

  const timeText = new Intl.DateTimeFormat('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);

  return { dateText, timeText };
}

export function TournamentSlideView({ slide }: TournamentSlideViewProps) {
  const { tournament } = slide;
  const { dateText, timeText } = formatFullEventDate(tournament.event_date);
  const countdown = formatCountdownLabel(tournament.event_date);

  return (
    <motion.section
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, scale: 0.99, transition: { duration: 0.25 } }}
      className="relative flex h-full w-full items-center justify-center overflow-hidden px-10 py-14 lg:px-20"
    >
      {/* Banner em tela cheia com zoom suave cinematográfico */}
      <motion.img
        src={tournament.banner_url}
        alt={tournament.title}
        initial={{ scale: 1.06, opacity: 0.4 }}
        animate={{ scale: 1, opacity: 0.55 }}
        transition={{ duration: 0.9, ease: BROADCAST_EASE }}
        className="absolute inset-0 h-full w-full object-cover"
      />

      {/* Máscaras de contraste para leitura impecável na TV */}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#060913] via-[#060913]/85 to-[#060913]/55" />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#060913] via-transparent to-[#060913]/70" />

      <div className="relative z-10 grid w-full max-w-[1440px] grid-cols-1 items-center gap-12 lg:grid-cols-12">
        {/* Coluna de Informações do Evento */}
        <div
          className={
            tournament.qr_target_url ? 'lg:col-span-8' : 'mx-auto max-w-4xl lg:col-span-12'
          }
        >
          {/* Badges de Próximo Torneio + Modalidade + Contagem */}
          <motion.div
            initial={{ opacity: 0, x: -40 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.3, delay: 0.08, ease: BROADCAST_EASE }}
            className="flex flex-wrap items-center gap-3"
          >
            <span className="inline-flex items-center gap-2 rounded-xl border border-amber-400/50 bg-amber-400/15 px-4 py-1.5 text-sm font-bold tracking-[0.2em] text-amber-200 uppercase backdrop-blur-md">
              <Trophy className="h-4 w-4" />
              Próximo Torneio
            </span>

            {tournament.game && (
              <span className="rounded-xl border border-cyan-400/40 bg-cyan-500/15 px-4 py-1.5 text-sm font-bold tracking-[0.18em] text-cyan-200 uppercase backdrop-blur-md">
                {tournament.game}
              </span>
            )}

            <span className="rounded-xl bg-amber-400 px-4 py-1.5 text-sm font-extrabold tracking-[0.16em] text-slate-950 uppercase">
              {countdown}
            </span>
          </motion.div>

          {/* Título */}
          <motion.h1
            initial={{ opacity: 0, x: -48 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.32, delay: 0.2, ease: BROADCAST_EASE }}
            className="font-display mt-6 text-5xl leading-[1.05] font-bold tracking-tight text-white uppercase lg:text-7xl"
          >
            {tournament.title}
          </motion.h1>

          {/* Subtítulo */}
          {tournament.subtitle && (
            <motion.p
              initial={{ opacity: 0, x: -36 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.28, delay: 0.32, ease: BROADCAST_EASE }}
              className="mt-4 max-w-3xl text-xl leading-relaxed text-slate-200 lg:text-2xl"
            >
              {tournament.subtitle}
            </motion.p>
          )}

          {/* Data e Horário */}
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, delay: 0.44, ease: BROADCAST_EASE }}
            className="mt-8 flex flex-wrap items-center gap-4"
          >
            <div className="inline-flex items-center gap-3 rounded-2xl border border-slate-700/80 bg-slate-950/80 px-5 py-3.5 backdrop-blur-md">
              <Calendar className="h-6 w-6 text-amber-400" />
              <div>
                <p className="text-[11px] font-semibold tracking-[0.18em] text-slate-400 uppercase">
                  Data do Evento
                </p>
                <p className="font-display text-xl font-bold text-white capitalize lg:text-2xl">
                  {dateText}
                </p>
              </div>
            </div>

            {timeText && (
              <div className="inline-flex items-center gap-3 rounded-2xl border border-slate-700/80 bg-slate-950/80 px-5 py-3.5 backdrop-blur-md">
                <Clock className="h-6 w-6 text-cyan-400" />
                <div>
                  <p className="text-[11px] font-semibold tracking-[0.18em] text-slate-400 uppercase">
                    Horário
                  </p>
                  <p className="font-display text-xl font-bold text-white lg:text-2xl">
                    {timeText}
                  </p>
                </div>
              </div>
            )}
          </motion.div>
        </div>

        {/* Coluna do QR Code de Alto Contraste */}
        {tournament.qr_target_url && (
          <motion.aside
            initial={{ opacity: 0, scale: 0.88, y: 24 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.36, delay: 0.38, ease: BROADCAST_EASE }}
            className="flex justify-center lg:col-span-4 lg:justify-end"
          >
            <div className="flex flex-col items-center rounded-3xl border-2 border-white/20 bg-white p-6 text-center text-slate-950 shadow-[0_25px_80px_rgba(0,0,0,0.75)]">
              <div className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-slate-950 px-3.5 py-1 text-[11px] font-bold tracking-[0.18em] text-cyan-300 uppercase">
                <QrCode className="h-3.5 w-3.5" />
                Aponte a Câmera
              </div>

              <QRCodeSVG
                value={tournament.qr_target_url}
                size={230}
                level="M"
                includeMargin={false}
              />

              <p className="font-display mt-4 max-w-[230px] text-2xl font-bold tracking-wide text-slate-950 uppercase">
                {tournament.qr_label || 'Inscreva-se'}
              </p>
            </div>
          </motion.aside>
        )}
      </div>
    </motion.section>
  );
}