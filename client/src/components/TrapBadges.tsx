import React from 'react';
import { GRADE_META, TrapDefinition } from '@s-defence/shared';

const CATEGORY_META: Record<TrapDefinition['category'], { label: string; cls: string }> = {
  ranged: { label: '원거리', cls: 'bg-sky-500/20 text-sky-300 border-sky-500/40' },
  melee: { label: '근거리', cls: 'bg-rose-500/20 text-rose-300 border-rose-500/40' },
  slash: { label: '베기', cls: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40' },
  sniper: { label: '저격', cls: 'bg-indigo-500/20 text-indigo-300 border-indigo-400/50' },
  chain: { label: '연쇄', cls: 'bg-cyan-500/20 text-cyan-300 border-cyan-400/50' },
  debuff: { label: '약화', cls: 'bg-pink-500/20 text-pink-300 border-pink-400/50' },
  economy: { label: '경제', cls: 'bg-amber-500/20 text-amber-300 border-amber-500/40' },
  support: { label: '지원', cls: 'bg-violet-500/20 text-violet-300 border-violet-500/40' },
};

const ELEMENT_META: Record<TrapDefinition['element'], { label: string; cls: string }> = {
  physical: { label: '물리', cls: 'bg-slate-600/40 text-slate-200 border-slate-500/40' },
  poison: { label: '독', cls: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40' },
  frost: { label: '냉기', cls: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40' },
  fire: { label: '불', cls: 'bg-orange-500/20 text-orange-300 border-orange-500/40' },
};

const COMBAT_CATEGORIES = new Set<TrapDefinition['category']>([
  'ranged',
  'melee',
  'slash',
  'sniper',
  'chain',
  'debuff',
]);

export const TrapBadges: React.FC<{ trap: TrapDefinition }> = ({ trap }) => {
  const grade = GRADE_META[trap.grade];
  const cat = CATEGORY_META[trap.category];
  const elem = ELEMENT_META[trap.element];

  return (
    <div className="flex flex-wrap gap-1">
      <span className={`rounded border px-1.5 py-0.5 text-[10px] font-bold ${grade.bgClass}`}>
        {grade.label}
      </span>
      <span className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${cat.cls}`}>
        {cat.label}
      </span>
      {COMBAT_CATEGORIES.has(trap.category) && (
        <span className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${elem.cls}`}>
          {elem.label}
        </span>
      )}
      {trap.isAoe && (
        <span className="rounded border border-yellow-500/40 bg-yellow-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-yellow-300">
          광역
        </span>
      )}
      {trap.armorPierce && (
        <span className="rounded border border-indigo-400/50 bg-indigo-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-200">
          방관
        </span>
      )}
    </div>
  );
};
