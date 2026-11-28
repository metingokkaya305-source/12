import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Coins,
  Crown,
  Droplets,
  Gem,
  HelpCircle,
  KeyRound,
  Mic,
  Ruler,
  Shapes,
  Sparkles,
  Star,
  Volume2,
  X,
} from 'lucide-react';
import {
  DAILY_ENGLISH_GOAL,
  DAILY_MATH_GOAL,
  DailyQuestProgress,
  EnglishQuizQuestion,
  MathProblem,
  speakEnglishTextOnly,
  speakEnglishWordAndSentence,
} from '../education/questSystem';
import {
  AnalogClockSvg,
  GeometryVisualScene,
  LengthVisualScene,
  MoneyVisualScene,
  TimeVisualScene,
  WordVectorSvg,
} from './QuestIllustrations';

export interface ActiveQuestModalState {
  subject: 'ENGLISH' | 'MATH';
  triggerType: 'ore' | 'ore_bonus' | 'trade' | 'harvest' | 'cook' | 'drone' | 'gate' | 'bonus' | 'rival_duel';
  title: string;
  subtitle: string;
  rivalBotId?: string;
  englishQuestion?: EnglishQuizQuestion;
  mathProblem?: MathProblem;
}

interface QuestModalProps {
  quest: ActiveQuestModalState;
  progress: DailyQuestProgress;
  onSuccess: () => void;
  onClose: () => void;
  onGentleErrorSound: () => void;
  onSuccessSound: () => void;
  onPronunciationBonus?: (word: string) => void;
}

interface SpeechRecognitionAlt {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<ArrayLike<SpeechRecognitionAlt>>;
}

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionInstance;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

function editDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[m][n];
}

