import { db, users, subscriptions, jobs } from "@saas-app/db";
import { count, eq, and } from "drizzle-orm";
import { SUBSCRIPTION_STATUS } from "@saas-app/shared";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Paper from "@mui/material/Paper";
import Grid from "@mui/material/Grid";

export default async function AdminDashboard() {
  const [{ value: userCount }] = await db.select({ value: count() }).from(users);

  const [{ value: activeSubCount }] = await db
    .select({ value: count() })
    .from(subscriptions)
    .where(eq(subscriptions.status, SUBSCRIPTION_STATUS.ACTIVE));

  const [{ value: activeJobCount }] = await db
    .select({ value: count() })
    .from(jobs)
    .where(eq(jobs.status, "running"));

  return (
    <Box>
      <Typography variant="h5" fontWeight={700} mb={3}>
        Admin Dashboard
      </Typography>

      <Grid container spacing={3}>
        <Grid size={{ xs: 12, md: 4 }}>
          <Paper sx={{ p: 3, textAlign: "center" }}>
            <Typography variant="h3" fontWeight={700}>
              {userCount}
            </Typography>
            <Typography color="text.secondary">Total Users</Typography>
          </Paper>
        </Grid>
        <Grid size={{ xs: 12, md: 4 }}>
          <Paper sx={{ p: 3, textAlign: "center" }}>
            <Typography variant="h3" fontWeight={700}>
              {activeSubCount}
            </Typography>
            <Typography color="text.secondary">Active Subscriptions</Typography>
          </Paper>
        </Grid>
        <Grid size={{ xs: 12, md: 4 }}>
          <Paper sx={{ p: 3, textAlign: "center" }}>
            <Typography variant="h3" fontWeight={700}>
              {activeJobCount}
            </Typography>
            <Typography color="text.secondary">Running Jobs</Typography>
          </Paper>
        </Grid>
      </Grid>
    </Box>
  );
}
