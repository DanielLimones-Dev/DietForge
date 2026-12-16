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

export const ROUTINE_QUESTIONNAIRE_MARKER = '[Cuestionario inicial de rutina]';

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

export function parseRoutineQuestionnaireNotes(notes: string, fallbackDate = ''): RoutineQuestionnaireData | null {
  if (!notes.startsWith(ROUTINE_QUESTIONNAIRE_MARKER)) return null;
  const lines = notes.split('\n');
  const get = (prefix: string) => {
    const line = lines.find((l) => l.startsWith(prefix));
    return line ? line.slice(prefix.length).trim() : '';
  };
  const disp = get('Días disponibles:');
  const daysMatch = disp.match(/(\d+)\s*días/);
  const minMatch = disp.match(/(\d+)\s*min/);
  const painRaw = get('Dolores/molestias:');
  const painParts =
    painRaw && painRaw !== 'Ninguno reportado'
      ? painRaw.split(' · ').map((s) => s.trim()).filter(Boolean)
      : [];
  const painAreas = painParts.filter((p) => (ROUTINE_PAIN_AREAS as readonly string[]).includes(p));
  const painDetails = painParts.filter((p) => !(ROUTINE_PAIN_AREAS as readonly string[]).includes(p)).join(' · ');
  const prioritiesRaw = get('Prioridades:');
  const priorities = prioritiesRaw ? prioritiesRaw.split(',').map((s) => s.trim()).filter(Boolean) : [];

  return {
    daysPerWeek: daysMatch ? Number(daysMatch[1]) : 4,
    sessionMinutes: minMatch ? Number(minMatch[1]) : 60,
    experience: get('Experiencia:') || 'Intermedio',
    painAreas,
    painDetails,
    priorities,
    equipment: get('Equipo:') || 'Gimnasio completo',
    notes: get('Notas:'),
    submittedAt: fallbackDate,
  };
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
      (a) =>
        a.kind === 'checkin' &&
        (a.data?.event_type === 'routine_questionnaire_response' ||
          (typeof a.data?.notes === 'string' && a.data.notes.startsWith(ROUTINE_QUESTIONNAIRE_MARKER)))
    ) ?? null;
  const raw = response?.data?.routine_questionnaire;
  const data =
    raw && typeof raw === 'object'
      ? (raw as RoutineQuestionnaireData)
      : typeof response?.data?.notes === 'string'
        ? parseRoutineQuestionnaireNotes(response.data.notes, String(response.data.date ?? ''))
        : null;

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
  const notes = input.notes.trim().slice(0, 2000).replace(/\n+/g, ' ');
  const experience = input.experience.trim() || 'Intermedio';
  const equipment = input.equipment.trim() || 'Gimnasio completo';

  const summaryLines = [
    ROUTINE_QUESTIONNAIRE_MARKER,
    `Días disponibles: ${input.daysPerWeek} días/semana · ${input.sessionMinutes} min/sesión`,
    `Experiencia: ${experience}`,
    `Equipo: ${equipment}`,
    painAreas.length || painDetails
      ? `Dolores/molestias: ${[...painAreas, painDetails].filter(Boolean).join(' · ')}`
      : 'Dolores/molestias: Ninguno reportado',
    priorities.length ? `Prioridades: ${priorities.join(', ')}` : '',
    notes ? `Notas: ${notes}` : '',
  ].filter(Boolean);

  // `dietforge_validate_checkin` only permits standard checkin keys and weight 20..500.
  return {
    error: null,
    activity: {
      id: crypto.randomUUID(),
      kind: 'checkin',
      data: {
        date: trainingDateValue(),
        weight: 20,
        notes: summaryLines.join('\n').slice(0, 5000),
      },
    },
  };
}
