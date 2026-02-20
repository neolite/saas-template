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

export default function BillingPage() {
  const [plans, setPlans] = useState<Plan[]>([]);
  const [subscription, setSubscription] = useState<Subscription | null>(null);
  const [loading, setLoading] = useState("");

  useEffect(() => {
    fetch("/api/me")
      .then((r) => r.json())
      .then((data) => setSubscription(data.subscription));

    fetch("/api/billing/plans")
      .then((r) => r.json())
      .then(setPlans)
      .catch(() => {});
  }, []);

  const handleCheckout = async (planId: number) => {
    setLoading(String(planId));
    const res = await fetch("/api/billing/checkout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ planId }),
    });
    const data = await res.json();
    if (data.url) {
      window.location.href = data.url;
    }
    setLoading("");
  };

  const handlePortal = async () => {
    setLoading("portal");
    const res = await fetch("/api/billing/portal", { method: "POST" });
    const data = await res.json();
    if (data.url) {
      window.location.href = data.url;
    }
    setLoading("");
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
                    disabled={loading === String(plan.id)}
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
            disabled={loading === "portal"}
          >
            Manage Subscription
          </Button>
        </Box>
      )}
    </Box>
  );
}
