import { useState } from 'react'
import { usePanelForced } from './panelContext'
import { getNutritionProfile, setNutritionProfile, ACTIVITY_LABELS, getTrainingAware, setTrainingAware, TRAIN_BONUS, REST_CUT, type ActivityLevel } from '../../lib/nutrition'
import { LedgerCard, CardHead, Row, SegButton, MONO_LABEL, FIELD_STYLE } from './ledgerParts'

export function NutritionCard() {
  const forced = usePanelForced()
  const [nutritionOpenLocal, setNutritionOpen] = useState(false)
  const nutritionOpen = forced || nutritionOpenLocal
  const [nutrition, setNutritionState] = useState(getNutritionProfile)
  const [trainAware, setTrainAware] = useState(getTrainingAware)

function patchNutrition(patch: Partial<ReturnType<typeof getNutritionProfile>>) {
  setNutritionState(prev => ({ ...prev, ...patch }))
  setNutritionProfile(patch)
}

  return (
    <LedgerCard>
      <CardHead
        title="Nutrition profile"
        sub={`${nutrition.goal}${nutrition.height_in && nutrition.age && nutrition.sex
          ? ` / ${Math.floor(nutrition.height_in / 12)}'${nutrition.height_in % 12} / ${nutrition.age} / ${nutrition.sex}`
          : ' / not set up'}`}
        open={nutritionOpen}
        onClick={() => setNutritionOpen(o => !o)}
        last={false}
      />

      {nutritionOpen && (
        <div className="pop-in" style={{ paddingBottom: 8 }}>
          <Row
            label="Height"
            sub="Inches, e.g. 72 = 6'0"
            right={
              <input
                type="number"
                inputMode="numeric"
                aria-label="Height"
                value={nutrition.height_in ?? ''}
                onChange={e => patchNutrition({ height_in: e.target.value === '' ? null : Number(e.target.value) })}
                placeholder="72"
                className="font-mono"
                style={{ ...FIELD_STYLE, width: 80, textAlign: 'right', flexShrink: 0 }}
              />
            }
          />
          <Row
            label="Age"
            sub="Years"
            right={
              <input
                type="number"
                inputMode="numeric"
                aria-label="Age"
                value={nutrition.age ?? ''}
                onChange={e => patchNutrition({ age: e.target.value === '' ? null : Number(e.target.value) })}
                placeholder="30"
                className="font-mono"
                style={{ ...FIELD_STYLE, width: 80, textAlign: 'right', flexShrink: 0 }}
              />
            }
          />

          <div style={{ padding: '12px 0', borderBottom: '1px solid var(--border-default)' }}>
            <p className="font-mono" style={{ ...MONO_LABEL, marginBottom: 8 }}>Sex</p>
            <div style={{ display: 'flex', gap: 8 }}>
              {(['male', 'female'] as const).map(s => (
                <SegButton key={s} on={nutrition.sex === s} onClick={() => patchNutrition({ sex: s })}>{s}</SegButton>
              ))}
            </div>
          </div>

          <div style={{ padding: '12px 0', borderBottom: '1px solid var(--border-default)' }}>
            <p className="font-mono" style={{ ...MONO_LABEL, marginBottom: 8 }}>Activity level</p>
            <select
              aria-label="Activity level"
              value={nutrition.activity}
              onChange={e => patchNutrition({ activity: e.target.value as ActivityLevel })}
              style={{ ...FIELD_STYLE, width: '100%' }}
            >
              {(Object.keys(ACTIVITY_LABELS) as ActivityLevel[]).map(key => (
                <option key={key} value={key}>{ACTIVITY_LABELS[key]}</option>
              ))}
            </select>
          </div>

          <div style={{ padding: '12px 0', borderBottom: '1px solid var(--border-default)' }}>
            <p className="font-mono" style={{ ...MONO_LABEL, marginBottom: 8 }}>Goal</p>
            <div style={{ display: 'flex', gap: 8 }}>
              {(['bulk', 'cut', 'maintain'] as const).map(g => (
                <SegButton key={g} on={nutrition.goal === g} onClick={() => patchNutrition({ goal: g })}>{g}</SegButton>
              ))}
            </div>
          </div>

          <Row
            label="Bulk surplus"
            sub="Calories added on top of TDEE"
            right={
              <input
                type="number"
                inputMode="numeric"
                aria-label="Bulk surplus"
                value={nutrition.bulkSurplus}
                onChange={e => patchNutrition({ bulkSurplus: e.target.value === '' ? 0 : Number(e.target.value) })}
                
                className="font-mono"
                style={{ ...FIELD_STYLE, width: 96, textAlign: 'right', flexShrink: 0 }}
              />
            }
          />
          <Row
            label="Cut deficit"
            sub="Calories subtracted from TDEE"
            right={
              <input
                type="number"
                inputMode="numeric"
                aria-label="Cut deficit"
                value={nutrition.cutDeficit}
                onChange={e => patchNutrition({ cutDeficit: e.target.value === '' ? 0 : Number(e.target.value) })}
                
                className="font-mono"
                style={{ ...FIELD_STYLE, width: 96, textAlign: 'right', flexShrink: 0 }}
              />
            }
          />
          <Row
            label="Fat share"
            sub="Percent of calories from fat. Carbs fill the rest."
            right={
              <input
                type="number"
                inputMode="numeric"
                min={20}
                max={40}
                aria-label="Fat share percent"
                value={Math.round(nutrition.fatPct * 100)}
                onChange={e => { const v = Number(e.target.value); if (v >= 15 && v <= 50) patchNutrition({ fatPct: v / 100 }) }}
                className="font-mono"
                style={{ ...FIELD_STYLE, width: 96, textAlign: 'right', flexShrink: 0 }}
              />
            }
          />
          <Row
            label="Fiber goal"
            sub="Grams per day"
            right={
              <input
                type="number"
                inputMode="numeric"
                aria-label="Fiber goal"
                value={nutrition.fiberGoal}
                onChange={e => patchNutrition({ fiberGoal: e.target.value === '' ? 0 : Number(e.target.value) })}
                className="font-mono"
                style={{ ...FIELD_STYLE, width: 96, textAlign: 'right', flexShrink: 0 }}
              />
            }
          />
          <Row
            label="Sodium limit"
            sub="Milligrams per day"
            right={
              <input
                type="number"
                inputMode="numeric"
                aria-label="Sodium limit"
                value={nutrition.sodiumLimit}
                onChange={e => patchNutrition({ sodiumLimit: e.target.value === '' ? 0 : Number(e.target.value) })}
                className="font-mono"
                style={{ ...FIELD_STYLE, width: 96, textAlign: 'right', flexShrink: 0 }}
              />
            }
          />
          <Row
            label="Protein target"
            sub="Grams per lb bodyweight"
            right={
              <input
                type="number"
                inputMode="decimal"
                step={0.1}
                aria-label="Protein target"
                value={nutrition.proteinPerLb}
                onChange={e => patchNutrition({ proteinPerLb: e.target.value === '' ? 0 : Number(e.target.value) })}
                
                className="font-mono"
                style={{ ...FIELD_STYLE, width: 96, textAlign: 'right', flexShrink: 0 }}
              />
            }
          />

          <div style={{ padding: '12px 0', borderBottom: '1px solid var(--border-default)' }}>
            <p className="font-mono" style={{ ...MONO_LABEL, marginBottom: 4 }}>Training-aware target</p>
            <p style={{ color: 'var(--text-secondary)', fontSize: 12, lineHeight: 1.5, marginBottom: 8 }}>
              +{TRAIN_BONUS} kcal on days you lift or do cardio, -{REST_CUT} on rest days (never below BMR). Also used for on-target XP days.
            </p>
            <div style={{ display: 'flex', gap: 8 }}>
              {([true, false] as const).map(v => (
                <SegButton key={String(v)} on={trainAware === v} onClick={() => { setTrainAware(v); setTrainingAware(v) }}>{v ? 'on' : 'off'}</SegButton>
              ))}
            </div>
          </div>

          <p style={{ color: 'var(--text-secondary)', fontSize: 12, lineHeight: 1.5, padding: '12px 0 8px' }}>
            When a body-fat % is logged in Measurements, the calorie formula uses it directly (Katch-McArdle) and height/age/sex are not needed. Otherwise these fields are required for the fallback formula.
          </p>
        </div>
      )}
    </LedgerCard>
  )
}
