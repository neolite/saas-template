# Add API Route

Creates a new Next.js API route with proper auth, validation, and error handling.

## Usage
```
/add-api-route <path> [auth-level]
```

- `path` — Route path under `apps/web/app/api/`, e.g. `billing/usage`
- `auth-level` — `public` | `auth` (default) | `admin` | `plan`

## Template

```typescript
import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth"; // or requireAdmin, requirePlan
import { db } from "@saas-app/db";
import { z } from "zod";

export async function GET(request: NextRequest) {
  try {
    const { user } = await requireAuth();
    // ...
    return NextResponse.json({ data });
  } catch (e) {
    if (e instanceof Response) return e;
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
```

## Rules
- Always catch `Response` throws from `requireAuth/requireAdmin/requirePlan`
- Validate input with Zod schemas
- Use `.returning()` for PostgreSQL inserts
- Stripe webhook route uses `request.text()` for raw body
- Return proper HTTP status codes
