import type { Activity } from './training-tracking';

export type PortalModuleKey = 'diet' | 'training' | 'progress' | 'agenda' | 'chat';

export type PortalVisibility = Record<PortalModuleKey, boolean>;

export const defaultPortalVisibility: PortalVisibility = {
  diet: true,
  training: true,
  progress: true,
  agenda: true,
  chat: true,
};

export function extractPortalVisibility(activity: Activity[]): {
  latestConfig: Activity | null;
  visibility: PortalVisibility;
} {
  const configs = activity
    .filter((a) => a.kind === 'event' && a.data?.event_type === 'portal_visibility')
    .sort((a, b) =>
      String(a.data?.updated_at ?? a.data?.date ?? '').localeCompare(
        String(b.data?.updated_at ?? b.data?.date ?? '')
      )
    );
  const latestConfig = configs.at(-1) ?? null;
  const raw = (latestConfig?.data?.modules ?? {}) as Record<string, unknown>;
  return {
    latestConfig,
    visibility: {
      diet: raw.diet !== false,
      training: raw.training !== false,
      progress: raw.progress !== false,
      agenda: raw.agenda !== false,
      chat: raw.chat !== false,
    },
  };
}
