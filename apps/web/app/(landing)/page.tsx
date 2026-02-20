import Box from "@mui/material/Box";
import Container from "@mui/material/Container";
import Typography from "@mui/material/Typography";
import Button from "@mui/material/Button";
import Paper from "@mui/material/Paper";
import Grid from "@mui/material/Grid";
import Stack from "@mui/material/Stack";
import Chip from "@mui/material/Chip";
import NextLink from "next/link";

const features = [
  {
    title: "Authentication",
    description:
      "Full auth flow with email/password, email verification, forgot/reset password. Powered by Lucia v3.",
  },
  {
    title: "Stripe Billing",
    description:
      "Checkout, customer portal, webhooks. Free/Pro/Enterprise plans with item limits baked in.",
  },
  {
    title: "Background Jobs",
    description:
      "BullMQ + Redis worker with real-time SSE status updates. BaseProcessor pattern for reliable processing.",
  },
  {
    title: "Admin Panel",
    description:
      "Role-based admin access. User management, job monitoring, subscription overview dashboard.",
  },
  {
    title: "Email System",
    description:
      "Resend + React Email templates. Async email delivery via BullMQ queue. Welcome, verify, reset, subscription emails.",
  },
  {
    title: "Effector State",
    description:
      "Domain logic in shared package with Effector. Event-sourced, deterministic, reproducible without React.",
  },
];

const techStack = [
  "Next.js 15",
  "MUI v6",
  "Effector v23",
  "Fastify v5",
  "Drizzle ORM",
  "MySQL 8",
  "BullMQ",
  "Redis",
  "Lucia v3",
  "Stripe",
  "Resend",
  "Turbo",
  "pnpm",
  "Docker",
];

export default function LandingPage() {
  return (
    <Box>
      {/* Hero */}
      <Box
        sx={{
          bgcolor: "#18181b",
          color: "#fff",
          py: { xs: 8, md: 14 },
          textAlign: "center",
        }}
      >
        <Container maxWidth="md">
          <Chip
            label="Open Source SaaS Template"
            sx={{ mb: 3, bgcolor: "#27272a", color: "#a1a1aa" }}
          />
          <Typography
            variant="h2"
            fontWeight={800}
            sx={{ fontSize: { xs: 32, md: 56 }, mb: 2, lineHeight: 1.1 }}
          >
            Ship your SaaS
            <br />
            in days, not months
          </Typography>
          <Typography
            variant="h6"
            sx={{ color: "#a1a1aa", mb: 4, maxWidth: 560, mx: "auto" }}
          >
            Production-ready monorepo with auth, billing, background jobs, admin
            panel, and email — all wired together.
          </Typography>
          <Stack direction="row" spacing={2} justifyContent="center">
            <Button
              component={NextLink}
              href="/register"
              variant="contained"
              size="large"
              sx={{
                bgcolor: "#fff",
                color: "#18181b",
                "&:hover": { bgcolor: "#e4e4e7" },
                px: 4,
                fontWeight: 700,
              }}
            >
              Get Started
            </Button>
            <Button
              component={NextLink}
              href="/login"
              variant="outlined"
              size="large"
              sx={{
                borderColor: "#52525b",
                color: "#fff",
                "&:hover": { borderColor: "#a1a1aa" },
                px: 4,
              }}
            >
              Sign In
            </Button>
          </Stack>
        </Container>
      </Box>

      {/* Tech Stack */}
      <Box sx={{ py: 6, bgcolor: "#fafafa", borderBottom: 1, borderColor: "divider" }}>
        <Container maxWidth="md" sx={{ textAlign: "center" }}>
          <Typography variant="overline" color="text.secondary" mb={2} display="block">
            Built with
          </Typography>
          <Stack
            direction="row"
            flexWrap="wrap"
            justifyContent="center"
            gap={1}
          >
            {techStack.map((tech) => (
              <Chip key={tech} label={tech} variant="outlined" size="small" />
            ))}
          </Stack>
        </Container>
      </Box>

      {/* Features */}
      <Box sx={{ py: { xs: 8, md: 12 } }}>
        <Container maxWidth="lg">
          <Typography
            variant="h4"
            fontWeight={700}
            textAlign="center"
            mb={6}
          >
            Everything you need to launch
          </Typography>
          <Grid container spacing={3}>
            {features.map((feature) => (
              <Grid key={feature.title} size={{ xs: 12, md: 4 }}>
                <Paper
                  sx={{
                    p: 3,
                    height: "100%",
                    border: 1,
                    borderColor: "divider",
                  }}
                  elevation={0}
                >
                  <Typography variant="h6" fontWeight={700} mb={1}>
                    {feature.title}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    {feature.description}
                  </Typography>
                </Paper>
              </Grid>
            ))}
          </Grid>
        </Container>
      </Box>

      {/* Pricing */}
      <Box sx={{ py: { xs: 8, md: 12 }, bgcolor: "#fafafa" }}>
        <Container maxWidth="lg">
          <Typography
            variant="h4"
            fontWeight={700}
            textAlign="center"
            mb={6}
          >
            Simple pricing
          </Typography>
          <Grid container spacing={3} justifyContent="center">
            {[
              { name: "Free", price: "$0", items: "5 items", cta: "Get Started" },
              { name: "Pro", price: "$29", items: "50 items", cta: "Subscribe", highlight: true },
              { name: "Enterprise", price: "$99", items: "Unlimited", cta: "Subscribe" },
            ].map((plan) => (
              <Grid key={plan.name} size={{ xs: 12, md: 4 }}>
                <Paper
                  sx={{
                    p: 4,
                    textAlign: "center",
                    border: plan.highlight ? 2 : 1,
                    borderColor: plan.highlight ? "#18181b" : "divider",
                    position: "relative",
                  }}
                  elevation={0}
                >
                  {plan.highlight && (
                    <Chip
                      label="Popular"
                      size="small"
                      sx={{
                        position: "absolute",
                        top: -12,
                        left: "50%",
                        transform: "translateX(-50%)",
                        bgcolor: "#18181b",
                        color: "#fff",
                      }}
                    />
                  )}
                  <Typography variant="h6" fontWeight={700}>
                    {plan.name}
                  </Typography>
                  <Typography variant="h3" fontWeight={800} my={2}>
                    {plan.price}
                    <Typography
                      component="span"
                      variant="body2"
                      color="text.secondary"
                    >
                      /mo
                    </Typography>
                  </Typography>
                  <Typography color="text.secondary" mb={3}>
                    {plan.items}
                  </Typography>
                  <Button
                    component={NextLink}
                    href="/register"
                    variant={plan.highlight ? "contained" : "outlined"}
                    fullWidth
                    sx={
                      plan.highlight
                        ? { bgcolor: "#18181b", "&:hover": { bgcolor: "#27272a" } }
                        : {}
                    }
                  >
                    {plan.cta}
                  </Button>
                </Paper>
              </Grid>
            ))}
          </Grid>
        </Container>
      </Box>

      {/* Footer */}
      <Box sx={{ py: 4, textAlign: "center", borderTop: 1, borderColor: "divider" }}>
        <Typography variant="body2" color="text.secondary">
          SaaS App Template — Built with Next.js, Effector, and Stripe
        </Typography>
      </Box>
    </Box>
  );
}