function matchesSpokenWord(transcript: string, targetWord: string): boolean {
  const cleanTarget = targetWord.toLowerCase().trim();
  const cleanText = transcript
    .toLowerCase()
    .replace(/[^a-z\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleanText) return false;
  if (cleanText.includes(cleanTarget)) return true;
  const words = cleanText.split(' ');
  const maxDist = cleanTarget.length >= 5 ? 1 : 0;
  return words.some((w) => editDistance(w, cleanTarget) <= maxDist);
}

function CupSvg({ color, crossed = false }: { color: string; crossed?: boolean }) {
  return (
    <svg width="24" height="28" viewBox="0 0 24 28" className="shrink-0" aria-hidden="true">
      <path
        d="M4 5 L20 5 L18 24 C17.8 25.2 16.8 26 15.6 26 L8.4 26 C7.2 26 6.2 25.2 6 24 Z"
        fill="#f8fafc"
        stroke="#475569"
        strokeWidth="1.6"
      />
      <path
        d="M5.5 11 L18.5 11 L17.3 23.5 C17.1 24.3 16.5 24.8 15.6 24.8 L8.4 24.8 C7.5 24.8 6.9 24.3 6.7 23.5 Z"
        fill={crossed ? '#cbd5e1' : color}
        opacity={crossed ? 0.55 : 0.9}
      />
      {crossed && (
        <g stroke="#ef4444" strokeWidth="2.4" strokeLinecap="round">
          <line x1="5" y1="7" x2="19" y2="23" />
          <line x1="19" y1="7" x2="5" y2="23" />
        </g>
      )}
    </svg>
  );
}

function JugSvg({ label, color }: { label: string; color: string }) {
  return (
    <div className="flex flex-col items-center gap-1">
      <svg width="52" height="58" viewBox="0 0 52 58" aria-hidden="true">
        <path
          d="M36 16 C44 16 46 24 46 30 C46 36 42 40 36 40"
          fill="none"
          stroke="#475569"
          strokeWidth="3.2"
          strokeLinecap="round"
        />
        <path
          d="M12 10 L34 10 L37 46 C37 50 34 53 30 53 L16 53 C12 53 9 50 9 46 Z"
          fill="#ffffff"
          stroke="#334155"
          strokeWidth="2"
        />
        <path
          d="M11 22 L35 22 L36 46 C36 49 33.5 51 30 51 L16 51 C12.5 51 10 49 10 46 Z"
          fill={color}
          opacity="0.88"
        />
        <path d="M12 10 L7 6 L14 8" fill="#ffffff" stroke="#334155" strokeWidth="1.6" />
      </svg>
      <span className="text-xs font-bold text-slate-700 font-mono-tabular">{label}</span>
    </div>
  );
}

function BucketSvg({ label, color, crossed = false }: { label: string; color: string; crossed?: boolean }) {
  return (
    <div className="flex flex-col items-center gap-1">
      <svg width="58" height="58" viewBox="0 0 58 58" aria-hidden="true">
        <path
          d="M12 18 C12 7 46 7 46 18"
          fill="none"
          stroke="#475569"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
        <path
          d="M11 18 L47 18 L42 50 C41.5 52.5 39.5 54 37 54 L21 54 C18.5 54 16.5 52.5 16 50 Z"
          fill="#f8fafc"
          stroke="#334155"
          strokeWidth="2"
        />
        <path
          d="M13 26 L45 26 L41 49.5 C40.5 51 39 52 37 52 L21 52 C19 52 17.5 51 17 49.5 Z"
          fill={crossed ? '#cbd5e1' : color}
          opacity="0.88"
        />
        {crossed && (
          <g stroke="#ef4444" strokeWidth="3" strokeLinecap="round">
            <line x1="16" y1="22" x2="42" y2="48" />
            <line x1="42" y1="22" x2="16" y2="48" />
          </g>
        )}
      </svg>
      <span className="text-xs font-bold text-slate-700 font-mono-tabular">{label}</span>
    </div>
  );
}

function BottleSvg({ label, color }: { label: string; color: string }) {
  return (
    <div className="flex flex-col items-center gap-1">
      <svg width="42" height="60" viewBox="0 0 42 60" aria-hidden="true">
        <rect x="15" y="4" width="12" height="6" rx="1.5" fill="#38bdf8" stroke="#334155" strokeWidth="1.6" />
        <path
          d="M15 10 L27 10 L27 17 L33 23 L33 52 C33 54.5 31 56 28.5 56 L13.5 56 C11 56 9 54.5 9 52 L9 23 L15 17 Z"
          fill="#ffffff"
          stroke="#334155"
          strokeWidth="2"
        />
        <path
          d="M10.5 28 L31.5 28 L31.5 51.5 C31.5 53.5 30 54.5 28.5 54.5 L13.5 54.5 C12 54.5 10.5 53.5 10.5 51.5 Z"
          fill={color}
          opacity="0.9"
        />
      </svg>
      <span className="text-xs font-bold text-slate-700 font-mono-tabular">{label}</span>
    </div>
  );
}

function LiquidVisualScene({ problem }: { problem: MathProblem }) {
  const color = problem.liquidColor ?? '#38bdf8';
  if (problem.visualKind === 'two_jugs_add') {
    const cupArray = Array.from({ length: problem.a });
    return (
      <div className="flex flex-wrap items-center justify-center gap-3 sm:gap-5 py-3 px-4 rounded-2xl bg-sky-50 border-2 border-sky-200">
        <div className="flex flex-col items-center gap-1.5">
          <JugSvg label="1. Sürahi" color={color} />
          <div className="flex items-center gap-0.5">
            {cupArray.map((_, i) => (
              <CupSvg key={`c1-${i}`} color={color} />
            ))}
          </div>
          <span className="text-xs font-bold text-sky-700 font-mono-tabular">{problem.a} bardak</span>
        </div>

        <span className="text-3xl font-extrabold text-amber-500">+</span>

        <div className="flex flex-col items-center gap-1.5">
          <JugSvg label="2. Sürahi" color={color} />
          <div className="flex items-center gap-0.5">
            {cupArray.map((_, i) => (
              <CupSvg key={`c2-${i}`} color={color} />
            ))}
          </div>
          <span className="text-xs font-bold text-sky-700 font-mono-tabular">{problem.b} bardak</span>
        </div>

        <span className="text-3xl font-extrabold text-slate-400">=</span>
        <div className="w-12 h-12 rounded-2xl bg-amber-100 border-2 border-amber-400 flex items-center justify-center text-2xl font-extrabold text-amber-700">
          ?
        </div>
      </div>
    );
  }

  if (problem.visualKind === 'two_buckets_add') {
    return (
      <div className="flex flex-wrap items-center justify-center gap-4 py-3 px-4 rounded-2xl bg-sky-50 border-2 border-sky-200">
        <BucketSvg label={`${problem.a} litre`} color={color} />
        <span className="text-3xl font-extrabold text-amber-500">+</span>
        <BucketSvg label={`${problem.b} litre`} color={color} />
        <span className="text-3xl font-extrabold text-slate-400">=</span>
        <div className="px-4 py-3 rounded-2xl bg-amber-100 border-2 border-amber-400 flex items-center gap-1.5 text-lg font-extrabold text-amber-800">
          <Droplets className="w-5 h-5 text-sky-600" />
          <span>? litre</span>
        </div>
      </div>
    );
  }

  if (problem.visualKind === 'two_bottles_add') {
    return (
      <div className="flex flex-wrap items-center justify-center gap-4 py-3 px-4 rounded-2xl bg-amber-50/70 border-2 border-amber-200">
        <BottleSvg label={`${problem.a} şişe süt`} color="#e2e8f0" />
        <span className="text-3xl font-extrabold text-amber-500">+</span>
        <BottleSvg label={`${problem.b} şişe meyve`} color="#fb923c" />
        <span className="text-3xl font-extrabold text-slate-400">=</span>
        <div className="px-4 py-3 rounded-2xl bg-amber-100 border-2 border-amber-400 text-lg font-extrabold text-amber-800">
          ? şişe
        </div>
      </div>
    );
  }

  if (problem.visualKind === 'jug_plus_cups_add') {
    const extraCups = Array.from({ length: Math.min(6, problem.b) });
    return (
      <div className="flex flex-wrap items-center justify-center gap-3 py-3 px-4 rounded-2xl bg-yellow-50 border-2 border-yellow-200">
        <JugSvg label={`${problem.a} bardak`} color={color} />
        <span className="text-3xl font-extrabold text-amber-500">+</span>
        <div className="flex flex-col items-center gap-1">
          <div className="flex items-center gap-0.5 flex-wrap max-w-[140px] justify-center">
            {extraCups.map((_, i) => (
              <CupSvg key={`jc-${i}`} color={color} />
            ))}
          </div>
          <span className="text-xs font-bold text-amber-700 font-mono-tabular">+{problem.b} bardak</span>
        </div>
        <span className="text-3xl font-extrabold text-slate-400">=</span>
        <div className="px-3.5 py-2.5 rounded-2xl bg-amber-100 border-2 border-amber-400 text-lg font-extrabold text-amber-800">
          ? bardak
        </div>
      </div>
    );
  }

  if (problem.visualKind === 'bottle_drink_sub') {
    return (
      <div className="flex flex-wrap items-center justify-center gap-4 py-3 px-4 rounded-2xl bg-slate-50 border-2 border-slate-200">
        <BottleSvg label={`Başta: ${problem.a} bardak`} color="#dbeafe" />
        <span className="text-3xl font-extrabold text-rose-500">−</span>
        <div className="flex flex-col items-center gap-1">
          <div className="flex items-center gap-1">
            <CupSvg color="#dbeafe" crossed />
            <CupSvg color="#dbeafe" crossed />
          </div>
          <span className="text-xs font-bold text-rose-600 font-mono-tabular">İçilen: {problem.b} bardak</span>
        </div>
        <span className="text-3xl font-extrabold text-slate-400">=</span>
        <div className="px-3.5 py-2.5 rounded-2xl bg-emerald-50 border-2 border-emerald-400 text-lg font-extrabold text-emerald-800">
          ? bardak
        </div>
      </div>
    );
  }

  if (problem.visualKind === 'bucket_water_sub') {
    return (
      <div className="flex flex-wrap items-center justify-center gap-4 py-3 px-4 rounded-2xl bg-sky-50 border-2 border-sky-200">
        <BucketSvg label={`Başta: ${problem.a} litre`} color={color} />
        <span className="text-3xl font-extrabold text-rose-500">−</span>
        <BucketSvg label={`Kullanılan: ${problem.b} litre`} color={color} crossed />
        <span className="text-3xl font-extrabold text-slate-400">=</span>
        <div className="px-3.5 py-2.5 rounded-2xl bg-emerald-50 border-2 border-emerald-400 text-lg font-extrabold text-emerald-800">
          ? litre
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center justify-center gap-4 py-3 px-4 rounded-2xl bg-sky-50 border-2 border-sky-200">
      <JugSvg label={`Başta: ${problem.a} bardak`} color="#dbeafe" />
      <span className="text-3xl font-extrabold text-rose-500">−</span>
      <div className="flex flex-col items-center gap-1">
        <div className="flex items-center gap-1">
          <CupSvg color="#dbeafe" crossed />
          <CupSvg color="#dbeafe" crossed />
        </div>
        <span className="text-xs font-bold text-rose-600 font-mono-tabular">İkram: {problem.b} bardak</span>
      </div>
      <span className="text-3xl font-extrabold text-slate-400">=</span>
      <div className="px-3.5 py-2.5 rounded-2xl bg-emerald-50 border-2 border-emerald-400 text-lg font-extrabold text-emerald-800">
        ? bardak
      </div>
    </div>
  );
}

const CHOICE_STYLES = [
  'bg-sky-50 hover:bg-sky-100 border-sky-300 text-sky-900',
  'bg-amber-50 hover:bg-amber-100 border-amber-300 text-amber-900',
  'bg-emerald-50 hover:bg-emerald-100 border-emerald-300 text-emerald-900',
];

function TopicIcon({ topic }: { topic: MathProblem['topic'] }) {
  switch (topic) {
    case 'money':
      return <Coins className="w-4 h-4 text-emerald-600" />;
    case 'time':
      return <Clock className="w-4 h-4 text-sky-600" />;
    case 'length':
      return <Ruler className="w-4 h-4 text-violet-600" />;
    case 'geometry':
      return <Shapes className="w-4 h-4 text-amber-600" />;
    case 'liquid':
    default:
      return <Droplets className="w-4 h-4 text-sky-500" />;
  }
}

export const QuestModal: React.FC<QuestModalProps> = ({
  quest,
  progress,
  onSuccess,
  onClose,
  onGentleErrorSound,
  onSuccessSound,
  onPronunciationBonus,
}) => {
  const [englishStep, setEnglishStep] = useState<'learn' | 'quiz'>('learn');
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const [solved, setSolved] = useState(false);
  const [wrongAttempts, setWrongAttempts] = useState(0);

  // Speech recognition practice state
  const [listening, setListening] = useState(false);
  const [speechStatus, setSpeechStatus] = useState<{
    kind: 'idle' | 'success' | 'retry' | 'unsupported';
    text: string;
  }>({ kind: 'idle', text: '' });
  const [pronunciationBonusClaimed, setPronunciationBonusClaimed] = useState(false);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);

  const stopSpeechRecognition = () => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.abort();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
    }
    setListening(false);
  };

  // Reset internal UI state & auto-speak when quest changes
  useEffect(() => {
    setEnglishStep('learn');
    setFeedbackMsg(null);
    setSolved(false);
    setWrongAttempts(0);
    setListening(false);
    setSpeechStatus({ kind: 'idle', text: '' });
    setPronunciationBonusClaimed(false);

    if (quest.subject === 'ENGLISH' && quest.englishQuestion) {
      const t = quest.englishQuestion.target;
      const fullSentence = `${t.sentenceBefore}${t.word}${t.sentenceAfter}`;
      const timer = window.setTimeout(() => {
        speakEnglishWordAndSentence(t.word, fullSentence);
      }, 220);
      return () => {
        window.clearTimeout(timer);
        stopSpeechRecognition();
        if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
          window.speechSynthesis.cancel();
        }
      };
    }
    return () => {
      stopSpeechRecognition();
    };
  }, [quest]);

  const handleReplayEnglish = () => {
    if (!quest.englishQuestion) return;
    const t = quest.englishQuestion.target;
    if (englishStep === 'learn') {
      speakEnglishWordAndSentence(t.word, `${t.sentenceBefore}${t.word}${t.sentenceAfter}`);
    } else {
      speakEnglishTextOnly(`${t.sentenceBefore} ... ${t.sentenceAfter}`);
    }
  };

  const handleStartSpeechPractice = () => {
    if (!quest.englishQuestion) return;
    if (listening) {
      stopSpeechRecognition();
      return;
    }

    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setSpeechStatus({
        kind: 'unsupported',
        text: 'Tarayıcın ses tanımayı desteklemiyor. Tekrar dinleyip "Dinledim, Devam Et" ile geçebilirsin.',
      });
      return;
    }

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }

    try {
      const rec = new Ctor();
      rec.lang = 'en-US';
      rec.interimResults = false;
      rec.maxAlternatives = 3;
      recognitionRef.current = rec;
      setListening(true);
      setSpeechStatus({
        kind: 'idle',
        text: `Şimdi mikrofona "${quest.englishQuestion.target.word}" kelimesini söyle...`,
      });

      let gotResult = false;
      rec.onresult = (ev) => {
        gotResult = true;
        setListening(false);
        const target = quest.englishQuestion?.target;
        if (!target) return;

        const firstList = ev.results?.[0];
        const transcripts: string[] = [];
        if (firstList) {
          for (let i = 0; i < firstList.length; i++) {
            const alt = firstList[i];
            if (alt?.transcript) transcripts.push(alt.transcript);
          }
        }

        const matched = transcripts.some((tr) => matchesSpokenWord(tr, target.word));
        if (matched) {
          onSuccessSound();
          if (!pronunciationBonusClaimed) {
            setPronunciationBonusClaimed(true);
            onPronunciationBonus?.(target.word);
          }
          setSpeechStatus({
            kind: 'success',
            text: 'Harika Telaffuz! +1 Ekstra Elmas kazandın!',
          });
        } else {
          onGentleErrorSound();
          const heard = transcripts[0] ? `"${transcripts[0]}"` : 'net duyulmadı';
          setSpeechStatus({
            kind: 'retry',
            text: `Algılanan: ${heard}. Tekrar deneyebilir veya "Dinledim, Devam Et" ile geçebilirsin.`,
          });
        }
      };

      rec.onerror = () => {
        setListening(false);
        if (!gotResult) {
          setSpeechStatus({
            kind: 'unsupported',
            text: 'Mikrofon kullanılamadı veya ortam gürültülü. "Dinledim, Devam Et" ile devam edebilirsin.',
          });
        }
      };

      rec.onend = () => {
        setListening(false);
      };

      rec.start();
    } catch {
      setListening(false);
      setSpeechStatus({
        kind: 'unsupported',
        text: 'Ses tanıma başlatılamadı. "Dinledim, Devam Et" ile devam edebilirsin.',
      });
    }
  };

  const handleSelectEnglishOption = (optId: string) => {
    if (!quest.englishQuestion || solved) return;
    const target = quest.englishQuestion.target;
    if (optId === target.id) {
      setSolved(true);
      setFeedbackMsg('Harika! Doğru kelimeyi buldun!');
      onSuccessSound();
      speakEnglishTextOnly(target.word);
      window.setTimeout(() => {
        onSuccess();
      }, 650);
    } else {
      setWrongAttempts((n) => n + 1);
      onGentleErrorSound();
      setFeedbackMsg(`Tekrar dene! İpucu: "${target.tr}"`);
    }
  };

  const handleSelectMathOption = (choice: number) => {
    if (!quest.mathProblem || solved) return;
    if (choice === quest.mathProblem.answer) {
      setSolved(true);
      setFeedbackMsg('Süper! Doğru cevabı buldun!');
      onSuccessSound();
      window.setTimeout(() => {
        onSuccess();
      }, 650);
    } else {
      setWrongAttempts((n) => n + 1);
      onGentleErrorSound();
      setFeedbackMsg(`Tekrar dene! İpucu: ${quest.mathProblem.hint}`);
    }
  };

  const isBonusMode = quest.triggerType === 'bonus';
  const isOreBonusMode = quest.triggerType === 'ore_bonus';
  const isRivalDuelMode = quest.triggerType === 'rival_duel';
  const mathProb = quest.mathProblem;
  const isPickClockMode = Boolean(
    mathProb?.topic === 'time' &&
      mathProb.timeVisual?.mode === 'pick_clock' &&
      mathProb.timeVisual.clockChoices &&
      mathProb.timeVisual.clockChoices.length === 3
  );

  return (
    <div
      className="fixed inset-0 bg-slate-950/75 backdrop-blur-xs z-[60] flex items-center justify-center p-3 sm:p-5"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white text-slate-900 border-4 border-sky-400 rounded-3xl max-w-lg w-full shadow-2xl overflow-hidden max-h-[92dvh] flex flex-col"
      >
        {/* Top Header */}
        <div
          className={`flex items-center justify-between gap-3 px-5 py-3.5 text-white ${
            isRivalDuelMode
              ? 'bg-gradient-to-r from-rose-500 to-orange-500'
              : isOreBonusMode
                ? 'bg-gradient-to-r from-emerald-500 to-teal-500'
                : 'bg-gradient-to-r from-sky-500 to-cyan-500'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-white/20 flex items-center justify-center shrink-0">
              {isOreBonusMode ? (
                <Gem className="w-5 h-5 text-amber-200" />
              ) : isBonusMode ? (
                <Crown className="w-5 h-5 text-amber-200" />
              ) : (
                <KeyRound className="w-5 h-5 text-amber-200" />
              )}
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-bold leading-tight truncate">{quest.title}</h2>
              <p className="text-xs text-sky-50 font-medium truncate">
                {quest.subtitle} · {progress.englishDone}/{DAILY_ENGLISH_GOAL} İngilizce · {progress.mathDone}/{DAILY_MATH_GOAL} Matematik
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-xl bg-white/20 hover:bg-white/30 flex items-center justify-center text-white cursor-pointer shrink-0"
            aria-label="Kapat"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-4">
          {quest.subject === 'ENGLISH' && quest.englishQuestion && (
            <>
              {englishStep === 'learn' ? (
                <div className="space-y-3.5">
                  <div className="flex items-center justify-between text-xs font-bold text-sky-700">
                    <span className="flex items-center gap-1.5">
                      <Sparkles className="w-4 h-4 text-amber-500" />
                      1. Adım: Dinle, Söyle ve Öğren
                    </span>
                    <button
                      type="button"
                      onClick={handleReplayEnglish}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-100 hover:bg-sky-200 text-sky-900 font-bold text-xs cursor-pointer transition-colors"
                    >
                      <Volume2 className="w-4 h-4 text-sky-600" />
                      <span>Tekrar Dinle</span>
                    </button>
                  </div>

                  {/* Lingokids-style Vector Illustration & Word Card */}
                  <div
                    className="rounded-3xl p-4 sm:p-5 border-2 border-slate-200 flex flex-col items-center text-center gap-2"
                    style={{ backgroundColor: quest.englishQuestion.target.accentBg }}
                  >
                    <div className="w-24 h-24 rounded-3xl bg-white/95 border-2 border-white shadow-sm flex items-center justify-center select-none">
                      <WordVectorSvg wordId={quest.englishQuestion.target.id} size={68} />
                    </div>
                    <div className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
                      {quest.englishQuestion.target.word.toUpperCase()} —{' '}
                      <span className="text-sky-800">{quest.englishQuestion.target.tr}</span>
                    </div>
                  </div>

                  {/* Simple 3-5 Word English Sentence + Turkish Meaning */}
                  <div className="rounded-2xl bg-slate-50 border-2 border-slate-200 p-3.5 text-center space-y-1">
                    <p className="text-lg font-bold text-slate-900" style={{ textWrap: 'balance' }}>
                      {quest.englishQuestion.target.sentenceBefore}
                      <span className="px-2 py-0.5 rounded-lg bg-amber-200 text-amber-950 font-extrabold">
                        {quest.englishQuestion.target.word}
                      </span>
                      {quest.englishQuestion.target.sentenceAfter}
                    </p>
                    <p className="text-xs sm:text-sm font-semibold text-slate-600">
                      ({quest.englishQuestion.target.sentenceTr})
                    </p>
                  </div>

                  {/* Speaking / Pronunciation Practice */}
                  <div className="space-y-2">
                    <button
                      type="button"
                      onClick={handleStartSpeechPractice}
                      className={`w-full py-3 px-4 rounded-2xl border-2 font-extrabold text-sm flex items-center justify-center gap-2 cursor-pointer transition-all ${
                        listening
                          ? 'bg-rose-500 border-rose-600 text-white animate-pulse'
                          : pronunciationBonusClaimed
                            ? 'bg-emerald-50 border-emerald-400 text-emerald-900'
                            : 'bg-sky-50 hover:bg-sky-100 border-sky-300 text-sky-900'
                      }`}
                    >
                      <Mic className={`w-4 h-4 ${listening ? 'text-white' : 'text-sky-600'}`} />
                      <span>
                        {listening
                          ? 'Dinleniyor... İngilizce Söyle!'
                          : pronunciationBonusClaimed
                            ? 'Harika Telaffuz! (+1 Elmas Eklendi)'
                            : 'Mikrofona Bas ve İngilizce Söyle'}
                      </span>
                    </button>

                    {speechStatus.text && (
                      <div
                        className={`rounded-xl px-3 py-2 text-xs font-bold flex items-center justify-center gap-1.5 text-center ${
                          speechStatus.kind === 'success'
                            ? 'bg-emerald-100 text-emerald-900 border border-emerald-300'
                            : speechStatus.kind === 'retry'
                              ? 'bg-amber-100 text-amber-900 border border-amber-300'
                              : 'bg-slate-100 text-slate-700 border border-slate-200'
                        }`}
                      >
                        {speechStatus.kind === 'success' && (
                          <Gem className="w-4 h-4 text-emerald-600 shrink-0" />
                        )}
                        <span>{speechStatus.text}</span>
                      </div>
                    )}
                  </div>

                  {/* Always active fallback button */}
                  <button
                    type="button"
                    onClick={() => {
                      stopSpeechRecognition();
                      setEnglishStep('quiz');
                      setFeedbackMsg(null);
                    }}
                    className="w-full py-3.5 px-5 rounded-2xl bg-emerald-500 hover:bg-emerald-400 active:scale-[0.99] text-white font-extrabold text-base shadow-md flex items-center justify-center gap-2 cursor-pointer transition-all"
                  >
                    <span>Dinledim, Devam Et</span>
                    <ArrowRight className="w-5 h-5" />
                  </button>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="flex items-center justify-between text-xs font-bold text-emerald-700">
                    <span className="flex items-center gap-1.5">
                      <Star className="w-4 h-4 text-amber-500 fill-amber-400" />
                      2. Adım: Cümleyi Tamamla
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        speakEnglishWordAndSentence(
                          quest.englishQuestion!.target.word,
                          `${quest.englishQuestion!.target.sentenceBefore}${quest.englishQuestion!.target.word}${quest.englishQuestion!.target.sentenceAfter}`
                        )
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-100 hover:bg-sky-200 text-sky-900 font-bold text-xs cursor-pointer"
                    >
                      <Volume2 className="w-4 h-4 text-sky-600" />
                      <span>Dinle</span>
                    </button>
                  </div>

                  {/* Fill in the blank */}
                  <div className="rounded-2xl bg-sky-50 border-2 border-sky-200 p-4 text-center space-y-1.5">
                    <p className="text-lg sm:text-xl font-bold text-slate-900" style={{ textWrap: 'balance' }}>
                      {quest.englishQuestion.target.sentenceBefore}
                      <span className="inline-block min-w-[92px] mx-1 px-3 py-0.5 rounded-xl border-2 border-dashed border-sky-500 bg-white text-sky-700 font-extrabold">
                        {solved ? quest.englishQuestion.target.word : '_____'}
                      </span>
                      {quest.englishQuestion.target.sentenceAfter}
                    </p>
                    <p className="text-xs font-semibold text-slate-600">
                      ({quest.englishQuestion.target.sentenceTr})
                    </p>
                  </div>

                  {/* 3 Illustrated Vector Options */}
                  <div className="grid grid-cols-3 gap-2.5">
                    {quest.englishQuestion.options.map((opt, idx) => {
                      const isCorrectSolved = solved && opt.id === quest.englishQuestion!.target.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => handleSelectEnglishOption(opt.id)}
                          className={`min-h-[116px] p-2.5 rounded-2xl border-2 flex flex-col items-center justify-center gap-1.5 cursor-pointer transition-all active:scale-95 ${
                            isCorrectSolved
                              ? 'bg-emerald-500 border-emerald-600 text-white scale-[1.03] shadow-lg'
                              : CHOICE_STYLES[idx % CHOICE_STYLES.length]
                          }`}
                        >
                          <div className="w-12 h-12 rounded-xl bg-white/85 flex items-center justify-center shadow-xs">
                            <WordVectorSvg wordId={opt.id} size={40} />
                          </div>
                          <span className="text-sm sm:text-base font-extrabold">{opt.word}</span>
                          {wrongAttempts > 0 && (
                            <span className="text-[11px] font-semibold opacity-85">{opt.tr}</span>
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {feedbackMsg && (
                    <div
                      className={`rounded-2xl px-4 py-3 text-sm font-bold flex items-center justify-center gap-2 text-center ${
                        solved
                          ? 'bg-emerald-100 text-emerald-900 border-2 border-emerald-300'
                          : 'bg-amber-100 text-amber-900 border-2 border-amber-300'
                      }`}
                    >
                      {solved ? (
                        <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                      ) : (
                        <HelpCircle className="w-5 h-5 text-amber-600 shrink-0" />
                      )}
                      <span>{feedbackMsg}</span>
                    </div>
                  )}

                  <div className="flex justify-start">
                    <button
                      type="button"
                      onClick={() => setEnglishStep('learn')}
                      className="text-xs font-bold text-slate-500 hover:text-slate-800 underline cursor-pointer"
                    >
                      Öğrenme Kartına Dön
                    </button>
                  </div>
                </div>
              )}
            </>
          )}

          {quest.subject === 'MATH' && mathProb && (
            <div className="space-y-4">
              <div className="flex items-center justify-between text-xs font-bold text-sky-700">
                <span className="flex items-center gap-1.5">
                  <TopicIcon topic={mathProb.topic} />
                  <span>2. Sınıf {mathProb.topicLabel}</span>
                </span>
                <span className="font-mono-tabular text-slate-500">
                  {mathProb.operation === 'add'
                    ? 'Toplama (+)'
                    : mathProb.operation === 'sub'
                      ? 'Çıkarma (−)'
                      : mathProb.operation === 'read'
                        ? 'Saat Okuma'
                        : 'Şekilleri Tanı'}
                </span>
              </div>

              {/* Topic-Specific Visual Scene */}
              {mathProb.topic === 'liquid' && <LiquidVisualScene problem={mathProb} />}
              {mathProb.topic === 'money' && <MoneyVisualScene problem={mathProb} />}
              {mathProb.topic === 'time' && <TimeVisualScene problem={mathProb} />}
              {mathProb.topic === 'length' && <LengthVisualScene problem={mathProb} />}
              {mathProb.topic === 'geometry' && <GeometryVisualScene problem={mathProb} />}

              {/* Story */}
              <div className="rounded-2xl bg-slate-50 border-2 border-slate-200 p-4 text-center">
                <p
                  className="text-base sm:text-lg font-bold text-slate-900 leading-relaxed"
                  style={{ textWrap: 'balance' }}
                >
                  {mathProb.story}
                </p>
              </div>

              {/* 3 Large Touch Choice Buttons */}
              {isPickClockMode && mathProb.timeVisual?.clockChoices ? (
                <div className="grid grid-cols-3 gap-2.5">
                  {mathProb.timeVisual.clockChoices.map((clk, idx) => {
                    const isCorrectSolved = solved && clk.value === mathProb.answer;
                    return (
                      <button
                        key={`clock-choice-${clk.value}-${clk.minute}`}
                        type="button"
                        onClick={() => handleSelectMathOption(clk.value)}
                        className={`py-2.5 px-1.5 rounded-2xl border-2 flex flex-col items-center justify-center gap-1 cursor-pointer transition-all active:scale-95 ${
                          isCorrectSolved
                            ? 'bg-emerald-500 border-emerald-600 text-white scale-[1.03] shadow-lg'
                            : CHOICE_STYLES[idx % CHOICE_STYLES.length]
                        }`}
                      >
                        <AnalogClockSvg hour={clk.hour} minute={clk.minute} size={82} />
                        <span className="text-[11px] font-bold opacity-85">Seç</span>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="grid grid-cols-3 gap-3">
                  {mathProb.choices.map((choice, idx) => {
                    const isCorrectSolved = solved && choice === mathProb.answer;
                    const label = mathProb.choiceLabels?.[idx];
                    return (
                      <button
                        key={`math-choice-${choice}`}
                        type="button"
                        onClick={() => handleSelectMathOption(choice)}
                        className={`min-h-[68px] py-3 px-2 rounded-2xl border-2 flex flex-col items-center justify-center cursor-pointer transition-all active:scale-95 ${
                          isCorrectSolved
                            ? 'bg-emerald-500 border-emerald-600 text-white scale-[1.03] shadow-lg'
                            : CHOICE_STYLES[idx % CHOICE_STYLES.length]
                        }`}
                      >
                        {label ? (
                          <span className="text-lg sm:text-xl font-extrabold">{label}</span>
                        ) : (
                          <>
                            <span className="text-2xl sm:text-3xl font-extrabold font-mono-tabular">
                              {choice}
                            </span>
                            {mathProb.unit && (
                              <span className="text-xs font-bold opacity-85">{mathProb.unit}</span>
                            )}
                          </>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}

              {feedbackMsg && (
                <div
                  className={`rounded-2xl px-4 py-3 text-sm font-bold flex items-center justify-center gap-2 text-center ${
                    solved
                      ? 'bg-emerald-100 text-emerald-900 border-2 border-emerald-300'
                      : 'bg-amber-100 text-amber-900 border-2 border-amber-300'
                  }`}
                >
                  {solved ? (
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                  ) : (
                    <HelpCircle className="w-5 h-5 text-amber-600 shrink-0" />
                  )}
                  <span>{feedbackMsg}</span>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
