import {
  Html,
  Head,
  Body,
  Container,
  Section,
  Text,
  Heading,
  Button,
  Hr,
} from "@react-email/components";
import * as React from "react";

interface ResetPasswordProps {
  resetUrl: string;
}

export function ResetPasswordEmail({ resetUrl }: ResetPasswordProps) {
  return (
    <Html>
      <Head />
      <Body style={{ fontFamily: "sans-serif", backgroundColor: "#f4f4f5" }}>
        <Container style={{ maxWidth: 480, margin: "0 auto", padding: 20 }}>
          <Section style={{ backgroundColor: "#fff", borderRadius: 8, padding: 32 }}>
            <Heading as="h1" style={{ fontSize: 24, marginBottom: 16 }}>
              Reset your password
            </Heading>
            <Text>
              You requested a password reset. Click the button below to choose a new password.
            </Text>
            <Button
              href={resetUrl}
              style={{
                backgroundColor: "#18181b",
                color: "#fff",
                padding: "12px 24px",
                borderRadius: 6,
                textDecoration: "none",
                display: "inline-block",
              }}
            >
              Reset Password
            </Button>
            <Hr />
            <Text style={{ color: "#71717a", fontSize: 12 }}>
              This link expires in 1 hour. If you didn&apos;t request this, ignore this email.
            </Text>
          </Section>
        </Container>
      </Body>
    </Html>
  );
}

export default ResetPasswordEmail;
