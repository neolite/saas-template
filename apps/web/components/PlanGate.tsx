"use client";

import type { ReactNode } from "react";
import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import NextLink from "next/link";

interface PlanGateProps {
  hasActivePlan: boolean;
  children: ReactNode;
}

export default function PlanGate({ hasActivePlan, children }: PlanGateProps) {
  if (!hasActivePlan) {
    return (
      <Alert
        severity="warning"
        action={
          <Button component={NextLink} href="/billing" size="small">
            Upgrade
          </Button>
        }
      >
        You need an active subscription to access this feature.
      </Alert>
    );
  }

  return <>{children}</>;
}
