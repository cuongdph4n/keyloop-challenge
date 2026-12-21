import {
  Alert,
  Box,
  Button,
  Card,
  CardActionArea,
  CardContent,
  Chip,
  CircularProgress,
  Stack,
  Typography,
} from "@mui/material";
import { useEffect, useState } from "react";
import { Link as RouterLink } from "react-router-dom";
import { getApiErrorMessage } from "../services/api";
import leadService from "../services/leads";

const LeadInbox = ({ user }) => {
  const [leads, setLeads] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    leadService
      .getAll()
      .then((data) => {
        if (active) setLeads(data);
      })
      .catch((requestError) => {
        if (active) {
          setError(getApiErrorMessage(requestError, "Could not load leads"));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return <CircularProgress aria-label="Loading leads" sx={{ my: 2 }} />;
  }

  if (error) {
    return <Alert severity="error">{error}</Alert>;
  }

  return (
    <Box component="section" aria-labelledby="lead-inbox-title" sx={{ my: 2 }}>
      <Stack
        direction="row"
        sx={{ mb: 1, justifyContent: "space-between", alignItems: "center" }}
      >
        <Typography id="lead-inbox-title" variant="h4" component="h1">
          Lead inbox
        </Typography>
        {user?.role === "manager" && (
          <Button component={RouterLink} to="/leads/new" variant="contained">
            New lead
          </Button>
        )}
      </Stack>
      {leads.length === 0 ? (
        <Alert severity="info">There are no incoming leads.</Alert>
      ) : (
        <Stack spacing={2}>
          {leads.map((lead) => (
            <Card key={lead.id} variant="outlined">
              <CardActionArea
                component={RouterLink}
                to={`/leads/${lead.id}`}
                aria-label={`View ${lead.customerName}'s lead`}
              >
                <CardContent>
                  <Stack
                    direction={{ xs: "column", sm: "row" }}
                    spacing={{ xs: 2, sm: 1 }}
                    useFlexGap
                    sx={{
                      justifyContent: "space-between",
                    }}
                  >
                    <Box>
                      <Typography variant="h6">{lead.customerName}</Typography>
                      <Typography color="text.secondary">
                        {lead.vehicleInterest || "Vehicle not specified"}
                      </Typography>
                      <Typography variant="body2" color="text.secondary">
                        {lead.email || lead.phone || "No contact details"}
                      </Typography>
                      {user?.role === "manager" && (
                        <Typography variant="body2" color="text.secondary">
                          Assigned to:{" "}
                          {lead.assignedTo
                            ? lead.assignedTo.name || lead.assignedTo.username
                            : "Unassigned"}
                        </Typography>
                      )}
                    </Box>
                    <Box sx={{ textAlign: { sm: "right" } }}>
                      <Chip
                        label={lead.status || "new"}
                        color="primary"
                        size="small"
                      />
                      <Typography
                        variant="body2"
                        color="text.secondary"
                        sx={{ mt: 1 }}
                      >
                        {new Date(lead.receivedAt).toLocaleString()}
                      </Typography>
                    </Box>
                  </Stack>
                </CardContent>
              </CardActionArea>
            </Card>
          ))}
        </Stack>
      )}
    </Box>
  );
};

export default LeadInbox;
