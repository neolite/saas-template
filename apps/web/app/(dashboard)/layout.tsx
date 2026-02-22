import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { db, subscriptions, plans } from "@saas-app/db";
import { eq, and } from "drizzle-orm";
import { SUBSCRIPTION_STATUS } from "@saas-app/shared";
import type { ReactNode } from "react";
import AppBar from "@mui/material/AppBar";
import Toolbar from "@mui/material/Toolbar";
import Typography from "@mui/material/Typography";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import NextLink from "next/link";
import LogoutButton from "@/components/LogoutButton";
import SubscriptionBadge from "@/components/SubscriptionBadge";
import { billingEnabled } from "@/lib/billing";

export default async function DashboardLayout({
  children,
}: {
  children: ReactNode;
}) {
  const { user } = await getSession();
  if (!user) redirect("/login");

  const [sub] = await db
    .select({ planName: plans.name, status: subscriptions.status })
    .from(subscriptions)
    .innerJoin(plans, eq(subscriptions.planId, plans.id))
    .where(
      and(
        eq(subscriptions.userId, user.id),
        eq(subscriptions.status, SUBSCRIPTION_STATUS.ACTIVE)
      )
    )
    .limit(1);

  return (
    <Box sx={{ minHeight: "100vh", bgcolor: "background.default" }}>
      <AppBar position="static" elevation={0} sx={{ borderBottom: 1, borderColor: "divider" }}>
        <Toolbar>
          <Typography variant="h6" fontWeight={700} sx={{ flexGrow: 1 }}>
            SaaS App
          </Typography>
          <Button component={NextLink} href="/items" color="inherit" sx={{ mr: 1 }}>
            Items
          </Button>
          <Button component={NextLink} href="/emails" color="inherit" sx={{ mr: 1 }}>
            Emails
          </Button>
          {billingEnabled && (
            <Button component={NextLink} href="/billing" color="inherit" sx={{ mr: 1 }}>
              Billing
            </Button>
          )}
          <Button component={NextLink} href="/account" color="inherit" sx={{ mr: 1 }}>
            Account
          </Button>
          {user.role === "admin" && (
            <Button component={NextLink} href="/admin" color="inherit" sx={{ mr: 1 }}>
              Admin
            </Button>
          )}
          {sub && (
            <Box sx={{ mr: 2 }}>
              <SubscriptionBadge planName={sub.planName} status={sub.status} />
            </Box>
          )}
          <Typography variant="body2" color="text.secondary" sx={{ mr: 2 }}>
            {user.email}
          </Typography>
          <LogoutButton />
        </Toolbar>
      </AppBar>
      <Box component="main" sx={{ p: 3 }}>
        {children}
      </Box>
    </Box>
  );
}
