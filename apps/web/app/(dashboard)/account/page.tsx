"use client";

import { useState, useEffect } from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Paper from "@mui/material/Paper";
import Chip from "@mui/material/Chip";

interface UserData {
  id: number;
  email: string;
  role: string;
  emailVerifiedAt: string | null;
}

export default function AccountPage() {
  const [user, setUser] = useState<UserData | null>(null);

  useEffect(() => {
    fetch("/api/me")
      .then((r) => r.json())
      .then((data) => setUser(data.user));
  }, []);

  if (!user) return null;

  return (
    <Box>
      <Typography variant="h5" fontWeight={700} mb={3}>
        Account Settings
      </Typography>

      <Paper sx={{ p: 3 }}>
        <Typography variant="body1" mb={1}>
          <strong>Email:</strong> {user.email}
        </Typography>
        <Typography variant="body1" mb={1}>
          <strong>Role:</strong> {user.role}
        </Typography>
        <Typography variant="body1">
          <strong>Email verified:</strong>{" "}
          {user.emailVerifiedAt ? (
            <Chip label="Verified" color="success" size="small" />
          ) : (
            <Chip label="Not verified" color="warning" size="small" />
          )}
        </Typography>
      </Paper>
    </Box>
  );
}
