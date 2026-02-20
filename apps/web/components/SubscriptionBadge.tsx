"use client";

import Chip from "@mui/material/Chip";

interface SubscriptionBadgeProps {
  planName: string;
  status: string;
}

export default function SubscriptionBadge({ planName, status }: SubscriptionBadgeProps) {
  const color =
    status === "active"
      ? "success"
      : status === "past_due"
        ? "warning"
        : "default";

  return (
    <Chip
      label={`${planName} - ${status}`}
      color={color as "success" | "warning" | "default"}
      size="small"
      variant="outlined"
    />
  );
}
