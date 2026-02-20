import { db, jobs, users } from "@saas-app/db";
import { eq } from "drizzle-orm";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Paper from "@mui/material/Paper";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import Chip from "@mui/material/Chip";

const statusColor: Record<string, "default" | "warning" | "success" | "error" | "info"> = {
  pending: "default",
  running: "info",
  completed: "success",
  failed: "error",
  cancelled: "warning",
};

export default async function AdminJobsPage() {
  const allJobs = await db
    .select({
      id: jobs.id,
      jobType: jobs.jobType,
      status: jobs.status,
      userEmail: users.email,
      startedAt: jobs.startedAt,
      finishedAt: jobs.finishedAt,
      createdAt: jobs.createdAt,
    })
    .from(jobs)
    .innerJoin(users, eq(jobs.userId, users.id))
    .orderBy(jobs.createdAt);

  return (
    <Box>
      <Typography variant="h5" fontWeight={700} mb={3}>
        Jobs
      </Typography>

      <TableContainer component={Paper}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>ID</TableCell>
              <TableCell>Type</TableCell>
              <TableCell>Status</TableCell>
              <TableCell>User</TableCell>
              <TableCell>Started</TableCell>
              <TableCell>Finished</TableCell>
              <TableCell>Created</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {allJobs.map((job) => (
              <TableRow key={job.id}>
                <TableCell>{job.id}</TableCell>
                <TableCell>{job.jobType}</TableCell>
                <TableCell>
                  <Chip
                    label={job.status}
                    color={statusColor[job.status] ?? "default"}
                    size="small"
                  />
                </TableCell>
                <TableCell>{job.userEmail}</TableCell>
                <TableCell>
                  {job.startedAt ? new Date(job.startedAt).toLocaleString() : "-"}
                </TableCell>
                <TableCell>
                  {job.finishedAt ? new Date(job.finishedAt).toLocaleString() : "-"}
                </TableCell>
                <TableCell>
                  {job.createdAt ? new Date(job.createdAt).toLocaleString() : "-"}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
    </Box>
  );
}
