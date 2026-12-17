import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  CircularProgress,
  Divider,
  List,
  ListItem,
  ListItemText,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { useEffect, useState } from "react";
import { Link as RouterLink, useParams } from "react-router-dom";
import leadService from "../services/leads";

const LeadDetails = () => {
  const { id } = useParams();
  const [lead, setLead] = useState(null);
  const [note, setNote] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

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
            requestError.response?.data?.error ?? "Could not load this lead",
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

  const submitActivity = async (event) => {
    event.preventDefault();
    const trimmedNote = note.trim();
    if (!trimmedNote) {
      setError("Activity note is required");
      return;
    }

    setSaving(true);
    setError("");
    try {
      const updatedLead = await leadService.addActivity(id, trimmedNote);
      setLead(updatedLead);
      setNote("");
    } catch (requestError) {
      setError(
        requestError.response?.data?.error ?? "Could not save the activity",
      );
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <CircularProgress aria-label="Loading lead" />;
  }

  if (!lead) {
    return <Alert severity="error">{error || "Lead not found"}</Alert>;
  }

  const activities = [...(lead.activities ?? [])].sort(
    (first, second) =>
      new Date(first.createdAt) - new Date(second.createdAt),
  );

  return (
    <Box>
      <Button component={RouterLink} to="/" sx={{ mb: 2 }}>
        Back to inbox
      </Button>
      <Typography variant="h4" component="h1" gutterBottom>
        {lead.customerName}
      </Typography>
      <Card variant="outlined" sx={{ mb: 3 }}>
        <CardContent>
          <Stack spacing={1}>
            <Typography>
              <strong>Status:</strong> {lead.status}
            </Typography>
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
                  primary={activity.note}
                  secondary={`${new Date(activity.createdAt).toLocaleString()} by ${
                    activity.createdBy?.name ||
                    activity.createdBy?.username ||
                    "Salesperson"
                  }`}
                />
              </ListItem>
              <Divider component="li" />
            </Box>
          ))}
        </List>
      )}

      <Box component="form" onSubmit={submitActivity}>
        <TextField
          id="activity-note"
          label="New follow-up activity"
          placeholder="For example, Called customer"
          value={note}
          onChange={({ target }) => setNote(target.value)}
          multiline
          minRows={3}
          fullWidth
          required
          inputProps={{ maxLength: 1000 }}
        />
        {error && (
          <Alert severity="error" sx={{ mt: 1 }}>
            {error}
          </Alert>
        )}
        <Button type="submit" variant="contained" disabled={saving} sx={{ mt: 2 }}>
          {saving ? "Saving..." : "Log activity"}
        </Button>
      </Box>
    </Box>
  );
};

export default LeadDetails;
