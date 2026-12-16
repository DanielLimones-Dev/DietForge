'use client';

import { useState, type FormEvent } from 'react';
import { ClipboardCheck, Dumbbell, Send } from 'lucide-react';
import type { Activity } from '@/lib/training-tracking';
import {
  buildRoutineQuestionnaireCheckIn,
  parseRoutineQuestionnaireNotes,
  ROUTINE_EQUIPMENT_OPTIONS,
  ROUTINE_PAIN_AREAS,
  ROUTINE_PRIORITIES,
  type RoutineQuestionnaireData,
} from '@/lib/routine-questionnaire';

interface PortalRoutineQuestionnaireProps {
  onSave: (activity: Activity) => Promise<void>;
  onSaved: () => void;
}

export function PortalRoutineQuestionnaire({ onSave, onSaved }: PortalRoutineQuestionnaireProps) {
  const [daysPerWeek, setDaysPerWeek] = useState(4);
  const [sessionMinutes, setSessionMinutes] = useState(60);
  const [experience, setExperience] = useState('Intermedio');
  const [equipment, setEquipment] = useState<string>(ROUTINE_EQUIPMENT_OPTIONS[0]);
  const [painAreas, setPainAreas] = useState<string[]>([]);
  const [painDetails, setPainDetails] = useState('');
  const [priorities, setPriorities] = useState<string[]>([]);
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const toggleItem = (list: string[], value: string, setter: (next: string[]) => void) => {
    setter(list.includes(value) ? list.filter((item) => item !== value) : [...list, value]);
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const built = buildRoutineQuestionnaireCheckIn({
      daysPerWeek,
      sessionMinutes,
      experience,
      painAreas,
      painDetails,
      priorities,
      equipment,
      notes,
    });
    if (built.error || !built.activity) {
      setError(built.error ?? 'Revisa los datos del cuestionario.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await onSave(built.activity);
      onSaved();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo guardar el cuestionario de rutina.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="care-card portal-section" aria-labelledby="portal-routine-q-title">
      <header className="portal-section-head">
        <div>
          <span className="portal-kicker">Primer check-in de rutina</span>
          <h2 id="portal-routine-q-title">Cuestionario para armar tu rutina</h2>
          <p>Cuéntale a tu coach si tienes molestias o dolores y qué zonas quieres priorizar antes de crear tu plan.</p>
        </div>
        <span className="portal-status is-on">
          <Dumbbell size={14} aria-hidden="true" />
          Pendiente
        </span>
      </header>

      <form onSubmit={(e) => void handleSubmit(e)} className="care-form mt-3">
        <label>
          Días disponibles por semana *
          <select value={daysPerWeek} onChange={(e) => setDaysPerWeek(Number(e.target.value))}>
            {[1, 2, 3, 4, 5, 6, 7].map((d) => (
              <option key={d} value={d}>
                {d} {d === 1 ? 'día' : 'días'}
              </option>
            ))}
          </select>
        </label>

        <label>
          Tiempo por sesión *
          <select value={sessionMinutes} onChange={(e) => setSessionMinutes(Number(e.target.value))}>
            {[30, 45, 60, 75, 90, 120].map((m) => (
              <option key={m} value={m}>
                {m} min
              </option>
            ))}
          </select>
        </label>

        <label>
          Experiencia entrenando *
          <select value={experience} onChange={(e) => setExperience(e.target.value)}>
            <option value="Principiante">Principiante (0–6 meses)</option>
            <option value="Intermedio">Intermedio (6 meses–2 años)</option>
            <option value="Avanzado">Avanzado (+2 años)</option>
          </select>
        </label>

        <label>
          Lugar / equipo disponible *
          <select value={equipment} onChange={(e) => setEquipment(e.target.value)}>
            {ROUTINE_EQUIPMENT_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        </label>

        <div className="col-span-full grid gap-2">
          <span className="text-xs font-semibold text-gray-500 dark:text-gray-400">
            Dolores o molestias actuales (toca las zonas si aplica)
          </span>
          <div className="flex flex-wrap gap-1.5">
            {ROUTINE_PAIN_AREAS.map((area) => {
              const selected = painAreas.includes(area);
              return (
                <button
                  key={area}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => toggleItem(painAreas, area, setPainAreas)}
                  className={selected ? 'portal-button portal-button-primary' : 'portal-button'}
                  style={{ minHeight: 32, padding: '0 10px', fontSize: 12 }}
                >
                  {area}
                </button>
              );
            })}
          </div>
          <input
            type="text"
            placeholder="Describe molestias, lesiones o movimientos que te causen dolor (opcional)"
            value={painDetails}
            onChange={(e) => setPainDetails(e.target.value)}
            maxLength={1000}
          />
        </div>

        <div className="col-span-full grid gap-2">
          <span className="text-xs font-semibold text-gray-500 dark:text-gray-400">
            Prioridades que quieres trabajar más
          </span>
          <div className="flex flex-wrap gap-1.5">
            {ROUTINE_PRIORITIES.map((priority) => {
              const selected = priorities.includes(priority);
              return (
                <button
                  key={priority}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => toggleItem(priorities, priority, setPriorities)}
                  className={selected ? 'portal-button portal-button-primary' : 'portal-button'}
                  style={{ minHeight: 32, padding: '0 10px', fontSize: 12 }}
                >
                  {priority}
                </button>
              );
            })}
          </div>
        </div>

        <label className="col-span-full">
          Notas adicionales para tu rutina (opcional)
          <textarea
            rows={2}
            placeholder="Ej. Prefiero entrenar en la mañana, quiero evitar sentadilla con barra..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            maxLength={2000}
          />
        </label>

        {error && (
          <p role="alert" className="care-notice col-span-full">
            {error}
          </p>
        )}

        <div className="col-span-full">
          <button
            type="submit"
            disabled={busy}
            className="portal-button portal-button-primary portal-submit"
          >
            <Send size={15} aria-hidden="true" />
            {busy ? 'Enviando respuestas…' : 'Enviar cuestionario de rutina'}
          </button>
        </div>
      </form>
    </section>
  );
}

export function CoachRoutineQuestionnaireSummary({ response }: { response: Activity }) {
  const q =
    (response.data?.routine_questionnaire as RoutineQuestionnaireData | undefined) ??
    (typeof response.data?.notes === 'string'
      ? parseRoutineQuestionnaireNotes(response.data.notes, String(response.data?.date ?? ''))
      : null);
  if (!q) return null;

  return (
    <section className="care-card portal-section" aria-label="Cuestionario inicial de rutina del cliente">
      <header className="portal-section-head">
        <div>
          <span className="portal-kicker">Primer check-in de rutina</span>
          <h3>Preferencias y dolores para armar la rutina</h3>
        </div>
        <span className="portal-status is-on">
          <ClipboardCheck size={14} aria-hidden="true" />
          Completado
        </span>
      </header>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
        <div className="rounded-lg border border-black/10 dark:border-white/10 p-2.5">
          <span className="block text-[10px] uppercase tracking-wider text-gray-500">Disponibilidad</span>
          <strong>{q.daysPerWeek} días · {q.sessionMinutes} min</strong>
        </div>
        <div className="rounded-lg border border-black/10 dark:border-white/10 p-2.5">
          <span className="block text-[10px] uppercase tracking-wider text-gray-500">Experiencia</span>
          <strong>{q.experience}</strong>
        </div>
        <div className="rounded-lg border border-black/10 dark:border-white/10 p-2.5">
          <span className="block text-[10px] uppercase tracking-wider text-gray-500">Equipo</span>
          <strong>{q.equipment}</strong>
        </div>
        <div className="rounded-lg border border-black/10 dark:border-white/10 p-2.5">
          <span className="block text-[10px] uppercase tracking-wider text-gray-500">Prioridades</span>
          <strong>{q.priorities?.length ? q.priorities.join(', ') : 'Sin especificar'}</strong>
        </div>
      </div>

      {(q.painAreas?.length > 0 || q.painDetails) && (
        <p className="text-xs">
          <strong>Dolores / molestias:</strong>{' '}
          {[...(q.painAreas ?? []), q.painDetails].filter(Boolean).join(' · ')}
        </p>
      )}
      {q.notes && (
        <p className="text-xs text-gray-500 dark:text-gray-400">
          <strong>Notas:</strong> {q.notes}
        </p>
      )}
    </section>
  );
}
