import React, { useMemo, useState } from 'react';
import {
  AWAKENED_ELEMENT_META,
  GACHA_GRADE_ORDER,
  getAwakeningRequirement,
  getEvolutionRequirement,
  getTranscendenceRequirement,
  getUnitDisplayName,
  getUnitLevelUpCost,
  getUnitSkills,
  getUnitStatMultipliers,
  GRADE_META,
  MATERIAL_ITEM_META,
  MATERIAL_KEYS,
  MaterialInventory,
  MAX_UNIT_LEVEL,
  normalizeUnitProgress,
  PlayerProfile,
  ProgressionMaterialKey,
  romanNumeral,
  TRAP_MAP,
} from '@s-defence/shared';
import { ArrowLeft, ArrowUpCircle, Crown, Flame, Lock, Sparkles, Swords, X, Zap } from 'lucide-react';
import { awakenUnit, evolveUnit, levelUpUnit, transcendUnit } from '../api/client';
import { sound } from '../game/sound';
import { TrapBadges } from './TrapBadges';

interface UnitGrowthModalProps {
  open: boolean;
  profile: PlayerProfile;
  onClose: () => void;
  onProfileUpdate: (p: PlayerProfile) => void;
}

export const UnitGrowthModal: React.FC<UnitGrowthModalProps> = ({
  open,
  profile,
  onClose,
  onProfileUpdate,
}) => {
  const sortedUnitIds = useMemo(() => {
    return [...profile.unlockedTrapIds].sort((a, b) => {
      const ta = TRAP_MAP[a];
      const tb = TRAP_MAP[b];
      if (!ta || !tb) return 0;
      const ga = GACHA_GRADE_ORDER.indexOf(ta.grade);
      const gb = GACHA_GRADE_ORDER.indexOf(tb.grade);
      if (gb !== ga) return gb - ga;
      return ta.cost - tb.cost;
    });
  }, [profile.unlockedTrapIds]);

  const [selectedId, setSelectedId] = useState<string>(sortedUnitIds[0] || '');
  const [mobileShowDetail, setMobileShowDetail] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errMsg, setErrMsg] = useState<string | null>(null);
  const [okMsg, setOkMsg] = useState<string | null>(null);

  if (!open) return null;

  const activeId = TRAP_MAP[selectedId] ? selectedId : sortedUnitIds[0];
  const def = activeId ? TRAP_MAP[activeId] : null;
  const prog = def ? normalizeUnitProgress(profile.unitProgress[def.id]) : null;
  const mults = def && prog ? getUnitStatMultipliers(prog, def.category) : null;
  const skills = def ? getUnitSkills(def) : [];

  const runAction = async (fn: () => Promise<PlayerProfile>, successText: string) => {
    setBusy(true);
    setErrMsg(null);
    setOkMsg(null);
    try {
      const updated = await fn();
      onProfileUpdate(updated);
      setOkMsg(successText);
      sound.playUpgrade();
    } catch (e) {
      setErrMsg((e as Error).message);
      sound.playError();
    } finally {
      setBusy(false);
    }
  };

  const hasEnough = (gold: number, mats: Partial<MaterialInventory>): boolean => {
    if (profile.lobbyGold < gold) return false;
    for (const [k, amt] of Object.entries(mats) as Array<[ProgressionMaterialKey, number]>) {
      if (amt && (profile.materials[k] ?? 0) < amt) return false;
    }
    return true;
  };

  const renderMaterialChips = (mats: Partial<MaterialInventory>) => (
    <div className="flex flex-wrap gap-1.5">
      {(Object.entries(mats) as Array<[ProgressionMaterialKey, number]>).map(([k, req]) => {
        if (!req || req <= 0) return null;
        const have = profile.materials[k] ?? 0;
        const ok = have >= req;
        const meta = MATERIAL_ITEM_META[k];
        return (
          <span
            key={k}
            className={`rounded border px-1.5 py-0.5 text-[11px] font-bold ${
              ok
                ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-200'
                : 'border-rose-500/40 bg-rose-500/15 text-rose-200'
            }`}
          >
            {meta.shortName} {have}/{req}
          </span>
        );
      })}
    </div>
  );

  const lvlCost = def && prog ? getUnitLevelUpCost(def.grade, prog.level) : null;
  const transcReq =
    def && prog ? getTranscendenceRequirement(def.grade, prog.transcendence, def.element) : null;
  const awkReq = def ? getAwakeningRequirement(def.grade, def.element) : null;
  const evoReq = def ? getEvolutionRequirement(def.grade) : null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-2 sm:p-4 backdrop-blur-sm">
      <div className="flex max-h-[92dvh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-slate-700 bg-slate-900 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3 sm:px-5">
          <div className="flex items-center gap-2">
            <Swords className="h-5 w-5 text-amber-400" />
            <h2 className="text-base font-extrabold text-amber-300 sm:text-lg">
              유닛 성장 (레벨업 · 초월 · 각성 · 진화)
            </h2>
          </div>
          <div className="flex items-center gap-3">
            <span className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-2.5 py-1 text-xs font-bold text-amber-300">
              {profile.lobbyGold.toLocaleString()} G
            </span>
            <button
              onClick={onClose}
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Material Inventory Strip */}
        <div className="flex gap-1.5 overflow-x-auto border-b border-slate-800 bg-slate-950/70 px-4 py-2">
          {MATERIAL_KEYS.map((k) => {
            const meta = MATERIAL_ITEM_META[k];
            const count = profile.materials[k] ?? 0;
            return (
              <div
                key={k}
                title={meta.description}
                className={`flex shrink-0 items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-bold ${meta.bgClass}`}
              >
                <span>{meta.shortName}</span>
                <span className="font-mono text-white">{count}</span>
              </div>
            );
          })}
        </div>

        {errMsg && (
          <div className="border-b border-rose-500/30 bg-rose-500/10 px-4 py-2 text-xs font-semibold text-rose-300">
            {errMsg}
          </div>
        )}
        {okMsg && (
          <div className="border-b border-emerald-500/30 bg-emerald-500/10 px-4 py-2 text-xs font-semibold text-emerald-300">
            {okMsg}
          </div>
        )}

        {/* Body */}
        <div className="flex flex-1 overflow-hidden">
          {/* Left Unit List */}
          <div
            className={`w-full overflow-y-auto border-r border-slate-800 p-3 md:w-80 md:block ${
              mobileShowDetail ? 'hidden' : 'block'
            }`}
          >
            <div className="space-y-2">
              {sortedUnitIds.map((id) => {
                const u = TRAP_MAP[id];
                if (!u) return null;
                const up = normalizeUnitProgress(profile.unitProgress[id]);
                const active = id === activeId;
                return (
                  <button
                    key={id}
                    onClick={() => {
                      setSelectedId(id);
                      setMobileShowDetail(true);
                      setErrMsg(null);
                      setOkMsg(null);
                    }}
                    className={`flex w-full flex-col gap-1 rounded-xl border p-2.5 text-left transition ${
                      active
                        ? 'border-amber-400 bg-amber-500/15'
                        : 'border-slate-800 bg-slate-950/60 hover:border-slate-600'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="text-sm font-extrabold"
                        style={{ color: GRADE_META[u.grade].color }}
                      >
                        {getUnitDisplayName(u, up)}
                      </span>
                      <span className="text-[11px] font-bold text-slate-300">
                        Lv.{up.level}
                        {up.transcendence > 0 ? ` · ${romanNumeral(up.transcendence)}` : ''}
                      </span>
                    </div>
                    <TrapBadges trap={u} progress={up} />
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right Detail Panel */}
          <div
            className={`flex-1 overflow-y-auto p-4 sm:p-5 md:block ${
              mobileShowDetail ? 'block' : 'hidden'
            }`}
          >
            {def && prog && mults ? (
              <div className="space-y-4">
                <button
                  onClick={() => setMobileShowDetail(false)}
                  className="mb-1 flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-bold text-slate-200 md:hidden"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  유닛 목록으로
                </button>

                {/* Unit Summary Header */}
                <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3
                        className="text-xl font-black"
                        style={{ color: GRADE_META[def.grade].color }}
                      >
                        {getUnitDisplayName(def, prog)}
                      </h3>
                      {prog.evolved && def.evolvedName && (
                        <div className="text-[11px] text-slate-400">기존 이름: {def.name}</div>
                      )}
                    </div>
                    <div className="text-right text-xs text-slate-300">
                      <div>
                        최대 설치 한도:{' '}
                        <strong className="text-amber-300">
                          {def.maxPlaceCount + mults.extraPlaceLimit}기
                        </strong>
                        {prog.awakened && (
                          <span className="ml-1 text-pink-300">(각성 +1 적용)</span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        성장 배율: 위력 ×{mults.powerMult.toFixed(2)} · 공속 ×
                        {mults.speedMult.toFixed(2)}
                        {mults.rangeBonus > 0 ? ` · 사거리 +${mults.rangeBonus}` : ''}
                      </div>
                    </div>
                  </div>
                  <div className="mt-2">
                    <TrapBadges trap={def} progress={prog} />
                  </div>
                  <p className="mt-2 text-xs text-slate-400">{def.description}</p>
                </div>

                {/* 4 Progression Stages */}
                <div className="grid gap-3 lg:grid-cols-2">
                  {/* 1. Level Up */}
                  <div className="flex flex-col justify-between rounded-xl border border-sky-500/30 bg-sky-500/5 p-3.5">
                    <div>
                      <div className="mb-1 flex items-center justify-between">
                        <span className="flex items-center gap-1.5 text-sm font-bold text-sky-300">
                          <ArrowUpCircle className="h-4 w-4" />
                          1. 유닛 레벨업
                        </span>
                        <span className="text-xs font-bold text-white">
                          Lv.{prog.level} / {MAX_UNIT_LEVEL}
                        </span>
                      </div>
                      <p className="mb-3 text-xs text-slate-400">
                        로비 골드로 레벨을 올려 기본 능력치를 강화합니다. Lv.10 달성 시 초월이 열립니다.
                      </p>
                    </div>
                    {lvlCost !== null ? (
                      <button
                        disabled={busy || profile.lobbyGold < lvlCost}
                        onClick={() =>
                          runAction(
                            () => levelUpUnit(profile.id, def.id),
                            `${def.name} Lv.${prog.level + 1} 달성!`
                          )
                        }
                        className="w-full rounded-lg bg-sky-500 py-2 text-xs font-black text-slate-950 hover:bg-sky-400 disabled:opacity-40"
                      >
                        레벨업 ({lvlCost.toLocaleString()} G)
                      </button>
                    ) : (
                      <div className="rounded-lg bg-emerald-500/15 py-2 text-center text-xs font-bold text-emerald-300">
                        최대 레벨 (Lv.10) 달성!
                      </div>
                    )}
                  </div>

                  {/* 2. Transcendence I -> II -> III */}
                  <div className="flex flex-col justify-between rounded-xl border border-teal-500/30 bg-teal-500/5 p-3.5">
                    <div>
                      <div className="mb-1 flex items-center justify-between">
                        <span className="flex items-center gap-1.5 text-sm font-bold text-teal-300">
                          <Zap className="h-4 w-4" />
                          2. 초월 (I · II · III)
                        </span>
                        <span className="text-xs font-bold text-teal-200">
                          {prog.transcendence > 0
                            ? `초월 ${romanNumeral(prog.transcendence)}`
                            : '미초월'}
                        </span>
                      </div>
                      <p className="mb-2 text-xs text-slate-400">
                        I: 스킬 I 해금 · II: 스킬 II 해금 · III: 스킬 능력치 대폭 강화
                      </p>
                      {transcReq && (
                        <div className="mb-2.5 space-y-1">
                          <div className="text-[11px] font-semibold text-amber-300">
                            필요 골드: {transcReq.gold.toLocaleString()} G
                          </div>
                          {renderMaterialChips(transcReq.materials)}
                        </div>
                      )}
                    </div>
                    {transcReq ? (
                      <button
                        disabled={
                          busy ||
                          prog.level < MAX_UNIT_LEVEL ||
                          !hasEnough(transcReq.gold, transcReq.materials)
                        }
                        onClick={() =>
                          runAction(
                            () => transcendUnit(profile.id, def.id),
                            `${def.name} 초월 ${romanNumeral(transcReq.targetTier)} 달성!`
                          )
                        }
                        className="w-full rounded-lg bg-teal-400 py-2 text-xs font-black text-slate-950 hover:bg-teal-300 disabled:opacity-40"
                      >
                        {prog.level < MAX_UNIT_LEVEL
                          ? 'Lv.10 필요'
                          : `초월 ${romanNumeral(transcReq.targetTier)} 진행`}
                      </button>
                    ) : (
                      <div className="rounded-lg bg-teal-500/20 py-2 text-center text-xs font-bold text-teal-200">
                        초월 III 완료!
                      </div>
                    )}
                  </div>

                  {/* 3. Awakening */}
                  <div className="flex flex-col justify-between rounded-xl border border-pink-500/35 bg-pink-500/5 p-3.5">
                    <div>
                      <div className="mb-1 flex items-center justify-between">
                        <span className="flex items-center gap-1.5 text-sm font-bold text-pink-300">
                          <Flame className="h-4 w-4" />
                          3. 각성
                        </span>
                        <span className="text-xs font-bold text-pink-200">
                          {prog.awakened ? '각성 완료' : '초월 III 필요'}
                        </span>
                      </div>
                      <p className="mb-2 text-xs text-slate-400">
                        속성 강화(<strong>{AWAKENED_ELEMENT_META[def.element].name}</strong>),
                        설치제한 +1, 화려한 외형/스킬 연출, 능력치 대폭 상승!
                      </p>
                      {!prog.awakened && awkReq && (
                        <div className="mb-2.5 space-y-1">
                          <div className="text-[11px] font-semibold text-amber-300">
                            필요 골드: {awkReq.gold.toLocaleString()} G
                          </div>
                          {renderMaterialChips(awkReq.materials)}
                        </div>
                      )}
                    </div>
                    {prog.awakened ? (
                      <div className="rounded-lg bg-pink-500/20 py-2 text-center text-xs font-bold text-pink-200">
                        각성 완료 ({AWAKENED_ELEMENT_META[def.element].name} 속성)
                      </div>
                    ) : (
                      <button
                        disabled={
                          busy ||
                          prog.transcendence < 3 ||
                          !awkReq ||
                          !hasEnough(awkReq.gold, awkReq.materials)
                        }
                        onClick={() =>
                          runAction(
                            () => awakenUnit(profile.id, def.id),
                            `${def.name} 각성 완료! (${AWAKENED_ELEMENT_META[def.element].name})`
                          )
                        }
                        className="w-full rounded-lg bg-gradient-to-r from-pink-500 to-fuchsia-500 py-2 text-xs font-black text-white hover:brightness-110 disabled:opacity-40"
                      >
                        {prog.transcendence < 3 ? '초월 III 필요' : '유닛 각성하기'}
                      </button>
                    )}
                  </div>

                  {/* 4. Evolution */}
                  <div className="flex flex-col justify-between rounded-xl border border-amber-400/40 bg-amber-500/5 p-3.5">
                    <div>
                      <div className="mb-1 flex items-center justify-between">
                        <span className="flex items-center gap-1.5 text-sm font-bold text-amber-300">
                          <Crown className="h-4 w-4" />
                          4. 진화
                        </span>
                        <span className="text-xs font-bold text-amber-200">
                          {prog.evolved ? '진화 완료' : '각성 필요'}
                        </span>
                      </div>
                      <p className="mb-2 text-xs text-slate-400">
                        이름 변화(<strong>{def.evolvedName}</strong>), 스킬 III(궁극기) 해금, 능력치
                        초대폭 강화!
                      </p>
                      {!prog.evolved && evoReq && (
                        <div className="mb-2.5 space-y-1">
                          <div className="text-[11px] font-semibold text-amber-300">
                            필요 골드: {evoReq.gold.toLocaleString()} G
                          </div>
                          {renderMaterialChips(evoReq.materials)}
                        </div>
                      )}
                    </div>
                    {prog.evolved ? (
                      <div className="rounded-lg bg-gradient-to-r from-amber-500/25 to-fuchsia-500/25 py-2 text-center text-xs font-black text-amber-200">
                        최종 진화 달성!
                      </div>
                    ) : (
                      <button
                        disabled={
                          busy ||
                          !prog.awakened ||
                          !evoReq ||
                          !hasEnough(evoReq.gold, evoReq.materials)
                        }
                        onClick={() =>
                          runAction(
                            () => evolveUnit(profile.id, def.id),
                            `진화 성공! [${def.evolvedName}] 탄생!`
                          )
                        }
                        className="w-full rounded-lg bg-gradient-to-r from-amber-400 via-orange-400 to-fuchsia-500 py-2 text-xs font-black text-slate-950 hover:brightness-110 disabled:opacity-40"
                      >
                        {!prog.awakened ? '각성 완료 필요' : '최종 진화하기'}
                      </button>
                    )}
                  </div>
                </div>

                {/* Skills I, II, III */}
                <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-4">
                  <div className="mb-2.5 flex items-center gap-1.5 text-sm font-bold text-slate-200">
                    <Sparkles className="h-4 w-4 text-amber-400" />
                    자동 발동 스킬 (쿨타임마다 자동 시전)
                  </div>
                  <div className="grid gap-2.5 sm:grid-cols-3">
                    {skills.map((sk) => {
                      const unlocked =
                        (sk.slot === 1 && prog.transcendence >= 1) ||
                        (sk.slot === 2 && prog.transcendence >= 2) ||
                        (sk.slot === 3 && prog.evolved);
                      const unlockHint =
                        sk.slot === 1 ? '초월 I 해금' : sk.slot === 2 ? '초월 II 해금' : '진화 해금';
                      return (
                        <div
                          key={sk.slot}
                          className={`rounded-lg border p-2.5 text-xs ${
                            unlocked
                              ? 'border-amber-500/40 bg-amber-500/10'
                              : 'border-slate-800 bg-slate-900/60 opacity-65'
                          }`}
                        >
                          <div className="mb-1 flex items-center justify-between font-bold">
                            <span className={unlocked ? 'text-amber-300' : 'text-slate-400'}>
                              스킬 {romanNumeral(sk.slot)}: {sk.name}
                            </span>
                            {!unlocked && <Lock className="h-3.5 w-3.5 text-slate-500" />}
                          </div>
                          <p className="text-[11px] text-slate-300">{sk.description}</p>
                          <div className="mt-1.5 flex items-center justify-between text-[10px] text-slate-400">
                            <span>기본 쿨타임 {sk.cooldown}s</span>
                            <span>{unlocked ? '해금됨' : unlockHint}</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            ) : (
              <div className="p-8 text-center text-sm text-slate-500">유닛을 선택해주세요.</div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
