import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildRoutineQuestionnaireCheckIn,
  extractRoutineQuestionnaireState,
} from '../src/lib/routine-questionnaire';

test('extractRoutineQuestionnaireState reads latest config and response', () => {
  assert.deepEqual(extractRoutineQuestionnaireState([]), {
    latestConfig: null,
    enabled: false,
    response: null,
    data: null,
  });

  const built = buildRoutineQuestionnaireCheckIn({
    daysPerWeek: 4,
    sessionMinutes: 60,
    experience: 'Intermedio',
    painAreas: ['Hombro', 'Rodilla'],
    painDetails: 'Molestia leve en press inclinado',
    priorities: ['Espalda', 'Glúteo'],
    equipment: 'Gimnasio completo',
    notes: 'Prefiero entrenar temprano',
  });
  assert.equal(built.error, null);
  assert.ok(built.activity);

  const state = extractRoutineQuestionnaireState([
    {
      id: 'cfg-1',
      kind: 'event',
      data: {
        event_type: 'routine_questionnaire',
        enabled: true,
        updated_at: '2026-12-16T10:00:00Z',
      },
    },
    built.activity!,
  ]);

  assert.equal(state.enabled, true);
  assert.ok(state.response);
  assert.equal(state.data?.daysPerWeek, 4);
  assert.deepEqual(state.data?.painAreas, ['Hombro', 'Rodilla']);
  assert.deepEqual(state.data?.priorities, ['Espalda', 'Glúteo']);
  assert.equal((state.response?.data as Record<string, unknown>)?.weight, 20);
  assert.equal(Object.prototype.hasOwnProperty.call(state.response?.data ?? {}, 'event_type'), false);
});

test('buildRoutineQuestionnaireCheckIn validates daysPerWeek and sessionMinutes', () => {
  assert.ok(
    buildRoutineQuestionnaireCheckIn({
      daysPerWeek: 0,
      sessionMinutes: 60,
      experience: 'Principiante',
      painAreas: [],
      painDetails: '',
      priorities: [],
      equipment: 'Gimnasio completo',
      notes: '',
    }).error
  );

  assert.ok(
    buildRoutineQuestionnaireCheckIn({
      daysPerWeek: 4,
      sessionMinutes: 10,
      experience: 'Principiante',
      painAreas: [],
      painDetails: '',
      priorities: [],
      equipment: 'Gimnasio completo',
      notes: '',
    }).error
  );
});
