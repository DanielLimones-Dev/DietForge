"use client";

import { revealFocusedCascade } from "@/lib/page-cascade";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useParams, useRouter } from "next/navigation";
import { AlertTriangle, ArrowLeft, ArrowRight, BarChart3, CheckCircle2, ChevronDown, ChevronUp, Copy, Dumbbell, Plus, Printer, Save, Search, Trash2 } from "lucide-react";
import exerciseData from "@/data/training-exercises.json";
import { mergedExerciseLibrary } from "@/lib/exercise-library";
import { db } from "@/lib/db";
import { copyTrainingDay, copyTrainingWeek, copyTrainingWeekToTargets, createTrainingDraft, exerciseFromLibrary, independentTrainingProgram, replaceTrainingDays, resizeProgramWeeks, normalizeTrainingWeeks, trainingDays, trainingSaveErrors, trainingProgramIssues } from "@/lib/training";
import { printTrainingProgram } from "@/lib/training-pdf";
import type { ExerciseLibraryItem, TrainingExercise, TrainingGoal, TrainingProgram } from "@/types";
import { useToast } from "./Toast";
import { ConfirmDialog, Modal } from "./ui";
import { DeleteIconButton } from "./ui/delete-icon-button";
import {TrainingRepRange} from "./TrainingRepRange";
import {TrainingLiveFeedback} from "./TrainingLiveFeedback";
import {TrainingVideoEditor} from './TrainingMedia';
import {exerciseVideo} from '@/lib/training-media';
import {detailedVolume, duplicateTraining, type Activity} from '@/lib/training-tracking';
import {supabase} from '@/lib/supabase';
import {readPortal} from '@/lib/client-portal';
import {extractRoutineQuestionnaireState} from '@/lib/routine-questionnaire';
import {CoachRoutineQuestionnaireSummary} from './PortalRoutineQuestionnaire';

const baseLibrary = exerciseData as ExerciseLibraryItem[];
const goals: { value: TrainingGoal; label: string }[] = [
  { value: "hypertrophy", label: "Hipertrofia" }, { value: "strength", label: "Fuerza" },
  { value: "recomposition", label: "Recomposición" }, { value: "conditioning", label: "Acondicionamiento" },
  { value: "maintenance", label: "Mantenimiento" },
];
const daySplitPresets = ["Upper", "Lower", "Push", "Pull", "Legs", "Full Body", "Torso", "Pierna", "Descanso"] as const;
const syncSplitFromDays = (program: TrainingProgram, targetWeek: number) => {
  program.split = trainingDays(program, targetWeek).map(day => day.name.trim()).filter(Boolean).join(" · ");
};

function asProgram(clientId: number, clientName: string): TrainingProgram {
  const now = new Date().toISOString();
  return { ...createTrainingDraft(clientId, clientName), id: 0, created_at: now, updated_at: now };
}

