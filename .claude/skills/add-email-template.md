# Add Email Template

Creates a new React Email template and wires it to the email worker.

## Usage
```
/add-email-template <template-name>
```

## Steps

1. Create template in `packages/email/src/templates/<name>.tsx`
2. Export from `packages/email/src/index.ts`
3. Add to `templateMap` in `apps/worker/src/emailWorker.ts`
4. Queue email via `emailQueue.add("send", { to, template, data })`

## Template

```tsx
import { Html, Head, Body, Container, Section, Text, Button, Hr } from "@react-email/components";

interface MyEmailProps {
  name: string;
  actionUrl: string;
}

export function MyEmail({ name, actionUrl }: MyEmailProps) {
  return (
    <Html>
      <Head />
      <Body style={{ fontFamily: "Arial, sans-serif", backgroundColor: "#f4f4f5" }}>
        <Container style={{ maxWidth: "600px", margin: "0 auto", padding: "40px 20px" }}>
          <Section style={{ backgroundColor: "#fff", borderRadius: "8px", padding: "40px" }}>
            <Text style={{ fontSize: "24px", fontWeight: "bold" }}>Hello, {name}!</Text>
            <Text>Your email content here.</Text>
            <Button href={actionUrl} style={{
              backgroundColor: "#1976d2",
              color: "#fff",
              padding: "12px 24px",
              borderRadius: "4px",
              textDecoration: "none",
            }}>
              Take Action
            </Button>
          </Section>
        </Container>
      </Body>
    </Html>
  );
}
```

## Rules
- Use inline styles (email clients don't support CSS classes)
- Keep templates simple — not all clients support modern HTML/CSS
- Always export from `packages/email/src/index.ts`
- Send async via `emailQueue`, never synchronously
- Add template key to `templateMap` in emailWorker
