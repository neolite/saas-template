const VARIABLE_PATTERN = /\{\{(\w+)\}\}/g;

const JSON_FORMAT_INSTRUCTION = `
You MUST respond with a valid JSON object containing exactly two fields:
{
  "subject": "email subject line",
  "body": "email body in HTML format"
}
Do not include any text outside the JSON object. Do not wrap it in markdown code blocks.`.trim();

export function extractVariableNames(template: string): string[] {
  const names = new Set<string>();
  let match: RegExpExecArray | null;
  while ((match = VARIABLE_PATTERN.exec(template)) !== null) {
    names.add(match[1]);
  }
  return Array.from(names);
}

export function interpolateTemplate(
  template: string,
  variables: Record<string, string>
): string {
  return template.replace(VARIABLE_PATTERN, (_, name: string) => {
    return variables[name] ?? `{{${name}}}`;
  });
}

export function assembleSystemPrompt(userSystemPrompt: string): string {
  return `${userSystemPrompt}\n\n${JSON_FORMAT_INSTRUCTION}`;
}
