import { combine, createEvent, createStore, sample } from "effector";
import type {
  AiProvider,
  PromptTemplate,
  Lead,
  Campaign,
  EmailDraft,
  DraftFilter,
} from "./types";

// ── Stores ───────────────────────────────────────────────────────────────────
export const $aiProviders = createStore<AiProvider[]>([]);
export const $promptTemplates = createStore<PromptTemplate[]>([]);
export const $leads = createStore<Lead[]>([]);
export const $campaigns = createStore<Campaign[]>([]);
export const $drafts = createStore<EmailDraft[]>([]);
export const $activeDraftId = createStore<number | null>(null);
export const $draftFilter = createStore<DraftFilter>({});

// ── Derived Stores ───────────────────────────────────────────────────────────
export const $filteredDrafts = combine($drafts, $draftFilter, (drafts, filter) => {
  let result = drafts;
  if (filter.status) {
    result = result.filter((d) => d.status === filter.status);
  }
  if (filter.campaignId) {
    result = result.filter((d) => d.campaignId === filter.campaignId);
  }
  return result;
});

export const $pendingDraftCount = combine($drafts, (drafts) =>
  drafts.filter((d) => d.status === "pending").length
);

export const $activeDraft = combine($activeDraftId, $drafts, (id, drafts) => {
  if (id === null) return null;
  return drafts.find((d) => d.id === id) ?? null;
});

// ── Events (facts, not commands) ─────────────────────────────────────────────
export const aiProvidersLoaded = createEvent<AiProvider[]>();
export const promptTemplatesLoaded = createEvent<PromptTemplate[]>();
export const leadsLoaded = createEvent<Lead[]>();
export const campaignsLoaded = createEvent<Campaign[]>();

export const draftsLoaded = createEvent<EmailDraft[]>();
export const draftApproved = createEvent<{ id: number }>();
export const draftRejected = createEvent<{ id: number }>();
export const draftEdited = createEvent<EmailDraft>();
export const draftRegenerateRequested = createEvent<{ id: number }>();
export const draftSent = createEvent<{ id: number }>();
export const draftSelected = createEvent<{ id: number }>();
export const draftFilterChanged = createEvent<DraftFilter>();

export const generationStarted = createEvent<{ campaignId: number; leadCount: number }>();
export const generationCompleted = createEvent<{ jobId: number }>();
export const generationFailed = createEvent<{ jobId: number; error: string }>();

// ── Samples ──────────────────────────────────────────────────────────────────

// Data loading
sample({ clock: aiProvidersLoaded, target: $aiProviders });
sample({ clock: promptTemplatesLoaded, target: $promptTemplates });
sample({ clock: leadsLoaded, target: $leads });
sample({ clock: campaignsLoaded, target: $campaigns });
sample({ clock: draftsLoaded, target: $drafts });

// Draft selection
sample({
  clock: draftSelected,
  fn: ({ id }) => id,
  target: $activeDraftId,
});

// Draft filter
sample({ clock: draftFilterChanged, target: $draftFilter });

// Draft approved → update status in store
sample({
  clock: draftApproved,
  source: $drafts,
  fn: (drafts, { id }) =>
    drafts.map((d) =>
      d.id === id ? { ...d, status: "approved" as const, reviewedAt: new Date().toISOString() } : d
    ),
  target: $drafts,
});

// Draft rejected → update status in store
sample({
  clock: draftRejected,
  source: $drafts,
  fn: (drafts, { id }) =>
    drafts.map((d) =>
      d.id === id ? { ...d, status: "rejected" as const, reviewedAt: new Date().toISOString() } : d
    ),
  target: $drafts,
});

// Draft edited → replace in store
sample({
  clock: draftEdited,
  source: $drafts,
  fn: (drafts, updated) =>
    drafts.map((d) => (d.id === updated.id ? updated : d)),
  target: $drafts,
});

// Draft sent → update status
sample({
  clock: draftSent,
  source: $drafts,
  fn: (drafts, { id }) =>
    drafts.map((d) =>
      d.id === id ? { ...d, status: "sent" as const, sentAt: new Date().toISOString() } : d
    ),
  target: $drafts,
});

// Regenerate → remove old draft from store (new one will come via draftsLoaded)
sample({
  clock: draftRegenerateRequested,
  source: $drafts,
  fn: (drafts, { id }) =>
    drafts.map((d) =>
      d.id === id ? { ...d, status: "rejected" as const } : d
    ),
  target: $drafts,
});

// Auto-clear selection when selected draft gets removed/rejected
sample({
  clock: [draftApproved, draftRejected, draftRegenerateRequested],
  source: { activeId: $activeDraftId, drafts: $drafts },
  filter: ({ activeId }, payload) => activeId === (payload as { id: number }).id,
  fn: () => null,
  target: $activeDraftId,
});
