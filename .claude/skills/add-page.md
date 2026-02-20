# Add Page

Creates a new Next.js App Router page in the correct route group.

## Usage
```
/add-page <route-group> <page-name>
```

Route groups:
- `(landing)` — public marketing pages (no auth)
- `(auth)` — login, register, forgot-password (redirects if logged in)
- `(dashboard)` — authenticated user pages (requires session)
- `(admin)` — admin-only pages (requires role=admin)

## Template (Dashboard page)

```typescript
"use client";

import { Box, Typography, Paper, Button } from "@mui/material";

export default function MyPage() {
  return (
    <Box sx={{ p: 3 }}>
      <Typography variant="h4" sx={{ mb: 3 }}>Page Title</Typography>
      <Paper sx={{ p: 3 }}>
        {/* Content */}
      </Paper>
    </Box>
  );
}
```

## Template (Server page with data)

```typescript
import { getSession } from "@/lib/auth";
import { redirect } from "next/navigation";
import { db } from "@saas-app/db";

export default async function MyPage() {
  const { user } = await getSession();
  if (!user) redirect("/login");

  const data = await db.query.myTable.findMany({
    where: (t, { eq }) => eq(t.userId, user.id),
  });

  return <MyClientComponent initialData={data} />;
}
```

## Rules
- Use `"use client"` for interactive components with MUI
- Server components for initial data fetching
- Auth check in layouts, not individual pages
- Use MUI v6 components (Box, Typography, Paper, Button, etc.)
