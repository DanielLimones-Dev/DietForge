import type { PortalModuleKey, PortalVisibility } from './portal-visibility';

export type PortalGuideTopic = PortalModuleKey;

export interface PortalGuideGlossaryItem {
  term: string;
  meaning: string;
}

export interface PortalGuideItem {
  key: PortalGuideTopic;
  title: string;
  quickLabel: string;
  shortSummary: string;
  description: string;
  steps: string[];
  glossary: PortalGuideGlossaryItem[];
  tip: string;
}

export function portalGuideItem(topic: PortalGuideTopic, routineOnly = false): PortalGuideItem {
  const items: Record<PortalGuideTopic, PortalGuideItem> = {
    diet: {
      key: 'diet',
      title: 'Dieta y Mis menús',
      quickLabel: 'Ver mi dieta de hoy',
      shortSummary: 'Consulta tus comidas, porciones exactas y marca lo que ya cumpliste.',
      description:
        'Aquí ves tu plan de alimentación diario organizado por tiempos de comida y los menús o recetas preparados por tu coach.',
      steps: [
        'Elige la fecha en la parte superior si quieres revisar otro día.',
        'Revisa tus alimentos y porciones en gramos, piezas o cucharadas.',
        'Toca el botón de cada comida para marcarla como completada conforme avances en el día.',
        'Entra a la pestaña "Mis menús" si quieres ver opciones equivalentes, recetas o ingredientes detallados.',
      ],
      glossary: [
        {
          term: 'Día Normal',
          meaning: 'Tu alimentación estándar de los días en que entrenas o sigues tu rutina habitual.',
        },
        {
          term: 'Día de Descanso (Rest Day)',
          meaning: 'Columnas o ajustes pensados para los días sin entrenamiento, si tu plan los incluye.',
        },
        {
          term: 'Mis menús',
          meaning: 'Menús completos y recetas armadas por tu coach para variar comidas sin salirte de tus macros.',
        },
        {
          term: 'Nuevo (aviso)',
          meaning: 'Indica que tu coach realizó un ajuste reciente en tu alimentación para que lo revises.',
        },
      ],
      tip: 'Marca tus comidas al momento para que tu resumen diario ("Dieta de hoy") refleje tu cumplimiento real.',
    },
    training: {
      key: 'training',
      title: 'Entrenamiento y Rutina',
      quickLabel: 'Registrar mi rutina',
      shortSummary: 'Revisa tus ejercicios por semana/día, videos de técnica y registra peso, reps y fatiga.',
      description:
        'Aquí tienes tu programa organizado por semanas y días, con la prescripción exacta de cada ejercicio y el registro de tus sesiones.',
      steps: [
        'Si tu coach habilitó el cuestionario inicial de rutina, llénalo primero con tus molestias y prioridades.',
        'Selecciona la Semana y el Día que te toca entrenar para ver tus ejercicios en orden.',
        'Toca el ícono de video (si está disponible) para revisar la técnica antes de empezar.',
        'Al entrenar, anota Carga (kg), Reps realizadas y RIR en cada serie, marca la casilla de completada, indica tu fatiga (1–10) y guarda la sesión.',
      ],
      glossary: [
        {
          term: 'Series y Reps',
          meaning: 'Número de series a realizar y el rango objetivo de repeticiones (ej. 3 series de 8–12 reps).',
        },
        {
          term: 'Carga (kg)',
          meaning: 'Peso real que usaste en el ejercicio; anotarlo permite ver tu progreso semana a semana.',
        },
        {
          term: 'RIR (Reps in Reserve)',
          meaning: 'Repeticiones que te guardaste antes del fallo muscular (ej. RIR 2 = pudiste hacer 2 más).',
        },
        {
          term: 'RPE / % 1RM',
          meaning: 'RPE mide el esfuerzo percibido del 1 al 10; % 1RM es un porcentaje de tu carga máxima.',
        },
        {
          term: 'Fatiga (1–10)',
          meaning: 'Qué tan exigente sentiste la sesión completa (1 muy ligera, 10 agotamiento total).',
        },
      ],
      tip: 'No necesitas llegar al fallo en todo: respetar el RIR indicado ayuda a tu coach a saber cuándo subir peso.',
    },
    progress: {
      key: 'progress',
      title: routineOnly ? 'Check-in de rutina y fotos' : 'Progreso y Check-in',
      quickLabel: routineOnly ? 'Enviar check-in de rutina' : 'Enviar check-in y fotos',
      shortSummary: routineOnly
        ? 'Reporta tu cumplimiento de rutina, energía, sueño y fotos de progreso.'
        : 'Envía tu peso, medidas, adherencia, sensaciones y fotos de progreso para tu coach.',
      description: routineOnly
        ? 'Tu espacio de seguimiento enfocado en entrenamiento. Solo la fecha es obligatoria; el peso corporal, las medidas y las fotos son opcionales.'
        : 'Desde aquí le envías a tu coach tu actualización periódica para que evalúe tu avance y haga ajustes a tu plan.',
      steps: routineOnly
        ? [
            'Verifica la fecha del reporte (peso corporal es opcional en este modo).',
            'Despliega "Adherencia a la rutina y energía" para indicar tu % de entrenamiento/cardio, energía y sueño.',
            'Despliega "Fotos de progreso" si tu coach te pidió fotos y súbelas por posición.',
            'Agrega notas sobre cargas, molestias o sensaciones y pulsa "Enviar check-in al coach".',
          ]
        : [
            'Ingresa la fecha y tu peso actual en kg (en ayunas y bajo las mismas condiciones).',
            'Opcionalmente despliega "Medidas corporales" y captura cintura, cadera, brazos o piernas en cm.',
            'Opcionalmente llena "Adherencia y bienestar" (% de cumplimiento y sensaciones del 1 al 5).',
            'Sube tus fotos de progreso si corresponde, escribe notas para tu coach y envía el check-in.',
          ],
      glossary: routineOnly
        ? [
            {
              term: 'Entrenamiento / Cardio (%)',
              meaning: 'Porcentaje aproximado de sesiones de pesas o cardio que lograste completar.',
            },
            {
              term: 'Energía y Sueño (1–5)',
              meaning: 'Escala donde 1 es muy bajo/malo y 5 es excelente recuperación y descanso.',
            },
            {
              term: 'Fotos de progreso',
              meaning: 'Imágenes privadas por ángulo (frente, espalda, perfil) que solo tú y tu coach pueden ver.',
            },
          ]
        : [
            {
              term: 'Peso (kg) y Medidas (cm)',
              meaning: 'Indicadores físicos principales; las medidas ayudan a ver cambios aunque el peso no se mueva.',
            },
            {
              term: 'Adherencia (%)',
              meaning: 'Qué porcentaje de tus comidas, suplementos, entrenamiento y cardio cumpliste en el periodo.',
            },
            {
              term: 'Bienestar (1–5)',
              meaning: 'Nivel de energía, sueño, hambre, libido y digestión (1 muy bajo, 5 muy alto).',
            },
            {
              term: 'Fotos de progreso',
              meaning: 'Imágenes privadas por ángulo (hasta 8 posiciones) almacenadas de forma segura.',
            },
          ],
      tip: 'Si se corta tu conexión al enviar, tu borrador queda guardado en la pestaña para reintentarlo sin perder datos.',
    },
    agenda: {
      key: 'agenda',
      title: 'Agenda y Citas',
      quickLabel: 'Agendar o ver cita',
      shortSummary: 'Solicita horario de revisión, consulta tus citas y revisa fechas clave.',
      description:
        'Te permite pedir una cita de seguimiento con tu coach, consultar si ya fue confirmada y ver eventos importantes en el calendario.',
      steps: [
        'Selecciona una fecha disponible en el calendario o formulario.',
        'Elige la hora en intervalos de 15 minutos y escribe un motivo breve (opcional).',
        'Envía la solicitud; verás tu cita en estado "Solicitada" hasta que tu coach la confirme.',
        'Si necesitas cancelar, puedes hacerlo desde la misma tarjeta de tu cita.',
      ],
      glossary: [
        {
          term: 'Solicitada',
          meaning: 'Tu petición ya llegó al coach y está pendiente de confirmación.',
        },
        {
          term: 'Confirmada',
          meaning: 'El horario quedó apartado oficialmente en la agenda de tu coach.',
        },
        {
          term: 'Cancelada',
          meaning: 'La cita fue anulada y el horario volvió a quedar libre.',
        },
      ],
      tip: 'Revisa tu tarjeta "Próxima cita" en la parte superior del portal para confirmar fecha y hora al instante.',
    },
    chat: {
      key: 'chat',
      title: 'Chat con tu coach',
      quickLabel: 'Escribirle a mi coach',
      shortSummary: 'Canal directo para resolver dudas rápidas o pedir sustituciones.',
      description:
        'Espacio de mensajería directa con tu coach para dudas puntuales sobre tu dieta, ejercicios o citas sin salir del portal.',
      steps: [
        'Escribe tu duda o comentario de forma clara y específica.',
        'Envía el mensaje; quedará guardado en el historial para que tu coach te responda.',
      ],
      glossary: [
        {
          term: 'Mensajes directos',
          meaning: 'Comunicación privada entre tu cuenta del portal y tu coach asignado.',
        },
      ],
      tip: 'Para cambios grandes de plan o reportes completos de semana, usa primero el Check-in para que todo quede ordenado.',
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
