import type { LiveVoiceState } from '../lib/liveSession';

interface AudioWaveformProps {
  level: number;
  state: LiveVoiceState;
  muted?: boolean;
}

const BAR_WEIGHTS = [
  0.32, 0.52, 0.72, 0.9, 0.65, 1.0, 0.85, 0.58, 0.95, 0.95, 0.58, 0.85, 1.0,
  0.65, 0.9, 0.72, 0.52, 0.32,
];

export function AudioWaveform({ level, state, muted = false }: AudioWaveformProps) {
  const isSpeaking = state === 'speaking';
  const isListening = state === 'listening' && !muted;
  const isThinking = state === 'thinking' || state === 'connecting' || state === 'reconnecting';
  const activeLevel = muted ? 0 : Math.max(0, Math.min(1, level));

  return (
    <div
      data-testid="audio-waveform"
      aria-hidden="true"
      className="h-9 w-full max-w-xs flex items-center justify-center gap-1.5 px-3"
    >
      {BAR_WEIGHTS.map((weight, idx) => {
        let heightPct = 14;
        if (isSpeaking || isListening) {
          // Real RMS-driven amplitude — bars stay calm at baseline when no sound is present
          const dynamic = activeLevel * weight * 86;
          heightPct = Math.max(16, Math.min(100, Math.round(14 + dynamic)));
        } else if (isThinking) {
          heightPct = 24 + ((idx % 3) * 14);
        }

        const colorClass = isSpeaking
          ? 'bg-[#14532D]'
          : isListening
            ? activeLevel > 0.08
              ? 'bg-[#D97706]'
              : 'bg-[#14532D]/50'
            : isThinking
              ? 'bg-[#14532D]/40 animate-pulse'
              : 'bg-[#D6CFC2]';

        return (
          <span
            key={idx}
            style={{ height: `${heightPct}%` }}
            className={`w-1.5 rounded-full transition-all duration-100 ${colorClass}`}
          />
        );
      })}
    </div>
  );
}
