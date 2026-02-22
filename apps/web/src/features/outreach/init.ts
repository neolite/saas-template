import {
  aiProvidersLoaded,
  promptTemplatesLoaded,
  leadsLoaded,
  campaignsLoaded,
  draftsLoaded,
  type AiProvider,
  type PromptTemplate,
  type Lead,
  type Campaign,
  type EmailDraft,
} from "@saas-app/domain";

/**
 * Initializes the Effector outreach model from API data.
 * Call from a client component after fetching outreach resources.
 */
export function initializeOutreach(data: {
  aiProviders?: AiProvider[];
  promptTemplates?: PromptTemplate[];
  leads?: Lead[];
  campaigns?: Campaign[];
  drafts?: EmailDraft[];
}) {
  if (data.aiProviders) aiProvidersLoaded(data.aiProviders);
  if (data.promptTemplates) promptTemplatesLoaded(data.promptTemplates);
  if (data.leads) leadsLoaded(data.leads);
  if (data.campaigns) campaignsLoaded(data.campaigns);
  if (data.drafts) draftsLoaded(data.drafts);
}
