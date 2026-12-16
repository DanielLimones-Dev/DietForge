import { trainingDateValue } from './training';
import type { Activity } from './training-tracking';

export const ROUTINE_PAIN_AREAS = [
  'Hombro',
  'Espalda baja',
  'Rodilla',
  'Cuello',
  'Muñeca',
  'Cadera',
  'Tobillo',
] as const;

export const ROUTINE_PRIORITIES = [
  'Espalda',
  'Pecho',
  'Hombros',
  'Brazos',
  'Glúteo',
  'Pierna',
  'Abdomen',
  'Resistencia',
] as const;

export const ROUTINE_EQUIPMENT_OPTIONS = [
  'Gimnasio completo',
  'Casa con mancuernas',
  'Bandas / peso corporal',
] as const;

export interface RoutineQuestionnaireData {
  daysPerWeek: number;
  sessionMinutes: number;
  experience: string;
  painAreas: string[];
  painDetails: string;
  priorities: string[];
  equipment: string;
  notes: string;
  submittedAt: string;
}

export interface RoutineQuestionnaireInput {
  daysPerWeek: number;
  sessionMinutes: number;
  experience: string;
  painAreas: string[];
  painDetails: string;
  priorities: string[];
  equipment: string;
  notes: string;
}

export function extractRoutineQuestionnaireState(activity: Activity[]): {
  latestConfig: Activity | null;
  enabled: boolean;
  response: Activity | null;
  data: RoutineQuestionnaireData | null;
} {
  const configs = activity
    .filter((a) => a.kind === 'event' && a.data?.event_type === 'routine_questionnaire')
    .sort((a, b) =>
      String(a.data?.updated_at ?? a.data?.date ?? '').localeCompare(
        String(b.data?.updated_at ?? b.data?.date ?? '')
      )
    );
  const latestConfig = configs.at(-1) ?? null;
  const enabled = Boolean(latestConfig?.data?.enabled);

  const response =
    activity.find(
      (a) => a.kind === 'checkin' && a.data?.event_type === 'routine_questionnaire_response'
    ) ?? null;
  const raw = response?.data?.routine_questionnaire;
  const data =
    raw && typeof raw === 'object' ? (raw as RoutineQuestionnaireData) : null;

  return { latestConfig, enabled, response, data };
}

export function buildRoutineQuestionnaireCheckIn(
  input: RoutineQuestionnaireInput
): { error: string | null; activity: Activity | null } {
  if (!Number.isInteger(input.daysPerWeek) || input.daysPerWeek < 1 || input.daysPerWeek > 7) {
    return { error: 'Selecciona entre 1 y 7 días disponibles por semana.', activity: null };
  }
  if (!Number.isFinite(input.sessionMinutes) || input.sessionMinutes < 15 || input.sessionMinutes > 240) {
    return { error: 'Selecciona una duración de sesión válida.', activity: null };
  }
  const painAreas = input.painAreas.map((v) => v.trim()).filter(Boolean).slice(0, 10);
  const priorities = input.priorities.map((v) => v.trim()).filter(Boolean).slice(0, 10);
  const painDetails = input.painDetails.trim().slice(0, 1000);
  const notes = input.notes.trim().slice(0, 2000);
  const experience = input.experience.trim() || 'Intermedio';
  const equipment = input.equipment.trim() || 'Gimnasio completo';
  const submittedAt = new Date().toISOString();

  const summaryLines = [
    'Cuestionario inicial de rutina',
    `Días disponibles: ${input.daysPerWeek} días/semana · ${input.sessionMinutes} min/sesión`,
    `Experiencia: ${experience}`,
    `Equipo: ${equipment}`,
    painAreas.length || painDetails
      ? `Dolores/molestias: ${[...painAreas, painDetails].filter(Boolean).join(' · ')}`
      : 'Dolores/molestias: Ninguno reportado',
    priorities.length ? `Prioridades: ${priorities.join(', ')}` : '',
    notes ? `Notas: ${notes}` : '',
  ].filter(Boolean);

  return {
    error: null,
    activity: {
      id: crypto.randomUUID(),
      kind: 'checkin',
      data: {
        mode: 'routine_only',
        weight: 1,
        date: trainingDateValue(),
        notes: summaryLines.join('\n'),
        event_type: 'routine_questionnaire_response',
        routine_questionnaire: {
          daysPerWeek: input.daysPerWeek,
          sessionMinutes: input.sessionMinutes,
          experience,
          painAreas,
          painDetails,
          priorities,
          equipment,
          notes,
          submittedAt,
        } satisfies RoutineQuestionnaireData,
      },
    },
  };
}