export function TrainingPlanner() {
  const { id } = useParams<{ id?: string }>();
  const router = useRouter();
  const { toast } = useToast();
  const clientId = Number(id);
  const client = db.getClient(clientId);
  const [programs, setPrograms] = useState(() => db.getTrainingPrograms(clientId));
  const [draft, setDraft] = useState<TrainingProgram | null>(() => {const loaded=db.getTrainingPrograms(clientId)[0];return loaded?independentTrainingProgram(loaded):null;});
  const [dirty, setDirty] = useState(false);
  const [week, setWeek] = useState(1);
  const [dayId, setDayId] = useState(() => db.getTrainingPrograms(clientId)[0]?.days[0]?.id ?? "");
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [replacing,setReplacing]=useState<string|null>(null);
  const [search, setSearch] = useState("");
  const [muscle, setMuscle] = useState("Todos");
  const [addedExerciseCount, setAddedExerciseCount] = useState(0);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [volumeModalOpen, setVolumeModalOpen] = useState(false);
  const [copyDayModalOpen, setCopyDayModalOpen] = useState(false);
  const [copyDayTargetWeek, setCopyDayTargetWeek] = useState(1);
  const [copyDayTargetIds, setCopyDayTargetIds] = useState<string[]>([]);
  const [copyDayCreateNew, setCopyDayCreateNew] = useState(false);
  const [copyDayMode, setCopyDayMode] = useState<"replace" | "append">("replace");
  const [copyWeekModalOpen, setCopyWeekModalOpen] = useState(false);
  const [copyWeekTargets, setCopyWeekTargets] = useState<number[]>([]);
  const [copyBlockModalOpen, setCopyBlockModalOpen] = useState(false);
  const [copyBlockClientId, setCopyBlockClientId] = useState(clientId);
  const [copyBlockName, setCopyBlockName] = useState("");
  const [createExerciseOpen, setCreateExerciseOpen] = useState(false);
  const [customExerciseRevision, setCustomExerciseRevision] = useState(0);
  const [newExerciseName, setNewExerciseName] = useState("");
  const [newExerciseMuscle, setNewExerciseMuscle] = useState("Espalda");
  const [newExerciseVideo, setNewExerciseVideo] = useState("");
  const [newExerciseNotes, setNewExerciseNotes] = useState("");
  const [newExerciseError, setNewExerciseError] = useState("");
  const [routineQuestionnaire, setRoutineQuestionnaire] = useState<Activity | null>(null);

  useEffect(() => {
    let live = true;
    void (async () => {
      try {
        const { data } = await supabase.auth.getUser();
        const ownerId = data.user?.id;
        if (!ownerId || !live) return;
        const portal = await readPortal(ownerId, clientId);
        if (!live) return;
        setRoutineQuestionnaire(extractRoutineQuestionnaireState(portal.activity).response);
      } catch {
        // Offline or unconfigured portal should not block routine editing.
      }
    })();
    return () => { live = false; };
  }, [clientId]);

  useEffect(() => {
    if (!libraryOpen) return;
    const root = document.documentElement;
    const previousRootOverflow = root.style.overflow;
    const previousBodyOverflow = document.body.style.overflow;
    const previousBodyPaddingRight = document.body.style.paddingRight;
    const scrollbarWidth = window.innerWidth - root.clientWidth;
    root.style.overflow = "hidden";
    document.body.style.overflow = "hidden";
    if (scrollbarWidth > 0) document.body.style.paddingRight = `${scrollbarWidth}px`;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") { setLibraryOpen(false); setReplacing(null); }
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => {
      root.style.overflow = previousRootOverflow;
      document.body.style.overflow = previousBodyOverflow;
      document.body.style.paddingRight = previousBodyPaddingRight;
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [libraryOpen]);

  const mutate = (change: (program: TrainingProgram) => void) => {
    setDraft(current => {
      if (!current) return current;
      const next = structuredClone(current); change(next); replaceTrainingDays(next,week,trainingDays(next,week)); return next;
    });
    setDirty(true);
  };

  const currentDays = draft ? trainingDays(draft,week) : [];
  const library = useMemo<ExerciseLibraryItem[]>(() => {
    void customExerciseRevision;
    return mergedExerciseLibrary(db.getExercises(), baseLibrary);
  }, [customExerciseRevision]);
  const selectedDay = currentDays.find(day => day.id === dayId) ?? currentDays[0];
  const weeklySeries = useMemo(() => draft ? detailedVolume(draft, week) : [], [draft, week]);
  const issues = useMemo(() => draft ? trainingProgramIssues(draft, week) : [], [draft, week]);
  const muscleGroups = useMemo(() => ["Todos", ...Array.from(new Set(library.map(item => item.muscle_group))).sort()], [library]);
  const allWeeklySeries = useMemo(() => Array.from(new Set([...muscleGroups.filter(group=>group!=="Todos"),...weeklySeries.map(item=>item.muscle),...Object.keys(draft?.weekly_volume_targets?.[String(week)]??{})])).sort().map(muscle=>weeklySeries.find(item=>item.muscle===muscle)??{muscle,direct:0,indirect:0,total:0,frequency:0}),[muscleGroups,weeklySeries,draft,week]);
  const weeklyTargetTotal=allWeeklySeries.reduce((sum,item)=>sum+(draft?.weekly_volume_targets?.[String(week)]?.[item.muscle]??item.direct),0);
  const weeklyDirectTotal=allWeeklySeries.reduce((sum,item)=>sum+item.direct,0);
  const weeklyProgress=weeklyTargetTotal>0?Math.min(100,Math.round(weeklyDirectTotal/weeklyTargetTotal*100)):0;
  const filteredLibrary = useMemo(() => {
    const query = search.trim().toLocaleLowerCase("es");
    return library.filter(item => (muscle === "Todos" || item.muscle_group === muscle) && (!query || `${item.name} ${item.muscle_group}`.toLocaleLowerCase("es").includes(query))).slice(0, 80);
  }, [search, muscle, library]);

  if (!client) return <div className="training-page" data-page-cascade onFocusCapture={revealFocusedCascade}><button className="training-back" onClick={() => router.push("/clients")}><ArrowLeft size={16}/>Volver a clientes</button><div className="training-empty" data-cascade="1"><h1>Cliente no encontrado</h1></div></div>;

  const startNew = () => {
    if(dirty&&!window.confirm("Hay cambios sin guardar. ¿Abrir una rutina nueva y descartarlos?"))return;
    const next = independentTrainingProgram(asProgram(clientId, client.name)); setDraft(next); setDayId(trainingDays(next,1)[0].id); setWeek(1); setDirty(true);
  };
  const chooseProgram = (program: TrainingProgram) => { if(dirty&&!window.confirm("¿Cambiar de rutina y descartar los cambios sin guardar?"))return; const next=independentTrainingProgram(program);setDraft(next); setDayId(trainingDays(next,1)[0]?.id ?? ""); setWeek(1); setDirty(false); };
  const save = () => {
    if (!draft || !draft.name.trim()) { toast("Escribe un nombre para la rutina.", "error"); return; }
    const errors = trainingSaveErrors(draft);
    if (errors.length) { toast(errors[0], "error"); return; }
    if (draft.id === 0) {
      const data = {
        client_id: draft.client_id, name: draft.name, objective: draft.objective, start_date: draft.start_date,
        duration_weeks: draft.duration_weeks, mesocycle_number: draft.mesocycle_number, rotation_number: draft.rotation_number,
        priorities: draft.priorities, split: draft.split, notes: draft.notes, status: draft.status, days: draft.days, week_days:draft.week_days, weekly_volume_targets:draft.weekly_volume_targets, review: draft.review, volume_ranges:draft.volume_ranges, approval_history:draft.approval_history, resources:draft.resources,
      };
      const saved = db.saveTrainingProgram(data); setDraft(saved); setPrograms(db.getTrainingPrograms(clientId)); setDirty(false); toast("Rutina creada. Sincronizando cambios…");
    } else {
      const saved = db.updateTrainingProgram(draft.id, draft);
      if (saved) { setDraft(saved); setPrograms(db.getTrainingPrograms(clientId)); setDirty(false); toast("Rutina actualizada."); }
    }
  };
  const removeProgram = () => {
    if (!draft || draft.id === 0) { setDraft(programs[0] ?? null); setDeleteOpen(false); return; }
    db.deleteTrainingProgram(draft.id); const remaining = db.getTrainingPrograms(clientId); setPrograms(remaining); setDraft(remaining[0] ?? null); setDayId(remaining[0]?.days[0]?.id ?? ""); setDeleteOpen(false); toast("Rutina eliminada.");
  };
  const addExercise = (item: ExerciseLibraryItem) => {
    if (!selectedDay || !draft) return;
    const isReplacement = Boolean(replacing);
    mutate(program => {const day=trainingDays(program,week).find(day=>day.id===selectedDay.id);if(!day)return;const trustedVideo=item.id.startsWith("coach-")?(item.video_url??undefined):undefined;if(replacing){const ex=day.exercises.find(e=>e.id===replacing);if(ex){ex.name=item.name;ex.library_id=item.id;ex.muscle_group=item.muscle_group;ex.video_url=trustedVideo;ex.video_custom=true;ex.notes=item.notes??"";ex.secondary_muscles=[];}}else{const exercise=exerciseFromLibrary(item,program.duration_weeks);exercise.video_url=trustedVideo;exercise.notes=item.notes??"";day.exercises.push(exercise);}});
    setReplacing(null);
    if (isReplacement) { setLibraryOpen(false); toast(`${item.name} sustituyó al ejercicio anterior.`); }
    else { setAddedExerciseCount(value => value + 1); toast(`${item.name} agregado. Puedes elegir otro.`); }
  };
  const openExerciseDatabase = () => {
    setNewExerciseName(search.trim());
    setNewExerciseMuscle(muscle !== "Todos" ? muscle : (muscleGroups.find(g => g !== "Todos") ?? "Espalda"));
    setNewExerciseVideo("");
    setNewExerciseNotes("");
    setNewExerciseError("");
    setCreateExerciseOpen(true);
  };
  const createCustomExercise = (event: FormEvent) => {
    event.preventDefault();
    const cleanName = newExerciseName.trim();
    const cleanMuscle = newExerciseMuscle.trim();
    const cleanVideo = newExerciseVideo.trim();
    const cleanNotes = newExerciseNotes.trim();
    if (!cleanName) {
      setNewExerciseError("Escribe el nombre del ejercicio.");
      return;
    }
    if (!cleanMuscle) {
      setNewExerciseError("Selecciona o escribe el músculo principal.");
      return;
    }
    const saved = db.saveExercise({
      name: cleanName,
      muscle_group: cleanMuscle,
      ...(cleanVideo ? { video_url: cleanVideo } : {}),
      ...(cleanNotes ? { notes: cleanNotes } : {}),
    });
    setCustomExerciseRevision(value => value + 1);
    addExercise({
      id: `coach-${saved.id}`,
      name: saved.name,
      muscle_group: saved.muscle_group,
      video_url: saved.video_url,
      notes: saved.notes,
    });
    setCreateExerciseOpen(false);
  };
  const updateExercise = (exerciseId: string, change: (exercise: TrainingExercise) => void) => mutate(program => {
    const exercise = trainingDays(program,week).find(day => day.id === selectedDay?.id)?.exercises.find(item => item.id === exerciseId); if (exercise) change(exercise);
  });
  const applyPrescriptionToAllWeeks = (exerciseId: string, source: TrainingExercise["prescriptions"][number]) => mutate(program => {
    for (let targetWeek = 1; targetWeek <= program.duration_weeks; targetWeek += 1) {
      for (const day of trainingDays(program, targetWeek)) {
        const exercise = day.exercises.find(item => item.id === exerciseId);
        if (!exercise) continue;
        exercise.prescriptions = exercise.prescriptions.map(value => value.week === targetWeek ? { ...source, week: targetWeek } : value);
      }
    }
  });
  const moveExercise = (exerciseId: string, direction: -1 | 1) => mutate(program => {
    const exercises = trainingDays(program,week).find(day => day.id === selectedDay?.id)?.exercises; if (!exercises) return;
    const index = exercises.findIndex(item => item.id === exerciseId); const target = index + direction;
    if (index >= 0 && target >= 0 && target < exercises.length) [exercises[index], exercises[target]] = [exercises[target], exercises[index]];
  });
  const removeExercise = (exerciseId: string) => mutate(program => {
    const day = trainingDays(program,week).find(item => item.id === selectedDay?.id); if (day) day.exercises = day.exercises.filter(item => item.id !== exerciseId);
  });
  const addDay = () => mutate(program => {
    const days=trainingDays(program,week);if (days.length >= 7) return;
    const next = days.length + 1; const newDay = { id: `day-${crypto.randomUUID()}`, day_number: next, name: `Día ${next}`, notes: "", exercises: [] };
    days.push(newDay); syncSplitFromDays(program, week); setDayId(newDay.id);
  });
  const removeDay = () => {
    if (!draft || currentDays.length <= 1 || !selectedDay) return;
    const fallback = currentDays.find(day => day.id !== selectedDay.id)?.id ?? "";
    mutate(program => { replaceTrainingDays(program,week,trainingDays(program,week).filter(day => day.id !== selectedDay.id).map((day, index) => ({ ...day, day_number: index + 1 }))); syncSplitFromDays(program, week); }); setDayId(fallback);
  };

  return <div className="training-page pb-24" data-page-cascade onFocusCapture={revealFocusedCascade}>
    <header className="training-hero training-hero-compact" data-cascade="0">
      <div>
        <div className="training-hero-top">
          <button type="button" className="training-back" onClick={() => router.push(`/clients/${clientId}`)}><ArrowLeft size={15}/>Expediente</button>
          <span className="training-kicker"><Dumbbell size={13}/> PROGRAMACIÓN DE ENTRENAMIENTO</span>
          {draft && <span className={`training-status-pill is-${draft.status}`}>{draft.status === "active" ? "Activa" : draft.status === "draft" ? "Borrador" : "Archivada"}</span>}
        </div>
        <h1>{client.name}</h1>
        <p>Bloques semanales, prescripción de series/RIR y control de volumen por músculo.</p>
      </div>
      <div className="training-hero-actions">
        <button type="button" onClick={startNew}><Plus size={15}/>Nueva rutina</button>
        {draft && <>
          <button
            type="button"
            onClick={() => {
              setCopyBlockClientId(clientId);
              setCopyBlockName(`${draft.name} (copia)`);
              setCopyBlockModalOpen(true);
            }}
          >
            <Copy size={15}/>Copiar bloque
          </button>
          <button type="button" onClick={() => { try { printTrainingProgram(draft, client); } catch (error) { toast(error instanceof Error ? error.message : "No se pudo imprimir.", "error"); } }}><Printer size={15}/>PDF</button>
          <button type="button" className="primary" onClick={save}><Save size={15}/>{dirty ? "Guardar cambios" : "Guardado"}</button>
        </>}
      </div>
    </header>

    {programs.length > 0 && <nav className="training-program-tabs" data-cascade="1" aria-label="Rutinas del cliente">{programs.map(program => <button type="button" key={program.id} className={draft?.id === program.id ? "active" : ""} onClick={() => chooseProgram(program)}><span>{program.name}</span><small>{program.duration_weeks} sem · {program.status === "active" ? "Activa" : program.status === "draft" ? "Borrador" : "Archivada"}</small></button>)}</nav>}

    {routineQuestionnaire && <div className="mb-4"><CoachRoutineQuestionnaireSummary response={routineQuestionnaire}/></div>}

    {!draft ? <section className="training-empty" data-cascade="1"><span><Dumbbell size={28}/></span><h2>Crea la primera rutina personalizada</h2><p>Empieza con cinco días y cinco semanas. Puedes adaptar cada ejercicio, serie, rango de repeticiones y RIR.</p><button type="button" onClick={startNew}><Plus size={16}/>Crear rutina</button></section> : <>
      <details className="training-collapsible" data-cascade="2" open={draft.id === 0}>
        <summary>
          <div>
            <span className="df-eyebrow">CONFIGURACIÓN DEL BLOQUE</span>
            <strong>{draft.name || "Bloque sin nombre"}</strong>
          </div>
          <div className="training-summary-chips">
            <span>{goals.find(g => g.value === draft.objective)?.label ?? draft.objective}</span>
            <span>{draft.duration_weeks} sem</span>
            <span>M{draft.mesocycle_number} · R{draft.rotation_number}</span>
            <ChevronDown size={16} className="training-collapsible-chevron" aria-hidden="true"/>
          </div>
        </summary>
        <section className="training-setup training-setup-compact">
          <label className="wide">Nombre del bloque<input value={draft.name} onChange={event => mutate(program => { program.name = event.target.value; })}/></label>
          <label>Objetivo<select value={draft.objective} onChange={event => mutate(program => { program.objective = event.target.value as TrainingGoal; })}>{goals.map(goal => <option key={goal.value} value={goal.value}>{goal.label}</option>)}</select></label>
          <label>Inicio<input type="date" value={draft.start_date} onChange={event => mutate(program => { program.start_date = event.target.value; })}/></label>
          <label>Semanas<input type="number" min="1" max="12" value={draft.duration_weeks} onChange={event => { const value = normalizeTrainingWeeks(Number(event.target.value)); setDraft(current => current ? resizeProgramWeeks(current, value) : current); setDirty(true); setWeek(current => Math.min(current, value)); }}/></label>
          <label>Mesociclo<input type="number" min="1" value={draft.mesocycle_number} onChange={event => mutate(program => { program.mesocycle_number = Number(event.target.value) || 1; })}/></label>
          <label>Rotación<input type="number" min="1" value={draft.rotation_number} onChange={event => mutate(program => { program.rotation_number = Number(event.target.value) || 1; })}/></label>
          <label className="wide">Prioridades<input value={draft.priorities.join(", ")} placeholder="Ej. Brazos, espalda, cuádriceps" onChange={event => mutate(program => { program.priorities = event.target.value.split(",").map(value => value.trim()).filter(Boolean).slice(0, 5); })}/></label>
          <label>Estado<select value={draft.status} onChange={event => mutate(program => { program.status = event.target.value as TrainingProgram["status"]; })}><option value="draft">Borrador</option><option value="active">Activa</option><option value="archived">Archivada</option></select></label>
          <label className="full">Indicaciones generales<textarea rows={2} value={draft.notes ?? ""} onChange={event => mutate(program => { program.notes = event.target.value; })}/></label>
        </section>
      </details>

      <div className="training-workspace" data-cascade="3">
        <main className="training-builder">
          <div className="training-switcher"><div className="training-week-tabs" aria-label="Semana">{Array.from({ length: draft.duration_weeks }, (_, index) => index + 1).map(value => <button type="button" key={value} className={week === value ? "active" : ""} onClick={() => {setWeek(value);setDayId(trainingDays(draft,value)[0]?.id??"");}}>Semana {value}<small>{trainingDays(draft,value).length} días</small></button>)}</div><div className="flex items-center gap-2 flex-wrap">{draft.duration_weeks > 1 && <button type="button" className="copy-week" onClick={() => { setCopyWeekTargets(Array.from({ length: draft.duration_weeks }, (_, i) => i + 1).filter(w => w > week)); setCopyWeekModalOpen(true); }}><Copy size={14}/>Copiar semana</button>}{week > 1 && <button type="button" className="copy-week" onClick={() => { const next=copyTrainingWeek(draft, week - 1, week);setDraft(next);setDayId(trainingDays(next,week)[0]?.id??"");setDirty(true);toast(`Semana ${week - 1} copiada completa a semana ${week}.`); }}><Copy size={14}/>Copiar anterior</button>}</div></div>
          <div className="training-day-tabs" aria-label={`Días de entrenamiento de semana ${week}`}>{currentDays.map(day => <button type="button" key={day.id} className={selectedDay?.id === day.id ? "active" : ""} onClick={() => setDayId(day.id)}><span>{String(day.day_number).padStart(2, "0")}</span>{day.name}<small>{day.exercises.length} ejercicios</small></button>)}<button type="button" className="add-day" onClick={addDay} disabled={currentDays.length >= 7}><Plus size={16}/>Día</button></div>

          {selectedDay && <section className="training-day-editor">
            <div className="training-day-head">
              <div className="grid gap-2 min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <label className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--clinical-line)] bg-[var(--clinical-surface)] px-2.5 py-1 text-xs font-semibold text-[var(--clinical-muted)]">
                    <span>Semana {week} ·</span>
                    <select className="bg-transparent font-bold text-[var(--clinical-text)] outline-none cursor-pointer" aria-label={`Día dentro de la semana ${week}`} value={selectedDay.weekday_offset??selectedDay.day_number-1} onChange={event=>mutate(program=>{const day=trainingDays(program,week).find(d=>d.id===selectedDay.id);if(day)day.weekday_offset=Number(event.target.value);})}>{Array.from({length:7},(_,i)=><option key={i} value={i}>Día {i+1}</option>)}</select>
                  </label>
                  <label className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--clinical-line)] bg-[var(--clinical-surface)] px-2.5 py-1 text-xs font-semibold text-[var(--clinical-muted)]">
                    <span>Distribución:</span>
                    <select className="bg-transparent font-bold text-[var(--clinical-text)] outline-none cursor-pointer" aria-label="Distribución del día" value={daySplitPresets.includes(selectedDay.name as (typeof daySplitPresets)[number])?selectedDay.name:""} onChange={event=>{const value=event.target.value;if(!value)return;mutate(program=>{const day=trainingDays(program,week).find(item=>item.id===selectedDay.id);if(day){day.name=value;syncSplitFromDays(program,week);}});}}><option value="">Personalizado</option>{daySplitPresets.map(preset=><option key={preset} value={preset}>{preset}</option>)}</select>
                  </label>
                </div>
                <input aria-label="Nombre del día" className="!text-lg !font-extrabold tracking-tight text-[var(--clinical-text)]" placeholder="Ej. Upper, Lower, Push, Pull, Descanso" value={selectedDay.name} onChange={event => mutate(program => { const day = trainingDays(program,week).find(item => item.id === selectedDay.id); if (day) { day.name = event.target.value; syncSplitFromDays(program, week); } })}/>
                <input aria-label="Notas del día" className="!text-xs text-[var(--clinical-muted)]" value={selectedDay.notes ?? ""} placeholder="Enfoque, calentamiento o indicaciones del día" onChange={event => mutate(program => { const day = trainingDays(program,week).find(item => item.id === selectedDay.id); if (day) day.notes = event.target.value; })}/>
              </div>
              <div className="flex items-center gap-2 flex-wrap"><button type="button" onClick={() => { setReplacing(null); setAddedExerciseCount(0); setLibraryOpen(true); }}><Plus size={15}/>Agregar ejercicio</button><button type="button" onClick={() => { setCopyDayTargetWeek(week); setCopyDayTargetIds([]); setCopyDayCreateNew(false); setCopyDayMode("replace"); setCopyDayModalOpen(true); }}><Copy size={15}/>Copiar día</button><button type="button" className="danger" onClick={removeDay} disabled={currentDays.length <= 1}><Trash2 size={15}/>Eliminar día</button></div>
            </div>
            {selectedDay.exercises.length === 0 ? <div className="training-day-empty"><Dumbbell size={25}/><p>Agrega ejercicios desde tu biblioteca.</p><button type="button" onClick={() => { setReplacing(null); setAddedExerciseCount(0); setLibraryOpen(true); }}><Plus size={15}/>Elegir ejercicio</button></div> : <><div className="training-exercise-columns" aria-hidden="true"><span>#</span><span>Ejercicio</span><span>Carga · Series · Reps · Intensidad</span><span/></div><div className="training-exercises">{selectedDay.exercises.map((exercise, index) => {
              const prescription = exercise.prescriptions.find(item => item.week === week)!;
              const intensityType = prescription.intensity_type ?? "rir";
              const intensityVal = intensityType === "rir" ? prescription.rir_end : (prescription.intensity_value ?? (intensityType === "rpe" ? 8 : 75));
              return <article className="training-exercise" key={exercise.id}>
                <div className="training-order"><strong>{String(index + 1).padStart(2, "0")}</strong><button type="button" aria-label={`Subir ${exercise.name}`} disabled={index === 0} onClick={() => moveExercise(exercise.id, -1)}><ChevronUp size={14}/></button><button type="button" aria-label={`Bajar ${exercise.name}`} disabled={index === selectedDay.exercises.length - 1} onClick={() => moveExercise(exercise.id, 1)}><ChevronDown size={14}/></button></div>
                <div className="training-exercise-main"><button type="button" onClick={()=>{setAddedExerciseCount(0);setReplacing(exercise.id);setLibraryOpen(true);}}>Sustituir ejercicio</button><span>{exercise.muscle_group}</span><input aria-label="Nombre del ejercicio" value={exercise.name} onChange={event => updateExercise(exercise.id, item => { item.name = event.target.value; })}/><TrainingVideoEditor iconOnly key={`${draft.id}-${exercise.id}`} label={`Agregar mi video · ${exercise.name}`} value={exerciseVideo(exercise)} onChange={url=>updateExercise(exercise.id,item=>{item.video_url=url;item.video_custom=true;})}/></div>
                <div className="training-prescription training-prescription-compact"><label>Carga (kg)<input type="number" min="0" step="0.5" value={prescription.load_kg??""} onChange={event=>updateExercise(exercise.id,item=>{item.prescriptions[week-1].load_kg=event.target.value===""?undefined:Number(event.target.value);})}/></label><label>Series<input aria-label={`Series de ${exercise.name}`} type="number" min="0" max="20" value={prescription.sets} onChange={event => updateExercise(exercise.id, item => { item.prescriptions[week - 1].sets = Number(event.target.value) || 0; })}/></label><TrainingRepRange key={`${exercise.id}-${week}`} label={`Repeticiones de ${exercise.name}`} min={prescription.reps_min} max={prescription.reps_max} onCommit={(min,max)=>updateExercise(exercise.id,item=>{item.prescriptions[week-1].reps_min=min;item.prescriptions[week-1].reps_max=max;})}/><div className="training-intensity-field"><label htmlFor={`int-type-${exercise.id}`}>Intensidad</label><div className="training-intensity-inputs"><select id={`int-type-${exercise.id}`} aria-label={`Tipo de intensidad de ${exercise.name}`} value={intensityType} onChange={event => { const nextType = event.target.value as "rir" | "rpe" | "percent_1rm"; updateExercise(exercise.id, item => { const p = item.prescriptions[week - 1]; p.intensity_type = nextType; if (nextType === "rir") { const v = p.rir_end ?? 2; p.intensity_value = v; } else if (nextType === "rpe") { p.intensity_value = Math.min(10, Math.max(1, 10 - (p.rir_end ?? 2))); } else { p.intensity_value = 75; } }); }}><option value="rir">RIR</option><option value="rpe">RPE</option><option value="percent_1rm">% 1RM</option></select><input aria-label={`Valor de intensidad de ${exercise.name}`} title={intensityType === "rir" ? (prescription.rir_start !== prescription.rir_end ? `Este ejercicio conservaba RIR inicial ${prescription.rir_start} y final ${prescription.rir_end}. Se muestra el final.` : "Repeticiones en reserva (0–10)") : intensityType === "rpe" ? "Esfuerzo percibido (1–10)" : "Porcentaje de 1RM (%)"} type="number" min={intensityType === "rir" ? 0 : intensityType === "rpe" ? 1 : 30} max={intensityType === "percent_1rm" ? 105 : 10} step={intensityType === "rir" ? 1 : intensityType === "rpe" ? 0.5 : 2.5} value={intensityVal} onChange={event => updateExercise(exercise.id, item => { const p = item.prescriptions[week - 1]; const raw = Number(event.target.value) || 0; if (intensityType === "rir") { const v = Math.min(10, Math.max(0, Math.round(raw))); p.rir_start = v; p.rir_end = v; p.intensity_value = v; } else if (intensityType === "rpe") { const v = Math.min(10, Math.max(1, raw)); p.intensity_value = v; } else { const v = Math.min(120, Math.max(1, raw)); p.intensity_value = v; } })}/></div></div><button type="button" title="Aplicar esta prescripción a las apariciones del ejercicio en todas las semanas" onClick={() => applyPrescriptionToAllWeeks(exercise.id, prescription)}><Copy size={14}/><span>Aplicar a todas</span></button></div>
                <DeleteIconButton className="training-remove-exercise" label={`Eliminar ${exercise.name}`} onClick={() => removeExercise(exercise.id)}/>
              </article>;
            })}</div></>}
          </section>}


          <details className="training-collapsible">
            <summary>
              <div>
                <span className="df-eyebrow">MATERIAL DE APOYO</span>
                <strong>Videos y explicaciones del bloque</strong>
              </div>
              <div className="training-summary-chips">
                <span>{(draft.resources ?? []).length} {(draft.resources ?? []).length === 1 ? "video" : "videos"}</span>
                <ChevronDown size={16} className="training-collapsible-chevron" aria-hidden="true"/>
              </div>
            </summary>
            <section className="training-media-section training-media-embedded" aria-label="Material de apoyo">
              <p>Agrega tus propias explicaciones de RIR, calentamiento o uso del programa para mostrarlas en el portal.</p>
              {(draft.resources??[]).map(resource=><div className="training-media-resource" key={resource.id}><input aria-label="Título del material" value={resource.title} onChange={e=>mutate(p=>{const r=p.resources?.find(r=>r.id===resource.id);if(r)r.title=e.target.value;})}/><TrainingVideoEditor value={resource.url} label={`Video de ${resource.title||'apoyo'}`} onChange={url=>mutate(p=>{const r=p.resources?.find(r=>r.id===resource.id);if(r)r.url=url;})}/><button type="button" onClick={()=>mutate(p=>{p.resources=p.resources?.filter(r=>r.id!==resource.id);})}>Eliminar material</button></div>)}
              <button type="button" onClick={()=>mutate(p=>{p.resources=[...(p.resources??[]),{id:crypto.randomUUID(),title:'Mi explicación',url:''}];})}>+ Agregar mi explicación</button>
            </section>
          </details>
        </main>

        <aside className="training-analysis">
          <div className="rounded-xl border border-[var(--clinical-line)] bg-[var(--clinical-soft)] p-3.5 grid gap-2.5" aria-label={`Series de la semana ${week}`}>
            <div className="flex items-center justify-between gap-2">
              <div>
                <span className="block text-[10px] font-extrabold uppercase tracking-wider text-[var(--clinical-primary)]">
                  SEMANA {week} · SERIES
                </span>
                <strong className="text-sm font-bold text-[var(--clinical-text)]">
                  {weeklyDirectTotal} / {weeklyTargetTotal} directas
                </strong>
              </div>
              <button
                type="button"
                onClick={() => setVolumeModalOpen(true)}
                className="admin-manage-btn"
              >
                <BarChart3 size={13} />
                Metas
              </button>
            </div>
            <div className="grid gap-2 max-h-72 overflow-y-auto pr-1">
              {allWeeklySeries.map((item) => {
                const target = draft.weekly_volume_targets?.[String(week)]?.[item.muscle] ?? item.direct;
                const pct = target > 0 ? Math.min(100, Math.round((item.direct / target) * 100)) : 0;
                const muscleName = item.muscle.toLocaleLowerCase("es");
                const isPriority = draft.priorities.some(
                  (value) =>
                    muscleName.includes(value.toLocaleLowerCase("es")) ||
                    value.toLocaleLowerCase("es").includes(muscleName)
                );
                return (
                  <div key={item.muscle} className="grid gap-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-[var(--clinical-text)] truncate">
                        {item.muscle}
                        {isPriority && (
                          <small className="ml-1 text-[10px] font-bold text-[var(--clinical-primary)]">· Prioridad</small>
                        )}
                      </span>
                      <strong className="text-[11px] tabular-nums text-[var(--clinical-muted)] shrink-0">
                        {item.direct} / {target}
                      </strong>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/25">
                      <div
                        className="h-full rounded-full bg-[#07845c] transition-all duration-200"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
          <TrainingLiveFeedback key={`${clientId}-${draft.id}`} clientId={clientId} programId={draft.id} week={week}/>
          <div className="training-analysis-head"><span>SEMANA {week}</span><h2>Feedback y revisión</h2><p>Control del bloque junto a los ejercicios de la semana.</p></div>
          <div className={`training-quality ${issues.length ? "warning" : "ok"}`}>{issues.length ? <AlertTriangle size={17}/> : <CheckCircle2 size={17}/>}<div><strong>{issues.length ? `${issues.length} puntos por revisar` : "Semana consistente"}</strong>{issues.map(issue => <p key={issue}>{issue}</p>)}{!issues.length && <p>Rangos y estructura listos para revisión del coach.</p>}</div></div>
          <details className="training-collapsible training-collapsible-side">
            <summary>
              <div>
                <span className="df-eyebrow">CIERRE DEL BLOQUE</span>
                <strong>Notas para la siguiente rotación</strong>
              </div>
              <ChevronDown size={15} className="training-collapsible-chevron" aria-hidden="true"/>
            </summary>
            <section className="training-review training-review-side">
              <div className="training-review-grid">
                <label>Fatiga general (1–10)<input type="number" min="1" max="10" value={draft.review?.general_fatigue || ""} onChange={event => mutate(program => { program.review ??= { session_fatigue: [] }; program.review.general_fatigue = Number(event.target.value) || undefined; })}/></label>
                <label>Tolerancia al volumen (1–10)<input type="number" min="1" max="10" value={draft.review?.volume_tolerance || ""} onChange={event => mutate(program => { program.review ??= { session_fatigue: [] }; program.review.volume_tolerance = Number(event.target.value) || undefined; })}/></label>
                <label>Dolor muscular o molestias<textarea rows={2} value={draft.review?.soreness ?? ""} onChange={event => mutate(program => { program.review ??= { session_fatigue: [] }; program.review.soreness = event.target.value; })}/></label>
                <label>Sesión más demandante<textarea rows={2} value={draft.review?.hardest_session ?? ""} onChange={event => mutate(program => { program.review ??= { session_fatigue: [] }; program.review.hardest_session = event.target.value; })}/></label>
                <label>Ejercicios incómodos o con mala técnica<textarea rows={2} value={draft.review?.uncomfortable_exercises ?? ""} onChange={event => mutate(program => { program.review ??= { session_fatigue: [] }; program.review.uncomfortable_exercises = event.target.value; })}/></label>
                <label>Ejercicios que conviene mantener<textarea rows={2} value={draft.review?.keep_exercises ?? ""} onChange={event => mutate(program => { program.review ??= { session_fatigue: [] }; program.review.keep_exercises = event.target.value; })}/></label>
              </div>
            </section>
          </details>
          <div className="training-rir-note"><strong>CRITERIO DE INTENSIDAD</strong><p>Puedes prescribir cada ejercicio por <strong>RIR</strong> (repeticiones en reserva, 0–10), <strong>RPE</strong> (esfuerzo percibido, 1–10) o <strong>% 1RM</strong> (carga relativa).</p></div>
          <p className="training-evidence">La evidencia favorece volumen suficiente y progresión gradual. DietForge ordena los datos; el coach toma la decisión final.</p>
        </aside>
      </div>

      <div className="training-footer-actions"><button type="button" className="danger" onClick={() => setDeleteOpen(true)}><Trash2 size={15}/>Eliminar rutina</button><button type="button" className="primary" onClick={save}><Save size={16}/>Guardar rutina</button></div>
    </>}

    {libraryOpen && <div className="training-library-layer">
      <button className="training-library-backdrop" aria-label="Cerrar biblioteca" onClick={() => { setLibraryOpen(false); setReplacing(null); }}/>
      <aside className="training-library" role="dialog" aria-modal="true" aria-labelledby="training-library-title">
        <header><div><span>MI BIBLIOTECA DE EJERCICIOS</span><h2 id="training-library-title">{replacing ? "Sustituir ejercicio" : "Agregar ejercicios"}</h2><p>{db.getExercises().length + baseLibrary.length} ejercicios disponibles</p></div><button aria-label="Cerrar biblioteca" onClick={() => { setLibraryOpen(false); setReplacing(null); }}>×</button></header>
        <div className="training-library-search"><Search size={16}/><input autoFocus value={search} onChange={event => setSearch(event.target.value)} placeholder="Buscar ejercicio o músculo"/></div>
        <div className="training-library-filters">{muscleGroups.map(group => <button key={group} className={muscle === group ? "active" : ""} onClick={() => setMuscle(group)}>{group}</button>)}</div>
        {!replacing && <div className="training-library-manage"><div><strong>¿No aparece el ejercicio?</strong><span>Créalo una vez con músculo, indicaciones y video para reutilizarlo en todos tus clientes.</span></div><button type="button" onClick={openExerciseDatabase}><Plus size={14}/>Administrar base</button></div>}
        <div className="training-library-results">{filteredLibrary.map(item => <button key={item.id} onClick={() => addExercise(item)}><span><strong>{item.name}</strong><small>{item.muscle_group}</small></span><Plus size={16}/></button>)}</div>
        {!replacing && <footer><span>{addedExerciseCount ? `${addedExerciseCount} agregado${addedExerciseCount===1?"":"s"} al día` : "Puedes añadir varios sin cerrar la biblioteca"}</span><button type="button" onClick={() => setLibraryOpen(false)}>Listo</button></footer>}
      </aside>
    </div>}
    {draft && (
      <button
        type="button"
        onClick={() => setVolumeModalOpen(true)}
        className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2 rounded-full border border-emerald-500/35 bg-[#0e1513]/95 px-4 py-2.5 text-xs font-bold text-white shadow-2xl backdrop-blur-sm hover:border-emerald-400/60"
        aria-haspopup="dialog"
        aria-expanded={volumeModalOpen}
      >
        <BarChart3 size={15} className="text-emerald-400" aria-hidden="true" />
        <span>Series S{week}: {weeklyDirectTotal} / {weeklyTargetTotal}</span>
        <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] text-emerald-300">
          {weeklyTargetTotal > 0 ? `${weeklyProgress}%` : "Sin meta"}
        </span>
      </button>
    )}

    {draft && (
      <Modal
        open={volumeModalOpen}
        onClose={() => setVolumeModalOpen(false)}
        eyebrow={`SEMANA ${week} · VOLUMEN PROGRAMADO`}
        title="Distribución de series"
        maxWidthClass="max-w-4xl"
        titleId="weekly-series-title"
      >
        <section className="training-volume-overview training-volume-minimal" aria-labelledby="weekly-series-title">
          <header>
            <div className="series-week-nav">
              <button type="button" aria-label="Semana anterior de volumen" disabled={week<=1} onClick={()=>{setWeek(week-1);setDayId(trainingDays(draft,week-1)[0]?.id??"");}}><ArrowLeft size={16}/></button>
              <span>Semana {week} / {draft.duration_weeks}</span>
              <button type="button" aria-label="Semana siguiente de volumen" disabled={week>=draft.duration_weeks} onClick={()=>{setWeek(week+1);setDayId(trainingDays(draft,week+1)[0]?.id??"");}}><ArrowRight size={16}/></button>
            </div>
          </header>
          <div className="series-summary"><div><span>Series directas / meta</span><strong>{weeklyDirectTotal} <small>/ {weeklyTargetTotal}</small></strong><span>{weeklyTargetTotal>0?`${weeklyProgress}%`:"Sin meta activa"}</span></div><div className="series-summary-meta"><span>{allWeeklySeries.reduce((sum,item)=>sum+item.indirect,0).toFixed(1)} indirectas</span><span>{allWeeklySeries.reduce((sum,item)=>sum+item.total,0).toFixed(1)} efectivas</span><span>{currentDays.length} días</span></div><progress aria-label={`Cumplimiento general semana ${week}`} max="100" value={weeklyProgress}/><p>Suma todos los días de esta semana. Cada semana conserva sus propias metas.</p></div>
          <div className="series-groups">
            {[
              {name:"Torso",match:/(pectoral|pecho|espalda|dorsal|trapecio|hombro|deltoide)/},
              {name:"Brazos y core",match:/(biceps|triceps|antebrazo|abdomen|abdominal|core|oblicuo)/},
              {name:"Pierna",match:/(cuadriceps|isquio|femoral|gluteo|aductor|abductor|pantorrilla|gemelo|soleo|tibial|pierna)/},
            ].map((group,index,groups)=>{
              const items=allWeeklySeries.filter(item=>{const name=item.muscle.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();const matched=groups.findIndex(candidate=>candidate.match?.test(name));return matched===index;});
              if(!items.length)return null;
              return <section className="series-group" key={group.name}><header><h3>{group.name}</h3><span>{items.length} grupos</span></header>{items.map(item=>{
                const target=draft.weekly_volume_targets?.[String(week)]?.[item.muscle]??item.direct;
                const progress=target>0?Math.min(100,Math.round(item.direct/target*100)):0;
                const difference=item.direct-target;
                const muscleName=item.muscle.toLocaleLowerCase("es");
                const priority=draft.priorities.some(value=>muscleName.includes(value.toLocaleLowerCase("es"))||value.toLocaleLowerCase("es").includes(muscleName));
                const setTarget=(value:number)=>mutate(program=>{program.weekly_volume_targets??={};program.weekly_volume_targets[String(week)]??={};program.weekly_volume_targets[String(week)][item.muscle]=Math.min(100,Math.max(0,Number.isFinite(value)?value:0));});
                return <article className="series-row" key={item.muscle}>
                  <div className="series-row-main"><strong>{item.muscle}{priority&&<small className="series-priority" title="Grupo prioritario"> · Prioridad</small>}</strong><div className="series-target"><span title="Series directas">{item.direct}</span><span aria-hidden="true">/</span><button type="button" aria-label={`Reducir meta de ${item.muscle}`} disabled={target<=0} onClick={()=>setTarget(target-1)}>−</button><input data-plain-number aria-label={`Meta de ${item.muscle} semana ${week}`} type="number" min="0" max="100" step="1" value={target} onChange={event=>setTarget(Number(event.target.value))}/><button type="button" aria-label={`Aumentar meta de ${item.muscle}`} disabled={target>=100} onClick={()=>setTarget(target+1)}>+</button><small>{target>0?`${progress}%`:"—"}</small></div></div>
                  <progress className="series-progress" aria-label={`Progreso de ${item.muscle} semana ${week}`} max="100" value={progress}/>
                  <details className="series-detail"><summary>Detalle <span>{target===0?"Sin meta activa":difference===0?"En meta":`${difference>0?"+":""}${difference} series`}</span></summary><dl><div><dt>Directas</dt><dd>{item.direct}</dd></div><div><dt>Indirectas</dt><dd>{item.indirect.toFixed(1)}</dd></div><div><dt>Efectivas</dt><dd>{item.total.toFixed(1)}</dd></div><div><dt>Frecuencia</dt><dd>{item.frequency} días</dd></div></dl></details>
                </article>;
              })}</section>;
            })}
          </div>
          <p>Las indirectas se consultan en Detalle; la barra compara series directas con la meta semanal.</p>
        </section>
      </Modal>
    )}

    <Modal
      open={createExerciseOpen}
      onClose={() => setCreateExerciseOpen(false)}
      eyebrow="MI BIBLIOTECA DE EJERCICIOS"
      title="Crear y agregar ejercicio"
      subtitle="Se guarda en tu base de ejercicios y se agrega directo al día actual sin salir de la rutina."
      maxWidthClass="max-w-lg"
      titleId="create-exercise-modal-title"
    >
      <form onSubmit={createCustomExercise} className="grid gap-3">
        <label className="grid gap-1 text-xs font-semibold text-[var(--clinical-muted)]">
          Nombre del ejercicio *
          <input
            required
            autoFocus
            value={newExerciseName}
            onChange={(event) => setNewExerciseName(event.target.value)}
            placeholder="Ej. Remo en máquina unilateral"
            className="rounded-xl border border-[var(--clinical-line)] bg-[var(--clinical-soft)] px-3 py-2 text-sm text-[var(--clinical-text)] outline-none"
          />
        </label>
        <label className="grid gap-1 text-xs font-semibold text-[var(--clinical-muted)]">
          Músculo principal *
          <select
            value={newExerciseMuscle}
            onChange={(event) => setNewExerciseMuscle(event.target.value)}
            className="rounded-xl border border-[var(--clinical-line)] bg-[var(--clinical-soft)] px-3 py-2 text-sm text-[var(--clinical-text)] outline-none"
          >
            {muscleGroups.filter(group => group !== "Todos").map(group => (
              <option key={group} value={group}>{group}</option>
            ))}
          </select>
        </label>
        <label className="grid gap-1 text-xs font-semibold text-[var(--clinical-muted)]">
          Video de YouTube (opcional)
          <input
            type="url"
            value={newExerciseVideo}
            onChange={(event) => setNewExerciseVideo(event.target.value)}
            placeholder="https://youtube.com/watch?v=..."
            className="rounded-xl border border-[var(--clinical-line)] bg-[var(--clinical-soft)] px-3 py-2 text-sm text-[var(--clinical-text)] outline-none"
          />
        </label>
        <label className="grid gap-1 text-xs font-semibold text-[var(--clinical-muted)]">
          Indicaciones / técnica (opcional)
          <textarea
            rows={2}
            value={newExerciseNotes}
            onChange={(event) => setNewExerciseNotes(event.target.value)}
            placeholder="Ej. Pausa de 1 segundo en contracción máxima."
            className="rounded-xl border border-[var(--clinical-line)] bg-[var(--clinical-soft)] px-3 py-2 text-sm text-[var(--clinical-text)] outline-none"
          />
        </label>
        {newExerciseError && (
          <p role="alert" className="text-xs font-semibold text-red-400">
            {newExerciseError}
          </p>
        )}
        <div className="flex items-center justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={() => setCreateExerciseOpen(false)}
            className="admin-manage-btn"
          >
            Cancelar
          </button>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#07845c] px-4 py-2 text-xs font-bold text-white hover:bg-[#06714e]"
          >
            <Plus size={14} />
            Guardar y agregar al día
          </button>
        </div>
      </form>
    </Modal>

    {draft && selectedDay && (
      <Modal
        open={copyDayModalOpen}
        onClose={() => setCopyDayModalOpen(false)}
        eyebrow={`SEMANA ${week} · ${selectedDay.name}`}
        title="Copiar entrenamiento del día"
        subtitle="Elige a qué semana y días quieres copiar los ejercicios de este día."
        maxWidthClass="max-w-lg"
        titleId="copy-day-modal-title"
      >
        <div className="grid gap-3">
          <label className="grid gap-1 text-xs font-semibold text-[var(--clinical-muted)]">
            Semana destino
            <select
              value={copyDayTargetWeek}
              onChange={(event) => {
                setCopyDayTargetWeek(Number(event.target.value));
                setCopyDayTargetIds([]);
              }}
              className="rounded-xl border border-[var(--clinical-line)] bg-[var(--clinical-soft)] px-3 py-2 text-sm text-[var(--clinical-text)] outline-none"
            >
              {Array.from({ length: draft.duration_weeks }, (_, i) => i + 1).map((w) => (
                <option key={w} value={w}>Semana {w}{w === week ? " (actual)" : ""}</option>
              ))}
            </select>
          </label>

          <div className="grid gap-1.5">
            <span className="text-xs font-semibold text-[var(--clinical-muted)]">Días destino</span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {trainingDays(draft, copyDayTargetWeek).map((day) => {
                const isSame = copyDayTargetWeek === week && day.id === selectedDay.id;
                const checked = copyDayTargetIds.includes(day.id);
                return (
                  <button
                    key={day.id}
                    type="button"
                    disabled={isSame}
                    onClick={() =>
                      setCopyDayTargetIds((prev) =>
                        prev.includes(day.id) ? prev.filter((id) => id !== day.id) : [...prev, day.id]
                      )
                    }
                    className={`flex items-center justify-between gap-2 rounded-xl border p-2.5 text-left text-xs font-semibold transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                      checked
                        ? "border-emerald-500/40 bg-emerald-950/35 text-white"
                        : "border-[var(--clinical-line)] bg-[var(--clinical-soft)] text-[var(--clinical-text)]"
                    }`}
                  >
                    <span className="truncate">Día {day.day_number}: {day.name}</span>
                    <small className="text-[10px] text-[var(--clinical-muted)] shrink-0">
                      {isSame ? "Origen" : checked ? "Seleccionado" : `${day.exercises.length} ej.`}
                    </small>
                  </button>
                );
              })}
              {trainingDays(draft, copyDayTargetWeek).length < 7 && (
                <button
                  type="button"
                  onClick={() => setCopyDayCreateNew((prev) => !prev)}
                  className={`flex items-center justify-between gap-2 rounded-xl border p-2.5 text-left text-xs font-semibold transition-colors cursor-pointer ${
                    copyDayCreateNew
                      ? "border-emerald-500/40 bg-emerald-950/35 text-white"
                      : "border-[var(--clinical-line)] bg-[var(--clinical-soft)] text-[var(--clinical-text)]"
                  }`}
                >
                  <span>+ Crear día nuevo</span>
                  <small className="text-[10px] text-[var(--clinical-muted)]">
                    {copyDayCreateNew ? "Seleccionado" : "Al final"}
                  </small>
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            {(
              [
                ["replace", "Reemplazar ejercicios"],
                ["append", "Agregar a los existentes"],
              ] as const
            ).map(([modeKey, label]) => (
              <button
                key={modeKey}
                type="button"
                onClick={() => setCopyDayMode(modeKey)}
                className={`rounded-xl border px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                  copyDayMode === modeKey
                    ? "border-emerald-500/40 bg-emerald-950/35 text-white"
                    : "border-[var(--clinical-line)] bg-[var(--clinical-soft)] text-[var(--clinical-muted)]"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex items-center justify-end gap-2 pt-1">
            <button type="button" onClick={() => setCopyDayModalOpen(false)} className="admin-manage-btn">
              Cancelar
            </button>
            <button
              type="button"
              disabled={!copyDayTargetIds.length && !copyDayCreateNew}
              onClick={() => {
                const next = copyTrainingDay(draft, {
                  fromWeek: week,
                  fromDayId: selectedDay.id,
                  toWeek: copyDayTargetWeek,
                  toDayIds: copyDayTargetIds,
                  createNewDay: copyDayCreateNew,
                  mode: copyDayMode,
                });
                setDraft(next);
                setDirty(true);
                setCopyDayModalOpen(false);
                toast(`Entrenamiento de ${selectedDay.name} copiado a semana ${copyDayTargetWeek}.`);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#07845c] px-4 py-2 text-xs font-bold text-white disabled:opacity-40"
            >
              <Copy size={14} />
              Copiar día
            </button>
          </div>
        </div>
      </Modal>
    )}

    {draft && (
      <Modal
        open={copyWeekModalOpen}
        onClose={() => setCopyWeekModalOpen(false)}
        eyebrow={`SEMANA ${week}`}
        title="Copiar semana completa"
        subtitle="Duplica los días, ejercicios, series y metas de esta semana a las semanas que elijas."
        maxWidthClass="max-w-lg"
        titleId="copy-week-modal-title"
      >
        <div className="grid gap-3">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {Array.from({ length: draft.duration_weeks }, (_, i) => i + 1).map((targetWeek) => {
              const isSource = targetWeek === week;
              const checked = copyWeekTargets.includes(targetWeek);
              return (
                <button
                  key={targetWeek}
                  type="button"
                  disabled={isSource}
                  onClick={() =>
                    setCopyWeekTargets((prev) =>
                      prev.includes(targetWeek) ? prev.filter((w) => w !== targetWeek) : [...prev, targetWeek]
                    )
                  }
                  className={`flex items-center justify-between gap-2 rounded-xl border p-2.5 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                    checked
                      ? "border-emerald-500/40 bg-emerald-950/35 text-white"
                      : "border-[var(--clinical-line)] bg-[var(--clinical-soft)] text-[var(--clinical-text)]"
                  }`}
                >
                  <span>Semana {targetWeek}</span>
                  <small className="text-[10px] text-[var(--clinical-muted)]">
                    {isSource ? "Origen" : checked ? "Sí" : "No"}
                  </small>
                </button>
              );
            })}
          </div>
          <div className="flex items-center justify-end gap-2 pt-1">
            <button type="button" onClick={() => setCopyWeekModalOpen(false)} className="admin-manage-btn">
              Cancelar
            </button>
            <button
              type="button"
              disabled={!copyWeekTargets.length}
              onClick={() => {
                const next = copyTrainingWeekToTargets(draft, week, copyWeekTargets);
                setDraft(next);
                setDirty(true);
                setCopyWeekModalOpen(false);
                toast(`Semana ${week} copiada a ${copyWeekTargets.length} ${copyWeekTargets.length === 1 ? "semana" : "semanas"}.`);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#07845c] px-4 py-2 text-xs font-bold text-white disabled:opacity-40"
            >
              <Copy size={14} />
              Copiar semana
            </button>
          </div>
        </div>
      </Modal>
    )}

    {draft && (
      <Modal
        open={copyBlockModalOpen}
        onClose={() => setCopyBlockModalOpen(false)}
        eyebrow="DUPLICAR RUTINA"
        title="Copiar bloque completo"
        subtitle="Crea una copia independiente de toda esta rutina para el mismo cliente o para otro cliente."
        maxWidthClass="max-w-lg"
        titleId="copy-block-modal-title"
      >
        <div className="grid gap-3">
          <label className="grid gap-1 text-xs font-semibold text-[var(--clinical-muted)]">
            Nombre del nuevo bloque
            <input
              value={copyBlockName}
              onChange={(event) => setCopyBlockName(event.target.value)}
              placeholder="Ej. Hipertrofia · Rotación 2"
              className="rounded-xl border border-[var(--clinical-line)] bg-[var(--clinical-soft)] px-3 py-2 text-sm text-[var(--clinical-text)] outline-none"
            />
          </label>
          <label className="grid gap-1 text-xs font-semibold text-[var(--clinical-muted)]">
            Cliente destino
            <select
              value={copyBlockClientId}
              onChange={(event) => setCopyBlockClientId(Number(event.target.value))}
              className="rounded-xl border border-[var(--clinical-line)] bg-[var(--clinical-soft)] px-3 py-2 text-sm text-[var(--clinical-text)] outline-none"
            >
              {db.getClients().map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}{c.id === clientId ? " (actual)" : ""}
                </option>
              ))}
            </select>
          </label>
          <div className="flex items-center justify-end gap-2 pt-1">
            <button type="button" onClick={() => setCopyBlockModalOpen(false)} className="admin-manage-btn">
              Cancelar
            </button>
            <button
              type="button"
              disabled={!copyBlockName.trim()}
              onClick={() => {
                const cloned = duplicateTraining(draft, copyBlockClientId, copyBlockName.trim());
                const saved = db.saveTrainingProgram({
                  client_id: cloned.client_id,
                  name: cloned.name,
                  objective: cloned.objective,
                  start_date: cloned.start_date,
                  duration_weeks: cloned.duration_weeks,
                  mesocycle_number: cloned.mesocycle_number,
                  rotation_number: copyBlockClientId === clientId ? cloned.rotation_number + 1 : 1,
                  priorities: cloned.priorities,
                  split: cloned.split,
                  notes: cloned.notes,
                  status: "draft",
                  days: cloned.days,
                  week_days: cloned.week_days,
                  weekly_volume_targets: cloned.weekly_volume_targets,
                  volume_ranges: cloned.volume_ranges,
                  approval_history: [],
                  resources: cloned.resources,
                });
                setCopyBlockModalOpen(false);
                if (copyBlockClientId === clientId) {
                  setPrograms(db.getTrainingPrograms(clientId));
                  setDraft(independentTrainingProgram(saved));
                  setDayId(trainingDays(saved, 1)[0]?.id ?? "");
                  setWeek(1);
                  setDirty(false);
                  toast(`Bloque "${saved.name}" duplicado para ${client.name}.`);
                } else {
                  toast(`Bloque "${saved.name}" copiado al cliente destino.`);
                }
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#07845c] px-4 py-2 text-xs font-bold text-white disabled:opacity-40"
            >
              <Copy size={14} />
              Copiar bloque
            </button>
          </div>
        </div>
      </Modal>
    )}

    <ConfirmDialog open={deleteOpen} title="Eliminar rutina" message="Se eliminará este bloque de entrenamiento. Los datos nutricionales del cliente no cambian." onCancel={() => setDeleteOpen(false)} onConfirm={removeProgram}/>
  </div>;
}
