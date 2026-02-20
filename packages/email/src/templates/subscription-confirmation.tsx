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

interface SubscriptionConfirmationProps {
  planName: string;
  email: string;
}

export function SubscriptionConfirmationEmail({
  planName,
  email,
}: SubscriptionConfirmationProps) {
  return (
    <Html>
      <Head />
      <Body style={{ fontFamily: "sans-serif", backgroundColor: "#f4f4f5" }}>
        <Container style={{ maxWidth: 480, margin: "0 auto", padding: 20 }}>
          <Section style={{ backgroundColor: "#fff", borderRadius: 8, padding: 32 }}>
            <Heading as="h1" style={{ fontSize: 24, marginBottom: 16 }}>
              Subscription Confirmed
            </Heading>
            <Text>Hi {email},</Text>
            <Text>
              Your <strong>{planName}</strong> subscription is now active. Enjoy your
              upgraded features!
            </Text>
            <Hr />
            <Text style={{ color: "#71717a", fontSize: 12 }}>
              Manage your subscription in the billing section of your account.
            </Text>
          </Section>
        </Container>
      </Body>
    </Html>
  );
}

export default SubscriptionConfirmationEmail;
