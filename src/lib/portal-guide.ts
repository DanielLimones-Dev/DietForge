import type { PortalModuleKey, PortalVisibility } from './portal-visibility';

export type PortalGuideTopic = PortalModuleKey;

export interface PortalGuideItem {
  key: PortalGuideTopic;
  title: string;
  quickLabel: string;
  shortSummary: string;
  description: string;
  bullets: string[];
}

export function portalGuideItem(topic: PortalGuideTopic, routineOnly = false): PortalGuideItem {
  const items: Record<PortalGuideTopic, PortalGuideItem> = {
    diet: {
      key: 'diet',
      title: 'Dieta y Mis menús',
      quickLabel: 'Ver mi dieta de hoy',
      shortSummary: 'Consulta tus comidas, porciones y marca lo que ya cumpliste.',
      description:
        'Aquí ves tu plan de alimentación diario y los menús o recetas asignados por tu coach.',
      bullets: [
        'Plan de alimentación: marca cada comida conforme la terminas en el día.',
        'Día Normal vs Descanso: si tu plan tiene dos columnas, usa la que corresponda al día.',
        'Mis menús: consulta opciones equivalentes, recetas e ingredientes.',
      ],
    },
    training: {
      key: 'training',
      title: 'Entrenamiento y Rutina',
      quickLabel: 'Registrar mi rutina',
      shortSummary: 'Revisa tus ejercicios por semana/día y registra peso, reps y fatiga.',
      description:
        'Aquí tienes tu programa por semanas y días, con videos de técnica y registro de cada serie.',
      bullets: [
        'Series y Reps: cuántas series hacer y el rango de repeticiones objetivo.',
        'Carga (kg): anota el peso real que levantaste en cada serie.',
        'RIR / RPE / %1RM: RIR son las repeticiones que te guardas antes del fallo; RPE es el esfuerzo percibido del 1 al 10.',
      ],
    },
    progress: {
      key: 'progress',
      title: routineOnly ? 'Check-in de rutina y fotos' : 'Progreso y Check-in',
      quickLabel: routineOnly ? 'Enviar check-in de rutina' : 'Enviar check-in y fotos',
      shortSummary: routineOnly
        ? 'Reporta tu cumplimiento de rutina, energía y fotos de progreso.'
        : 'Envía tu peso, medidas, adherencia y fotos de progreso para tu coach.',
      description: routineOnly
        ? 'Tu espacio de seguimiento enfocado en entrenamiento: solo la fecha es obligatoria; el peso, medidas y fotos son opcionales.'
        : 'Desde aquí le mandas a tu coach tu actualización periódica para ajustar tu plan.',
      bullets: routineOnly
        ? [
            'Fecha obligatoria; el peso corporal es opcional en este modo.',
            'Adherencia de rutina: indica % de entrenamiento/cardio y tu energía o sueño.',
            'Fotos de progreso: sube las posiciones que te pida tu coach (privadas).',
          ]
        : [
            'Fecha y peso (kg) son obligatorios; medidas y adherencia son opcionales.',
            'Fotos de progreso: sube hasta 8 ángulos de forma privada para revisión del coach.',
            'Historial: abajo puedes consultar tus envíos anteriores y evaluaciones.',
          ],
    },
    agenda: {
      key: 'agenda',
      title: 'Agenda y Citas',
      quickLabel: 'Agendar o ver cita',
      shortSummary: 'Solicita una revisión o consulta la fecha de tu próxima cita.',
      description:
        'Te permite pedir horario con tu coach y ver el estado de tus citas y fechas clave.',
      bullets: [
        'Elige fecha, hora disponible y un motivo breve para solicitar cita.',
        'Verás si tu cita está pendiente o ya fue confirmada por tu coach.',
      ],
    },
    chat: {
      key: 'chat',
      title: 'Chat con tu coach',
      quickLabel: 'Escribirle a mi coach',
      shortSummary: 'Resuelve dudas rápidas o envía comentarios directos.',
      description:
        'Canal directo con tu coach para dudas sobre ejercicios, sustituciones o seguimiento.',
      bullets: [
        'Escribe mensajes cortos cuando tengas dudas puntuales de tu plan.',
        'Tu historial de conversación queda guardado en este mismo espacio.',
      ],
    },
  };

  return items[topic];
}

export function visiblePortalGuideItems(
  visibility: PortalVisibility,
  routineOnly = false
): PortalGuideItem[] {
  const order: PortalGuideTopic[] = ['diet', 'training', 'progress', 'agenda', 'chat'];
  return order
    .filter((key) => visibility[key] !== false)
    .map((key) => portalGuideItem(key, routineOnly));
}
