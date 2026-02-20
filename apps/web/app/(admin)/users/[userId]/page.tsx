import { notFound } from "next/navigation";
import { db, users, subscriptions, plans, items, jobs } from "@saas-app/db";
import { eq, and, count } from "drizzle-orm";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Paper from "@mui/material/Paper";
import Chip from "@mui/material/Chip";
import Button from "@mui/material/Button";
import NextLink from "next/link";

interface Props {
  params: Promise<{ userId: string }>;
}

export default async function AdminUserDetailPage({ params }: Props) {
  const { userId } = await params;
  const id = parseInt(userId);
  if (isNaN(id)) notFound();

  const [user] = await db.select().from(users).where(eq(users.id, id)).limit(1);
  if (!user) notFound();

  const userSubs = await db
    .select({
      planName: plans.name,
      status: subscriptions.status,
      createdAt: subscriptions.createdAt,
    })
    .from(subscriptions)
    .innerJoin(plans, eq(subscriptions.planId, plans.id))
    .where(eq(subscriptions.userId, id));

  const [{ value: itemCount }] = await db
    .select({ value: count() })
    .from(items)
    .where(eq(items.userId, id));

  const [{ value: jobCount }] = await db
    .select({ value: count() })
    .from(jobs)
    .where(eq(jobs.userId, id));

  return (
    <Box>
      <Button component={NextLink} href="/admin/users" sx={{ mb: 2 }}>
        Back to Users
      </Button>

      <Typography variant="h5" fontWeight={700} mb={3}>
        User: {user.email}
      </Typography>

      <Paper sx={{ p: 3, mb: 3 }}>
        <Typography mb={1}>
          <strong>ID:</strong> {user.id}
        </Typography>
        <Typography mb={1}>
          <strong>Role:</strong>{" "}
          <Chip
            label={user.role}
            color={user.role === "admin" ? "error" : "default"}
            size="small"
          />
        </Typography>
        <Typography mb={1}>
          <strong>Email verified:</strong>{" "}
          {user.emailVerifiedAt ? "Yes" : "No"}
        </Typography>
        <Typography mb={1}>
          <strong>Items:</strong> {itemCount}
        </Typography>
        <Typography mb={1}>
          <strong>Jobs:</strong> {jobCount}
        </Typography>
        <Typography>
          <strong>Created:</strong>{" "}
          {user.createdAt ? new Date(user.createdAt).toLocaleString() : "-"}
        </Typography>
      </Paper>

      <Typography variant="h6" fontWeight={700} mb={2}>
        Subscriptions
      </Typography>
      <Paper sx={{ p: 3 }}>
        {userSubs.length === 0 ? (
          <Typography color="text.secondary">No subscriptions</Typography>
        ) : (
          userSubs.map((sub, i) => (
            <Box key={i} sx={{ mb: 1 }}>
              <Chip label={sub.planName} size="small" sx={{ mr: 1 }} />
              <Chip
                label={sub.status}
                color={sub.status === "active" ? "success" : "default"}
                size="small"
              />
            </Box>
          ))
        )}
      </Paper>
    </Box>
  );
}
