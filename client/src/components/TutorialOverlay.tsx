import React, { useState } from 'react';
import { GACHA_GRADE_ORDER, GRADE_META, MAX_DECK_SIZE } from '@s-defence/shared';
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Crosshair,
  Layers,
  Shield,
  ShoppingBag,
  SkipForward,
  Sparkles,
} from 'lucide-react';

interface TutorialOverlayProps {
  open: boolean;
  onFinish: () => void;
  onSkip: () => void;
}

interface TutorialStep {
  title: string;
  badge: string;
  icon: React.ReactNode;
  body: React.ReactNode;
}

const STEPS: TutorialStep[] = [
  {
    title: '한국인이 만든 디펜스에 오신 것을 환영합니다!',
    badge: '1 / 5 · 게임 목표',
    icon: <Shield className="h-6 w-6 text-amber-400" />,
    body: (
      <div className="space-y-3 text-sm leading-relaxed text-slate-300">
        <p>
          몰려오는 언데드와 마녀 군단으로부터 <strong className="text-sky-300">아군 수호 타워</strong>를
          지키고 총 <strong className="text-amber-300">50 웨이브</strong>를 막아내는 전략 함정
          디펜스입니다.
        </p>
        <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5 text-xs text-slate-300">
          • 1인 솔로와 2인 실시간 협동(방 코드 공유)을 모두 지원합니다.
          <br />• 5/10 웨이브마다 강력한 보스가 출현하며 처치 시 뽑기권·포션·영구 유물을 드랍합니다.
          <br />• 수호 타워 자체를 클릭해 공격력·공격속도·체력을 강화할 수도 있습니다.
        </div>
      </div>
    ),
  },
  {
    title: '8가지 유닛 종류 & 배치 규칙',
    badge: '2 / 5 · 유닛 배치',
    icon: <BookOpen className="h-6 w-6 text-emerald-400" />,
    body: (
      <div className="space-y-3 text-sm leading-relaxed text-slate-300">
        <div className="grid gap-2 sm:grid-cols-2">
          <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs">
            <div className="mb-1 font-bold text-rose-300">경로 위 설치 (적 이동 길)</div>
            <p className="text-slate-300">
              • <strong>근거리</strong>: 가시 덫, 회전 톱날, 용암 발판 등 적이 밟고 지나가는 함정
            </p>
          </div>
          <div className="rounded-xl border border-sky-500/30 bg-sky-500/10 p-3 text-xs">
            <div className="mb-1 font-bold text-sky-300">경로 밖 설치 (빈 땅)</div>
            <p className="text-slate-300">
              • <strong>원거리 · 베기 · 저격(방관) · 연쇄(다중) · 약화(디버프) · 경제 · 지원</strong>
            </p>
          </div>
        </div>
        <p className="text-xs text-slate-400">
          경제 유닛으로 골드를 불리고, 지원 유닛(전쟁 북·대장간 모루 등)으로 주변 딜러를 강화해
          효율을 극대화하세요! (지원형끼리는 서로 버프되지 않습니다.)
        </p>
      </div>
    ),
  },
  {
    title: `덱 편성 (최대 ${MAX_DECK_SIZE}개) & 11단계 등급 체계`,
    badge: '3 / 5 · 덱과 등급',
    icon: <Layers className="h-6 w-6 text-sky-400" />,
    body: (
      <div className="space-y-3 text-sm leading-relaxed text-slate-300">
        <p>
          로비의 <strong>덱 편성</strong>에서 전투에 들고 갈 유닛을{' '}
          <strong className="text-amber-300">최대 {MAX_DECK_SIZE}개</strong>까지 자유롭게 장착할 수
          있습니다.
        </p>
        <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3">
          <div className="mb-2 text-xs font-bold text-slate-300">
            등급이 높을수록 설치 한도는 낮지만 성능 차이가 압도적입니다!
          </div>
          <div className="flex flex-wrap gap-1.5">
            {GACHA_GRADE_ORDER.map((g) => (
              <span
                key={g}
                className={`rounded border px-2 py-0.5 text-[11px] font-bold ${GRADE_META[g].bgClass}`}
              >
                {GRADE_META[g].label} (최대 {GRADE_META[g].defaultMaxPlace})
              </span>
            ))}
          </div>
        </div>
      </div>
    ),
  },
  {
    title: '전략적 전투: 타겟팅 · 상성 · 시너지 · 조기 시작',
    badge: '4 / 5 · 전략 핵심',
    icon: <Crosshair className="h-6 w-6 text-fuchsia-400" />,
    body: (
      <div className="space-y-2.5 text-xs leading-relaxed text-slate-300">
        <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3">
          <div className="mb-1 font-bold text-amber-300">1. 타겟 우선순위 전환</div>
          설치된 함정을 클릭해 <strong>선두 / 강적 / 마무리 / 고속</strong> 중 상황에 맞게 타겟팅을
          바꿀 수 있습니다. (저격형은 기본 강적 우선!)
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3">
          <div className="mb-1 font-bold text-sky-300">2. 적 특성 공략 & 속성 시너지</div>
          • <strong>장갑</strong> → 저격(방어관통)·원소 / <strong>마법저항</strong> → 물리·베기 /{' '}
          <strong>재생</strong> → 화상·독·약화(재생 70% 감소)
          <br />• <strong>냉기 + 물리 = 쇄빙(+25% 피해)</strong> ·{' '}
          <strong>화상 + 독 = 화독(+20%)</strong> ·{' '}
          <strong>전기 + 냉기 = 초전도(+30%·마비)</strong> ·{' '}
          <strong>전기 + 화상 = 과부하(폭발)</strong>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3">
          <div className="mb-1 font-bold text-emerald-300">3. 7단계 재질 강화 & 조기 웨이브 보너스</div>
          목재 → 돌 → 철 → 은(대폭 강화!) → 금 → 다이아몬드 → 무지개까지 강화하세요. 준비가 끝났다면{' '}
          <strong>웨이브 즉시 시작</strong> 버튼으로 추가 골드를 얻을 수 있습니다.
        </div>
      </div>
    ),
  },
  {
    title: '3시간 재입고 상점 & 뽑기 성장',
    badge: '5 / 5 · 로비 성장',
    icon: <ShoppingBag className="h-6 w-6 text-amber-400" />,
    body: (
      <div className="space-y-3 text-sm leading-relaxed text-slate-300">
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs text-slate-200">
          • <strong>유닛 상점</strong>은 <strong>3시간마다 전체 재입고</strong>되며, 중복 없는 미보유
          유닛이 진열됩니다.
          <br />• <strong>뽑기·유물</strong>에서 일반/행운 뽑기권으로 다양한 등급의 유닛을 획득할 수
          있습니다.
          <br />• <strong>레벨 보상</strong>을 통해 레벨업마다 핵심 전략 유닛을 무료로 해금하세요!
        </div>
        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs font-semibold text-emerald-300">
          <Sparkles className="h-4 w-4 shrink-0" />
          튜토리얼을 완료하면 다음 접속부터 자동으로 다시 뜨지 않습니다. (설정에서 언제든 재열람 가능)
        </div>
      </div>
    ),
  },
];

