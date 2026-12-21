import {
  Alert,
  Box,
  Button,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { useEffect, useState } from "react";
import { Link as RouterLink, useNavigate } from "react-router-dom";
import { getApiErrorMessage } from "../services/api";
import leadService from "../services/leads";
import ConfirmDialog from "./ConfirmDialog";

const emptyLead = {
  customerName: "",
  email: "",
  phone: "",
  vehicleInterest: "",
  message: "",
  assignedTo: "",
};

const NewLead = () => {
  const navigate = useNavigate();
  const [lead, setLead] = useState(emptyLead);
  const [salespeople, setSalespeople] = useState([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [confirmCreate, setConfirmCreate] = useState(false);

  useEffect(() => {
    leadService
      .getSalespeople()
      .then(setSalespeople)
      .catch((requestError) =>
        setError(
          getApiErrorMessage(requestError, "Could not load salespeople"),
        ),
      );
  }, []);

  const handleChange = ({ target }) =>
    setLead((previous) => ({ ...previous, [target.name]: target.value }));

  const submit = (event) => {
    event.preventDefault();
    setConfirmCreate(true);
  };

  const createLead = async () => {
    setSaving(true);
    setError("");

    try {
      const created = await leadService.create(lead);
      navigate(`/leads/${created.id}`);
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, "Could not create the lead"));
      setConfirmCreate(false);
    }
  };

  return (
    <>
      <Box component="form" onSubmit={submit}>
        <Button component={RouterLink} to="/" sx={{ my: 2 }}>
          Back to inbox
        </Button>
        <Typography variant="h4" component="h1" gutterBottom>
          New lead
        </Typography>
        <Typography color="text.secondary" sx={{ mb: 2 }}>
          Simulates a lead arriving from the dealership website.
        </Typography>
        <Stack spacing={2}>
        <TextField
          label="Customer name"
          name="customerName"
          value={lead.customerName}
          onChange={handleChange}
          required
        />
        <TextField
          label="Email"
          name="email"
          type="email"
          value={lead.email}
          onChange={handleChange}
        />
        <TextField
          label="Phone"
          name="phone"
          value={lead.phone}
          onChange={handleChange}
        />
        <TextField
          label="Vehicle of interest"
          name="vehicleInterest"
          value={lead.vehicleInterest}
          onChange={handleChange}
        />
        <TextField
          label="Message"
          name="message"
          value={lead.message}
          onChange={handleChange}
          multiline
          minRows={3}
        />
        <TextField
          select
          label="Assign to"
          name="assignedTo"
          value={lead.assignedTo}
          onChange={handleChange}
        >
          <MenuItem value="">Unassigned</MenuItem>
          {salespeople.map((person) => (
            <MenuItem key={person.id} value={person.id}>
              {person.name || person.username}
            </MenuItem>
          ))}
        </TextField>
        {error && <Alert severity="error">{error}</Alert>}
          <Button type="submit" variant="contained" disabled={saving}>
            {saving ? "Creating..." : "Create lead"}
          </Button>
        </Stack>
      </Box>
      <ConfirmDialog
        open={confirmCreate}
        title="Create this lead?"
        description={`Create the lead for ${lead.customerName || "this customer"} and save it to the inbox?`}
        confirmLabel={saving ? "Creating..." : "Create lead"}
        loading={saving}
        onCancel={() => setConfirmCreate(false)}
        onConfirm={createLead}
        onTransitionExited={() => setSaving(false)}
      />
    </>
  );
};

export default NewLead;
