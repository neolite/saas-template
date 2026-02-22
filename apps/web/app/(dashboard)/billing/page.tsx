"use client";

import { useState, useEffect } from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Button from "@mui/material/Button";
import Paper from "@mui/material/Paper";
import Grid from "@mui/material/Grid";
import Chip from "@mui/material/Chip";
import Alert from "@mui/material/Alert";

interface Plan {
  id: number;
  name: string;
  price: string;
  itemLimit: number;
}

interface Subscription {
  planName: string;
  status: string;
  itemLimit: number;
}

interface PlansResponse {
  enabled?: boolean;
  plans?: Plan[];
}

export default function BillingPage() {
  const [plans, setPlans] = useState<Plan[]>([]);
  const [subscription, setSubscription] = useState<Subscription | null>(null);
  const [loading, setLoading] = useState("");
  const [error, setError] = useState("");
  const [enabled, setEnabled] = useState(true);

  useEffect(() => {
    fetch("/api/me")
      .then((r) => r.json())
      .then((data) => setSubscription(data.subscription));

    fetch("/api/billing/plans")
      .then((r) => r.json())
      .then((data: Plan[] | PlansResponse) => {
        if (Array.isArray(data)) {
          setPlans(data);
          setEnabled(true);
          return;
        }
        setEnabled(data.enabled !== false);
        setPlans(data.plans ?? []);
      })
      .catch(() => setError("Failed to load billing plans"));
  }, []);

  const handleCheckout = async (planId: number) => {
    setError("");
    setLoading(String(planId));
    try {
      const res = await fetch("/api/billing/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ planId }),
      });
      const data = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
      if (!res.ok) {
        setError(data.error ?? "Checkout is unavailable right now");
        return;
      }
      if (data.url) {
        window.location.href = data.url;
        return;
      }
      setError("Checkout session URL is missing");
    } catch {
      setError("Checkout request failed");
    } finally {
      setLoading("");
    }
  };

  const handlePortal = async () => {
    setError("");
    setLoading("portal");
    try {
      const res = await fetch("/api/billing/portal", { method: "POST" });
      const data = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
      if (!res.ok) {
        setError(data.error ?? "Billing portal is unavailable right now");
        return;
      }
      if (data.url) {
        window.location.href = data.url;
        return;
      }
      setError("Portal URL is missing");
    } catch {
      setError("Portal request failed");
    } finally {
      setLoading("");
    }
  };

  return (
    <Box>
      <Typography variant="h5" fontWeight={700} mb={3}>
        Billing
      </Typography>

      {subscription && (
        <Alert severity="info" sx={{ mb: 3 }}>
          Current plan: <strong>{subscription.planName}</strong> ({subscription.status})
          {subscription.itemLimit > 0
            ? ` - ${subscription.itemLimit} items`
            : " - Unlimited items"}
        </Alert>
      )}
      {error && (
        <Alert severity="error" sx={{ mb: 3 }}>
          {error}
        </Alert>
      )}
      {!enabled && (
        <Alert severity="info" sx={{ mb: 3 }}>
          Billing is disabled for this deployment.
        </Alert>
      )}

      <Grid container spacing={3}>
        {plans.map((plan) => (
          <Grid key={plan.id} size={{ xs: 12, md: 4 }}>
            <Paper sx={{ p: 3, textAlign: "center" }}>
              <Typography variant="h6" fontWeight={700}>
                {plan.name}
              </Typography>
              <Typography variant="h4" fontWeight={700} my={2}>
                ${plan.price}
                <Typography component="span" variant="body2" color="text.secondary">
                  /mo
                </Typography>
              </Typography>
              <Chip
                label={plan.itemLimit > 0 ? `${plan.itemLimit} items` : "Unlimited"}
                sx={{ mb: 2 }}
              />
              <Box>
                {subscription?.planName === plan.name ? (
                  <Button variant="outlined" disabled>
                    Current Plan
                  </Button>
                ) : plan.price === "0.00" ? (
                  <Chip label="Free" variant="outlined" />
                ) : (
                  <Button
                    variant="contained"
                    onClick={() => handleCheckout(plan.id)}
                    disabled={!enabled || loading === String(plan.id)}
                  >
                    {loading === String(plan.id) ? "Loading..." : "Subscribe"}
                  </Button>
                )}
              </Box>
            </Paper>
          </Grid>
        ))}
      </Grid>

      {subscription && subscription.planName !== "Free" && (
        <Box sx={{ mt: 3 }}>
          <Button
            variant="outlined"
            onClick={handlePortal}
            disabled={!enabled || loading === "portal"}
          >
            Manage Subscription
          </Button>
        </Box>
      )}
    </Box>
  );
}
