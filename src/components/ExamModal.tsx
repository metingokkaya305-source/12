import React, { useState } from 'react';
import {
  Award,
  Crown,
  Trophy,
  Volume2,
  X,
} from 'lucide-react';
import {
  generateBigExamQuestions,
  markBigExamCompleted,
  speakEnglishWordAndSentence,
} from '../education/questSystem';
import { BLOCKS, BLOCK_META } from '../engine/constants';

interface ExamModalProps {
  onClose: () => void;
  onSuccessReward: () => void;
  blockPreviews: Record<number, string>;
}

export const ExamModal: React.FC<ExamModalProps> = ({
  onClose,
  onSuccessReward,
  blockPreviews,
}) => {
  const [questions] = useState(() => generateBigExamQuestions());
  const [currentIndex, setCurrentIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [selectedOption, setSelectedOption] = useState<any>(null);
  const [isCorrect, setIsCorrect] = useState<boolean | null>(null);
  const [examFinished, setExamFinished] = useState(false);

  const currentItem = questions[currentIndex];

  const handleAnswer = (choice: any) => {
    if (isCorrect !== null) return;
    let correct = false;

    if (currentItem.type === 'english') {
      correct = choice.id === currentItem.question.target.id;
    } else {
      correct = choice === currentItem.problem.answer;
    }

    setSelectedOption(choice);
    setIsCorrect(correct);

    if (correct) {
      setScore((s) => s + 1);
    }

    window.setTimeout(() => {
      setSelectedOption(null);
      setIsCorrect(null);
      if (currentIndex + 1 < questions.length) {
        setCurrentIndex((i) => i + 1);
      } else {
        setExamFinished(true);
        markBigExamCompleted();
        onSuccessReward();
      }
    }, 1250);
  };

  return (
    <div
      className="fixed inset-0 bg-slate-950/85 backdrop-blur-xs z-60 flex items-center justify-center p-3 sm:p-5"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-slate-900 border-2 border-amber-400 rounded-3xl text-white max-w-xl w-full shadow-2xl overflow-hidden flex flex-col max-h-[92dvh]"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-5 py-4 bg-slate-950 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-amber-500/20 border border-amber-400/60 flex items-center justify-center shrink-0">
              <Trophy className="w-5 h-5 text-amber-300" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-extrabold flex items-center gap-2">
                <span>Büyük Kaşif Sınavı</span>
                <span className="text-xs px-2 py-0.5 rounded bg-amber-400/20 border border-amber-400/40 text-amber-200">
                  {examFinished ? 'Tamamlandı' : `Soru ${currentIndex + 1} / ${questions.length}`}
                </span>
              </h2>
              <p className="text-xs text-slate-400">
                Öğrendiğin tüm kelimeler ve 2. sınıf matematik soruları!
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-5 overflow-y-auto space-y-4 flex-1">
          {!examFinished ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between text-xs text-slate-400 font-mono-tabular border-b border-slate-800 pb-2">
                <span className="text-amber-300 font-bold">
                  {currentItem.type === 'english' ? 'İngilizce Kelime Sınavı' : 'Matematik Sınavı'}
                </span>
                <span>Doğru: {score}</span>
              </div>

              {currentItem.type === 'english' ? (
                <div className="bg-slate-950/70 border border-slate-800 rounded-2xl p-5 space-y-4 text-center">
                  <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-violet-500/20 border border-violet-400/40 text-violet-200 text-xs font-bold">
                    <span>{currentItem.question.target.tr}</span>
                    <button
                      type="button"
                      onClick={() =>
                        speakEnglishWordAndSentence(
                          currentItem.question.target.word,
                          `${currentItem.question.target.sentenceBefore}${currentItem.question.target.word}${currentItem.question.target.sentenceAfter}`
                        )
                      }
                      className="p-1 rounded-lg bg-violet-600/40 hover:bg-violet-600/60 text-white cursor-pointer"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="text-xl sm:text-2xl font-black text-amber-300 tracking-wide">
                    {currentItem.question.target.sentenceBefore}
                    <span className="underline decoration-amber-400 underline-offset-4 font-mono">
                      _____
                    </span>
                    {currentItem.question.target.sentenceAfter}
                  </div>
                  <div className="text-xs text-slate-300 italic">
                    ({currentItem.question.target.sentenceTr})
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2">
                    {currentItem.question.options.map((opt) => {
                      const isSel = selectedOption?.id === opt.id;
                      const isRightAns = opt.id === currentItem.question.target.id;
                      let btnBg = 'bg-slate-800 hover:bg-slate-700 border-slate-700';
                      if (isSel) {
                        btnBg = isCorrect
                          ? 'bg-emerald-600 border-emerald-400 text-white shadow-lg'
                          : 'bg-rose-600 border-rose-400 text-white';
                      } else if (isCorrect === false && isRightAns) {
                        btnBg = 'bg-emerald-700/80 border-emerald-400 text-white';
                      }

                      return (
                        <button
                          key={opt.id}
                          type="button"
                          disabled={isCorrect !== null}
                          onClick={() => handleAnswer(opt)}
                          className={`p-3.5 rounded-xl border text-sm font-extrabold cursor-pointer transition-all ${btnBg}`}
                        >
                          {opt.word}
                          <div className="text-[10px] text-slate-300 font-normal mt-0.5">({opt.tr})</div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="bg-slate-950/70 border border-slate-800 rounded-2xl p-5 space-y-4 text-center">
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-sky-500/20 border border-sky-400/40 text-sky-200 text-xs font-bold">
                    <span>{currentItem.problem.topicLabel}</span>
                  </div>

                  <div className="text-base sm:text-lg font-bold text-white leading-relaxed">
                    {currentItem.problem.story}
                  </div>

                  <div className="grid grid-cols-3 gap-3 pt-2">
                    {currentItem.problem.choices.map((choiceVal, idx) => {
                      const isSel = selectedOption === choiceVal;
                      const isRightAns = choiceVal === currentItem.problem.answer;
                      let btnBg = 'bg-slate-800 hover:bg-slate-700 border-slate-700';
                      if (isSel) {
                        btnBg = isCorrect
                          ? 'bg-emerald-600 border-emerald-400 text-white shadow-lg'
                          : 'bg-rose-600 border-rose-400 text-white';
                      } else if (isCorrect === false && isRightAns) {
                        btnBg = 'bg-emerald-700/80 border-emerald-400 text-white';
                      }

                      const labelText = currentItem.problem.choiceLabels
                        ? currentItem.problem.choiceLabels[idx]
                        : `${choiceVal} ${currentItem.problem.unit}`;

                      return (
                        <button
                          key={`choice-${choiceVal}-${idx}`}
                          type="button"
                          disabled={isCorrect !== null}
                          onClick={() => handleAnswer(choiceVal)}
                          className={`p-4 rounded-xl border text-base sm:text-lg font-black cursor-pointer transition-all ${btnBg}`}
                        >
                          {labelText}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="bg-gradient-to-b from-amber-500/20 to-slate-950 border-2 border-amber-400/80 rounded-3xl p-6 text-center space-y-4 shadow-2xl">
              <div className="w-16 h-16 rounded-3xl bg-amber-400/20 border border-amber-400 flex items-center justify-center mx-auto shadow-[0_0_30px_rgba(250,204,21,0.35)]">
                <Crown className="w-8 h-8 text-amber-300" />
              </div>

              <div className="space-y-1">
                <h3 className="text-xl sm:text-2xl font-black text-amber-300">
                  Büyük Kaşif Sınavı Başarıyla Tamamlandı!
                </h3>
                <p className="text-xs text-slate-300">
                  Skorun: <strong className="text-white">{score} / {questions.length} Doğru</strong>
                </p>
              </div>

              {/* Başarı Belgesi Card */}
              <div className="bg-slate-900 border border-amber-400/60 rounded-2xl p-4 text-left space-y-3">
                <div className="flex items-center gap-2 text-xs font-bold text-amber-300 border-b border-slate-800 pb-2">
                  <Award className="w-4 h-4 text-amber-400" />
                  <span>Ödüllü Başarı Belgesi &amp; Şampiyon Kupası</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {[
                    { id: BLOCKS.GOLD_CHAMPION_TROPHY, qty: '1x', label: BLOCK_META[BLOCKS.GOLD_CHAMPION_TROPHY]?.name ?? 'Altın Kupa' },
                    { id: BLOCKS.DIAMOND_ITEM, qty: '+5', label: BLOCK_META[BLOCKS.DIAMOND_ITEM]?.name ?? 'Elmas' },
                    { id: BLOCKS.TREASURE_KEY, qty: '+2', label: BLOCK_META[BLOCKS.TREASURE_KEY]?.name ?? 'Sandık Anahtarı' },
                    { id: BLOCKS.TREASURE_MAP, qty: '+1', label: 'Define Haritası' },
                  ].map((reward) => (
                    <div
                      key={`exam-reward-${reward.id}`}
                      className="flex flex-col items-center justify-center rounded-xl bg-slate-950/90 border border-amber-400/35 p-2 text-center"
                    >
                      {blockPreviews[reward.id] && (
                        <img
                          src={blockPreviews[reward.id]}
                          alt={reward.label}
                          className="w-8 h-8 mb-1"
                          style={{ imageRendering: 'pixelated' }}
                        />
                      )}
                      <span className="text-xs font-black text-amber-300">{reward.qty}</span>
                      <span className="text-[10px] text-slate-300 leading-tight">{reward.label}</span>
                    </div>
                  ))}
                </div>
                <div className="text-xs text-slate-200 space-y-1">
                  <p>• <strong>+1 Gizemli Define Haritası</strong> kazandı! Kırmızı X işaretini takip edip hazineyi bul!</p>
                  <p>• <strong>3D Altın Şampiyonluk Kupası</strong> evinize yerleştirilmek üzere eklendi!</p>
                  <p>• <strong>Efsanevi Gökkuşağı Kanatları &amp; Tacı</strong> Karakter Stüdyosu'nda açıldı!</p>
                  <p>• <strong>+5 Elmas</strong> ve <strong>+2 Nadir Sandık Anahtarı</strong> çantaya eklendi!</p>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                className="w-full py-3 rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-sm shadow-lg cursor-pointer transition-transform active:scale-95"
              >
                Harika, Oyuna Dön!
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
