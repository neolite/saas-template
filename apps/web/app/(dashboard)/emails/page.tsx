"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";

type TemplateFieldType = "text" | "email" | "url";

interface EmailTemplateField {
  key: string;
  label: string;
  type: TemplateFieldType;
  required?: boolean;
  placeholder?: string;
}

interface EmailTemplateDefinition {
  id: string;
  label: string;
  description: string;
  subject: string;
  fields: EmailTemplateField[];
}

interface TemplatesResponse {
  templates: EmailTemplateDefinition[];
}

interface GenerateSuccessResponse {
  ok: true;
  jobId: number;
  jobTaskId: number;
  queueJobId: string | null;
  to: string;
  templateId: string;
}

function getEmptyData(template: EmailTemplateDefinition | null): Record<string, string> {
  if (!template) return {};
  return Object.fromEntries(template.fields.map((field) => [field.key, ""]));
}

export default function EmailsPage() {
  const [templates, setTemplates] = useState<EmailTemplateDefinition[]>([]);
  const [templatesLoading, setTemplatesLoading] = useState(true);
  const [templatesError, setTemplatesError] = useState("");

  const [to, setTo] = useState("");
  const [templateId, setTemplateId] = useState("");
  const [templateData, setTemplateData] = useState<Record<string, string>>({});

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [success, setSuccess] = useState<GenerateSuccessResponse | null>(null);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      setTemplatesLoading(true);
      setTemplatesError("");
      try {
        const res = await fetch("/api/email/templates");
        const json = (await res.json().catch(() => null)) as
          | TemplatesResponse
          | { error?: string }
          | null;

        if (!res.ok || !json || !("templates" in json)) {
          const message = json && "error" in json ? json.error : "Failed to load templates";
          throw new Error(message ?? "Failed to load templates");
        }

        if (cancelled) return;
        setTemplates(json.templates);
        if (json.templates.length > 0) {
          setTemplateId((current) => current || json.templates[0].id);
        }
      } catch (error) {
        if (cancelled) return;
        const message = error instanceof Error ? error.message : "Failed to load templates";
        setTemplatesError(message);
      } finally {
        if (!cancelled) {
          setTemplatesLoading(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  const selectedTemplate = useMemo(
    () => templates.find((template) => template.id === templateId) ?? null,
    [templates, templateId]
  );

  useEffect(() => {
    setTemplateData((prev) => {
      const next = getEmptyData(selectedTemplate);
      for (const key of Object.keys(next)) {
        if (typeof prev[key] === "string") {
          next[key] = prev[key];
        }
      }
      return next;
    });
  }, [selectedTemplate]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitError("");
    setSuccess(null);

    if (!selectedTemplate) {
      setSubmitError("Select template first");
      return;
    }

    const dataPayload = Object.fromEntries(
      selectedTemplate.fields.map((field) => [field.key, templateData[field.key] ?? ""])
    );

    setSubmitting(true);
    try {
      const res = await fetch("/api/email/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          to,
          templateId: selectedTemplate.id,
          data: dataPayload,
        }),
      });

      const json = (await res.json().catch(() => null)) as
        | GenerateSuccessResponse
        | { error?: string }
        | null;

      if (!res.ok || !json || !("ok" in json)) {
        const message = json && "error" in json ? json.error : "Failed to queue email";
        setSubmitError(message ?? "Failed to queue email");
        return;
      }

      setSuccess(json);
    } catch {
      setSubmitError("Request failed");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="email-generator-page">
      <header className="email-generator-header">
        <h1>Email Generator</h1>
        <p>Queue transactional emails with validated template data.</p>
      </header>

      <div className="email-generator-card">
        {templatesError ? <p className="email-generator-alert error">{templatesError}</p> : null}

        <form className="email-generator-form" onSubmit={handleSubmit}>
          <label className="email-generator-field">
            <span>Recipient</span>
            <input
              type="email"
              value={to}
              onChange={(event) => setTo(event.target.value)}
              placeholder="user@example.com"
              required
            />
          </label>

          <label className="email-generator-field">
            <span>Template</span>
            <select
              value={templateId}
              onChange={(event) => setTemplateId(event.target.value)}
              disabled={templatesLoading || templates.length === 0}
              required
            >
              {templates.length === 0 ? (
                <option value="">
                  {templatesLoading ? "Loading templates..." : "No templates available"}
                </option>
              ) : (
                templates.map((template) => (
                  <option key={template.id} value={template.id}>
                    {template.label}
                  </option>
                ))
              )}
            </select>
          </label>

          {selectedTemplate ? (
            <section className="email-generator-template-meta">
              <p>{selectedTemplate.description}</p>
              <p className="subject">
                Subject: <strong>{selectedTemplate.subject}</strong>
              </p>
            </section>
          ) : null}

          {selectedTemplate?.fields.map((field) => (
            <label className="email-generator-field" key={field.key}>
              <span>{field.label}</span>
              <input
                type={field.type === "text" ? "text" : field.type}
                value={templateData[field.key] ?? ""}
                onChange={(event) =>
                  setTemplateData((prev) => ({ ...prev, [field.key]: event.target.value }))
                }
                required={field.required}
                placeholder={field.placeholder}
              />
            </label>
          ))}

          {submitError ? <p className="email-generator-alert error">{submitError}</p> : null}
          {success ? (
            <p className="email-generator-alert success">
              Queued. Job #{success.jobId}, task #{success.jobTaskId}
            </p>
          ) : null}

          <button
            type="submit"
            className="email-generator-submit"
            disabled={submitting || templatesLoading || !selectedTemplate}
          >
            {submitting ? "Queueing..." : "Queue Email"}
          </button>
        </form>
      </div>
    </section>
  );
}
