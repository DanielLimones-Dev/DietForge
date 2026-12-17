'use client';

import { useState } from 'react';
import { ArrowLeft, ArrowRight, Compass, HelpCircle, Lightbulb, Sparkles } from 'lucide-react';
import { Modal } from './ui';
import { portalGuideItem, visiblePortalGuideItems, type PortalGuideItem, type PortalGuideTopic } from '@/lib/portal-guide';
import type { PortalVisibility } from '@/lib/portal-visibility';

function GuideDetails({ item }: { item: PortalGuideItem }) {
  return (
    <div className="grid gap-3">
      <div className="grid gap-1.5">
        <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--clinical-primary)]">
          Cómo usarlo paso a paso
        </span>
        <ol className="grid gap-1.5 text-xs text-[var(--clinical-text)] pl-4 list-decimal">
          {item.steps.map((stepText) => (
            <li key={stepText} className="leading-relaxed">
              {stepText}
            </li>
          ))}
        </ol>
      </div>

      <div className="grid gap-1.5">
        <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--clinical-primary)]">
          ¿Qué significa cada dato?
        </span>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {item.glossary.map((entry) => (
            <div
              key={entry.term}
              className="rounded-lg border border-[var(--clinical-line)] bg-[var(--clinical-surface)] p-2.5 grid gap-0.5"
            >
              <strong className="text-xs text-[var(--clinical-text)]">{entry.term}</strong>
              <span className="text-[11px] text-[var(--clinical-muted)] leading-snug">{entry.meaning}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="flex items-start gap-2 rounded-lg border border-emerald-500/25 bg-emerald-500/10 p-2.5 text-xs text-[var(--clinical-text)]">
        <Lightbulb size={15} className="text-[var(--clinical-primary)] shrink-0 mt-0.5" aria-hidden="true" />
        <span>{item.tip}</span>
      </div>
    </div>
  );
}

export function PortalTutorialModal({
  open,
  onClose,
  visibility,
  routineOnly = false,
  onSelectTab,
}: {
  open: boolean;
  onClose: () => void;
  visibility: PortalVisibility;
  routineOnly?: boolean;
  onSelectTab: (tab: PortalGuideTopic) => void;
}) {
  const items = visiblePortalGuideItems(visibility, routineOnly);
  const [mode, setMode] = useState<'steps' | 'pick'>('steps');
  const [step, setStep] = useState(0);
  const current = items[Math.min(step, Math.max(0, items.length - 1))] ?? items[0];

  const jumpTo = (key: PortalGuideTopic) => {
    onSelectTab(key);
    onClose();
  };

  if (!items.length) return null;

  return (
    <Modal
      open={open}
      onClose={onClose}
      eyebrow="GUÍA DETALLADA DEL PORTAL"
      title="¿Cómo funciona tu espacio?"
      subtitle="Recorre cada sección paso a paso o elige directamente qué información quieres consultar."
      maxWidthClass="max-w-2xl"
      titleId="portal-tutorial-modal-title"
    >
      <div className="flex items-center gap-2 flex-wrap">
        <button
          type="button"
          onClick={() => setMode('steps')}
          className={mode === 'steps' ? 'portal-button portal-button-primary' : 'portal-button'}
          style={{ minHeight: 34, padding: '0 12px', fontSize: 12 }}
        >
          <Sparkles size={14} aria-hidden="true" />
          Tutorial paso a paso
        </button>
        <button
          type="button"
          onClick={() => setMode('pick')}
          className={mode === 'pick' ? 'portal-button portal-button-primary' : 'portal-button'}
          style={{ minHeight: 34, padding: '0 12px', fontSize: 12 }}
        >
          <Compass size={14} aria-hidden="true" />
          Elegir qué ver
        </button>
      </div>

      {mode === 'steps' && current ? (
        <div className="grid gap-3">
          <div className="rounded-xl border border-[var(--clinical-line)] bg-[var(--clinical-soft)] p-4 grid gap-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--clinical-primary)]">
                Paso {Math.min(step + 1, items.length)} de {items.length}
              </span>
              <div className="flex items-center gap-1">
                {items.map((item, index) => (
                  <button
                    key={item.key}
                    type="button"
                    aria-label={`Ir al paso ${index + 1}: ${item.title}`}
                    onClick={() => setStep(index)}
                    className={`h-2 rounded-full transition-all ${
                      index === step ? 'w-5 bg-[#07845c]' : 'w-2 bg-gray-400/40'
                    }`}
                  />
                ))}
              </div>
            </div>
            <div>
              <h4 className="text-base font-bold text-[var(--clinical-text)]">{current.title}</h4>
              <p className="text-xs text-[var(--clinical-muted)] leading-relaxed mt-0.5">{current.description}</p>
            </div>
            <GuideDetails item={current} />
          </div>

          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={step === 0}
                onClick={() => setStep((s) => Math.max(0, s - 1))}
                className="portal-button"
                style={{ minHeight: 34, padding: '0 10px', fontSize: 12 }}
              >
                <ArrowLeft size={14} aria-hidden="true" />
                Anterior
              </button>
              {step < items.length - 1 ? (
                <button
                  type="button"
                  onClick={() => setStep((s) => Math.min(items.length - 1, s + 1))}
                  className="portal-button portal-button-primary"
                  style={{ minHeight: 34, padding: '0 12px', fontSize: 12 }}
                >
                  Siguiente
                  <ArrowRight size={14} aria-hidden="true" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onClose}
                  className="portal-button portal-button-primary"
                  style={{ minHeight: 34, padding: '0 12px', fontSize: 12 }}
                >
                  Entendido
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={() => jumpTo(current.key)}
              className="portal-button"
              style={{ minHeight: 34, padding: '0 12px', fontSize: 12 }}
            >
              Ir a {current.title}
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {items.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => jumpTo(item.key)}
              className="flex flex-col items-start gap-1 rounded-xl border border-[var(--clinical-line)] bg-[var(--clinical-soft)] p-3 text-left transition-colors hover:border-[#07845c] cursor-pointer"
            >
              <strong className="text-sm font-bold text-[var(--clinical-text)]">{item.quickLabel}</strong>
              <span className="text-xs text-[var(--clinical-muted)]">{item.shortSummary}</span>
            </button>
          ))}
        </div>
      )}
    </Modal>
  );
}

export function PortalHelpButton({
  topic,
  routineOnly = false,
}: {
  topic: PortalGuideTopic;
  routineOnly?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const item = portalGuideItem(topic, routineOnly);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1.5 rounded-full border border-[var(--clinical-line)] bg-[var(--clinical-soft)] px-3 py-1 text-xs font-semibold text-[var(--clinical-muted)] hover:text-[var(--clinical-text)] w-max"
        aria-label={`¿Qué es ${item.title}?`}
      >
        <HelpCircle size={13} aria-hidden="true" />
        <span>¿Qué es {item.title}?</span>
      </button>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        eyebrow="AYUDA DETALLADA"
        title={item.title}
        subtitle={item.description}
        maxWidthClass="max-w-xl"
        titleId={`portal-help-${topic}`}
      >
        <GuideDetails item={item} />
        <div className="flex justify-end pt-1">
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="portal-button portal-button-primary"
            style={{ minHeight: 34, padding: '0 14px', fontSize: 12 }}
          >
            Entendido
          </button>
        </div>
      </Modal>
    </>
  );
}
