import {
  Html,
  Head,
  Body,
  Container,
  Section,
  Text,
  Heading,
  Hr,
} from "@react-email/components";
import * as React from "react";

interface WelcomeEmailProps {
  email: string;
}

export function WelcomeEmail({ email }: WelcomeEmailProps) {
  return (
    <Html>
      <Head />
      <Body style={{ fontFamily: "sans-serif", backgroundColor: "#f4f4f5" }}>
        <Container style={{ maxWidth: 480, margin: "0 auto", padding: 20 }}>
          <Section style={{ backgroundColor: "#fff", borderRadius: 8, padding: 32 }}>
            <Heading as="h1" style={{ fontSize: 24, marginBottom: 16 }}>
              Welcome to SaaS App
            </Heading>
            <Text>Hi {email},</Text>
            <Text>
              Thank you for signing up! Your account has been created successfully.
            </Text>
            <Hr />
            <Text style={{ color: "#71717a", fontSize: 12 }}>
              If you didn&apos;t create this account, please ignore this email.
            </Text>
          </Section>
        </Container>
      </Body>
    </Html>
  );
}

export default WelcomeEmail;
