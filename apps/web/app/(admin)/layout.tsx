import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import type { ReactNode } from "react";
import Box from "@mui/material/Box";
import AppBar from "@mui/material/AppBar";
import Toolbar from "@mui/material/Toolbar";
import Typography from "@mui/material/Typography";
import Button from "@mui/material/Button";
import NextLink from "next/link";
import LogoutButton from "@/components/LogoutButton";

export default async function AdminLayout({
  children,
}: {
  children: ReactNode;
}) {
  const { user } = await getSession();
  if (!user) redirect("/login");
  if (user.role !== "admin") redirect("/items");

  return (
    <Box sx={{ minHeight: "100vh", bgcolor: "background.default" }}>
      <AppBar
        position="static"
        elevation={0}
        sx={{ borderBottom: 1, borderColor: "divider", bgcolor: "#18181b" }}
      >
        <Toolbar>
          <Typography variant="h6" fontWeight={700} sx={{ flexGrow: 1 }}>
            Admin Panel
          </Typography>
          <Button component={NextLink} href="/admin" color="inherit" sx={{ mr: 1 }}>
            Dashboard
          </Button>
          <Button component={NextLink} href="/admin/users" color="inherit" sx={{ mr: 1 }}>
            Users
          </Button>
          <Button component={NextLink} href="/admin/jobs" color="inherit" sx={{ mr: 1 }}>
            Jobs
          </Button>
          <Button component={NextLink} href="/items" color="inherit" sx={{ mr: 2 }}>
            Back to App
          </Button>
          <LogoutButton />
        </Toolbar>
      </AppBar>
      <Box component="main" sx={{ p: 3 }}>
        {children}
      </Box>
    </Box>
  );
}
