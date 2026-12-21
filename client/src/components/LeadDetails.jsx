import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Divider,
  List,
  ListItem,
  ListItemText,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { useEffect, useState } from "react";
import { Link as RouterLink, useParams } from "react-router-dom";
import { getApiErrorMessage } from "../services/api";
import leadService from "../services/leads";
import ConfirmDialog from "./ConfirmDialog";

const describeActivity = (activity) => {
  const person =
    activity.createdBy?.name || activity.createdBy?.username || "Salesperson";
  return `${new Date(activity.createdAt).toLocaleString()} by ${person}`;
};

const LeadDetails = ({ user }) => {
  const { id } = useParams();
  const isManager = user?.role === "manager";
  const [lead, setLead] = useState(null);
  const [note, setNote] = useState("");
  const [selectedStatus, setSelectedStatus] = useState("");
  const [salespeople, setSalespeople] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [pendingAction, setPendingAction] = useState(null);

  useEffect(() => {
    let active = true;

    leadService
      .getById(id)
      .then((data) => {
        if (active) setLead(data);
      })
      .catch((requestError) => {
        if (active) {
          setError(
            getApiErrorMessage(requestError, "Could not load this lead"),
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id]);

  useEffect(() => {
    if (!isManager || !lead || lead.status === "closed") return;
    leadService
      .getSalespeople()
      .then(setSalespeople)
      .catch((requestError) =>
        setError(
          getApiErrorMessage(requestError, "Could not load salespeople"),
        ),
      );
  }, [isManager, lead]);

  const targetStatus = selectedStatus || lead?.status;
  const transition = lead?.allowedTransitions?.find(
    (option) => option.status === targetStatus,
  );
  // Staying on the current stage logs a plain follow-up, which always needs a note.
  const noteRequired = transition ? transition.noteRequired : true;

  const submitActivity = (event) => {
    event.preventDefault();
    const trimmedNote = note.trim();
    if (noteRequired && !trimmedNote) {
      setError(
        transition
          ? `A note is required when moving a lead to ${targetStatus}`
          : "Activity note is required",
      );
      return;
    }

    setPendingAction({
      type: "activity",
      note: trimmedNote,
      status: targetStatus,
      title: transition
        ? `Move lead to ${targetStatus}?`
        : "Log this activity?",
      description: transition
        ? `This will move ${lead.customerName} from ${lead.status} to ${targetStatus}.`
        : `Add this follow-up to ${lead.customerName}'s activity history?`,
      confirmLabel: transition ? `Move to ${targetStatus}` : "Log activity",
    });
    setConfirmOpen(true);
  };

  const changeAssignee = ({ target }) => {
    const salesperson = salespeople.find(
      (person) => person.id === target.value,
    );
    setPendingAction({
      type: "assignee",
      assignedTo: target.value,
      title: "Change assignment?",
      description: target.value
        ? `Assign ${lead.customerName} to ${salesperson?.name || salesperson?.username || "this salesperson"}?`
        : `Remove the current assignment from ${lead.customerName}?`,
      confirmLabel: "Change assignment",
    });
    setConfirmOpen(true);
  };

  const confirmAction = async () => {
    if (!pendingAction) return;

    setSaving(true);
    setError("");
    try {
      if (pendingAction.type === "assignee") {
        setLead(await leadService.assign(id, pendingAction.assignedTo));
      } else {
        const updatedLead = await leadService.addActivity(id, {
          note: pendingAction.note,
          status: pendingAction.status,
        });
        setLead(updatedLead);
        setNote("");
        setSelectedStatus("");
      }
    } catch (requestError) {
      setError(
        getApiErrorMessage(
          requestError,
          pendingAction.type === "assignee"
            ? "Could not assign the lead"
            : "Could not save the activity",
        ),
      );
    } finally {
      setConfirmOpen(false);
    }
  };

  if (loading) {
    return <CircularProgress aria-label="Loading lead" sx={{ my: 2 }} />;
  }

  if (!lead) {
    return <Alert severity="error">{error || "Lead not found"}</Alert>;
  }

  const activities = [...(lead.activities ?? [])].sort(
    (first, second) => new Date(first.createdAt) - new Date(second.createdAt),
  );

  return (
    <>
      <Box>
        <Button component={RouterLink} to="/" sx={{ my: 2 }}>
          Back to inbox
        </Button>
        <Typography variant="h4" component="h1" gutterBottom>
          {lead.customerName}
        </Typography>
        <Card variant="outlined" sx={{ mb: 3 }}>
          <CardContent>
            <Stack spacing={1}>
              <Typography sx={{ pb: 0.5 }}>
                <strong>Status:</strong>{" "}
                <Chip component="span" label={lead.status} size="small" />
              </Typography>
              {isManager && lead.status !== "closed" ? (
                <TextField
                  select
                  size="small"
                  label="Assigned to"
                  value={lead.assignedTo?.id ?? ""}
                  onChange={changeAssignee}
                >
                  <MenuItem value="">Unassigned</MenuItem>
                  {salespeople.map((person) => (
                    <MenuItem key={person.id} value={person.id}>
                      {person.name || person.username}
                    </MenuItem>
                  ))}
                </TextField>
              ) : isManager ? (
                <Typography>
                  <strong>Assigned to:</strong>{" "}
                  {lead.assignedTo?.name ||
                    lead.assignedTo?.username ||
                    "Unassigned"}
                </Typography>
              ) : null}
              <Typography>
                <strong>Vehicle:</strong>{" "}
                {lead.vehicleInterest || "Not specified"}
              </Typography>
              <Typography>
                <strong>Email:</strong> {lead.email || "Not provided"}
              </Typography>
              <Typography>
                <strong>Phone:</strong> {lead.phone || "Not provided"}
              </Typography>
              <Typography>
                <strong>Source:</strong> {lead.source}
              </Typography>
              <Typography>
                <strong>Received:</strong>{" "}
                {new Date(lead.receivedAt).toLocaleString()}
              </Typography>
              <Typography sx={{ whiteSpace: "pre-wrap" }}>
                <strong>Message:</strong> {lead.message || "No message"}
              </Typography>
            </Stack>
          </CardContent>
        </Card>

        <Typography variant="h5" component="h2" gutterBottom>
          Follow-up activity
        </Typography>
        {activities.length === 0 ? (
          <Alert severity="info" sx={{ mb: 2 }}>
            No follow-up activity has been logged.
          </Alert>
        ) : (
          <List sx={{ mb: 2 }}>
            {activities.map((activity) => (
              <Box key={activity.id}>
                <ListItem alignItems="flex-start">
                  <ListItemText
                    primary={
                      <>
                        {activity.toStatus && (
                          <Chip
                            component="span"
                            label={`${activity.fromStatus} → ${activity.toStatus}`}
                            size="small"
                            color="primary"
                            variant="outlined"
                            sx={{ mr: 1, mb: 0.5 }}
                          />
                        )}
                        {activity.note}
                      </>
                    }
                    secondary={describeActivity(activity)}
                  />
                </ListItem>
                <Divider component="li" />
              </Box>
            ))}
          </List>
        )}

        {isManager || lead.status === "closed" ? (
          error && <Alert severity="error">{error}</Alert>
        ) : (
          <Box component="form" onSubmit={submitActivity}>
            <Stack spacing={2}>
              <TextField
                select
                id="activity-status"
                label="Stage"
                value={targetStatus}
                onChange={({ target }) => setSelectedStatus(target.value)}
                disabled={lead.allowedTransitions.length === 0}
              >
                <MenuItem value={lead.status}>{lead.status} (current)</MenuItem>
                {lead.allowedTransitions.map((option) => (
                  <MenuItem key={option.status} value={option.status}>
                    {option.status}
                  </MenuItem>
                ))}
              </TextField>
              <TextField
                id="activity-note"
                label={noteRequired ? "Note (required)" : "Note (optional)"}
                placeholder="For example, Called customer"
                value={note}
                onChange={({ target }) => setNote(target.value)}
                multiline
                minRows={3}
                fullWidth
                required={noteRequired}
                slotProps={{
                  htmlInput: {
                    maxLength: 1000,
                  },
                }}
              />
              {error && <Alert severity="error">{error}</Alert>}
              <Box>
                <Button type="submit" variant="contained" disabled={saving}>
                  {saving
                    ? "Saving..."
                    : transition
                      ? `Move to ${targetStatus}`
                      : "Log activity"}
                </Button>
              </Box>
            </Stack>
          </Box>
        )}
      </Box>
      <ConfirmDialog
        open={confirmOpen}
        title={pendingAction?.title ?? ""}
        description={pendingAction?.description ?? ""}
        confirmLabel={
          saving ? "Saving..." : (pendingAction?.confirmLabel ?? "Confirm")
        }
        loading={saving}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={confirmAction}
        onTransitionExited={() => {
          setSaving(false);
          setPendingAction(null);
        }}
      />
    </>
  );
};

export default LeadDetails;
