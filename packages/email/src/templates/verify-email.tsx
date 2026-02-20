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

interface VerifyEmailProps {
  verifyUrl: string;
}

export function VerifyEmail({ verifyUrl }: VerifyEmailProps) {
  return (
    <Html>
      <Head />
      <Body style={{ fontFamily: "sans-serif", backgroundColor: "#f4f4f5" }}>
        <Container style={{ maxWidth: 480, margin: "0 auto", padding: 20 }}>
          <Section style={{ backgroundColor: "#fff", borderRadius: 8, padding: 32 }}>
            <Heading as="h1" style={{ fontSize: 24, marginBottom: 16 }}>
              Verify your email
            </Heading>
            <Text>Click the button below to verify your email address.</Text>
            <Button
              href={verifyUrl}
              style={{
                backgroundColor: "#18181b",
                color: "#fff",
                padding: "12px 24px",
                borderRadius: 6,
                textDecoration: "none",
                display: "inline-block",
              }}
            >
              Verify Email
            </Button>
            <Hr />
            <Text style={{ color: "#71717a", fontSize: 12 }}>
              This link expires in 24 hours.
            </Text>
          </Section>
        </Container>
      </Body>
    </Html>
  );
}

export default VerifyEmail;