export const TutorialOverlay: React.FC<TutorialOverlayProps> = ({ open, onFinish, onSkip }) => {
  const [stepIdx, setStepIdx] = useState(0);

  if (!open) return null;

  const step = STEPS[stepIdx];
  const isLast = stepIdx === STEPS.length - 1;

  const handleFinish = () => {
    setStepIdx(0);
    onFinish();
  };

  const handleSkip = () => {
    setStepIdx(0);
    onSkip();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-3 sm:p-4 backdrop-blur-sm">
      <div className="flex max-h-[92dvh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-amber-500/40 bg-slate-900 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 bg-slate-950/60 px-5 py-3.5">
          <span className="rounded-full border border-amber-400/40 bg-amber-500/15 px-3 py-0.5 text-xs font-bold text-amber-300">
            {step.badge}
          </span>
          <button
            onClick={handleSkip}
            className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1 text-xs font-bold text-slate-300 transition hover:border-slate-500 hover:bg-slate-700 hover:text-white"
          >
            <SkipForward className="h-3.5 w-3.5" />
            스킵
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6">
          <div className="mb-4 flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-slate-700 bg-slate-950">
              {step.icon}
            </div>
            <h2 className="text-lg font-extrabold text-white">{step.title}</h2>
          </div>
          {step.body}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-slate-800 bg-slate-950/40 px-5 py-3.5">
          <div className="flex items-center gap-1.5">
            {STEPS.map((_, idx) => (
              <button
                key={idx}
                onClick={() => setStepIdx(idx)}
                aria-label={`튜토리얼 ${idx + 1}단계`}
                className={`h-2 rounded-full transition-all ${
                  idx === stepIdx ? 'w-6 bg-amber-400' : 'w-2 bg-slate-700 hover:bg-slate-500'
                }`}
              />
            ))}
          </div>

          <div className="flex items-center gap-2">
            {stepIdx > 0 && (
              <button
                onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
                className="flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-800 px-3.5 py-2 text-xs font-bold text-slate-200 hover:bg-slate-700"
              >
                <ChevronLeft className="h-4 w-4" />
                이전
              </button>
            )}
            {isLast ? (
              <button
                onClick={handleFinish}
                className="rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 px-5 py-2 text-xs font-black text-slate-950 shadow-lg shadow-amber-500/20 hover:brightness-110"
              >
                튜토리얼 완료 & 시작하기
              </button>
            ) : (
              <button
                onClick={() => setStepIdx((i) => Math.min(STEPS.length - 1, i + 1))}
                className="flex items-center gap-1 rounded-xl bg-amber-500 px-4 py-2 text-xs font-black text-slate-950 hover:bg-amber-400"
              >
                다음
                <ChevronRight className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
