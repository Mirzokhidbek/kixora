import { useState } from "react";
import { Card, Typography, Grid, TextField, Button } from "@mui/material";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import SupportService from "../../services/SupportService";
import { sweetErrorAlert, sweetTopSuccessAlert } from "../../../lib/sweetAlert";

export function HelpContact() {
  const [name, setName] = useState("");
  const [contact, setContact] = useState("");
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);

  const handleSubmit = async () => {
    if (!name.trim() || !contact.trim() || message.trim().length < 10) {
      void sweetErrorAlert("Please fill out all fields (message at least 10 characters).");
      return;
    }
    setSending(true);
    try {
      await new SupportService().sendMessage({ name: name.trim(), contact: contact.trim(), message: message.trim() });
      setName("");
      setContact("");
      setMessage("");
      void sweetTopSuccessAlert("Thank you! Your message was received.", 3200);
    } catch (err: any) {
      void sweetErrorAlert(err?.response?.data?.message || "Sending failed. Please try again.");
    } finally {
      setSending(false);
    }
  };

  return (
    <Card sx={{ p: { xs: 3, md: 5 }, borderRadius: 4, bgcolor: "#f9fafb", border: "1px solid #e5e7eb", boxShadow: "none" }}>
      <Typography variant="h5" sx={{ fontWeight: 900, mb: 0.5, color: "#000000" }}>
        Have a Specific Question?
      </Typography>
      <Typography variant="body2" sx={{ color: "#6b7280", mb: 3 }}>
        Send a direct message to our customer care and footwear specialists.
      </Typography>

      <Grid container spacing={2.5}>
        <Grid size={{ xs: 12, sm: 6 }}>
          <TextField
            fullWidth
            label="Your Name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            size="small"
            sx={{ bgcolor: "#fff", "& .MuiOutlinedInput-root": { borderRadius: 2.5 } }}
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6 }}>
          <TextField
            fullWidth
            label="Your Email or Phone"
            value={contact}
            onChange={(e) => setContact(e.target.value)}
            size="small"
            sx={{ bgcolor: "#fff", "& .MuiOutlinedInput-root": { borderRadius: 2.5 } }}
          />
        </Grid>
        <Grid size={{ xs: 12 }}>
          <TextField
            fullWidth
            multiline
            rows={3}
            label="Your Message or Size Inquiry"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            sx={{ bgcolor: "#fff", "& .MuiOutlinedInput-root": { borderRadius: 2.5 } }}
          />
        </Grid>
        <Grid size={{ xs: 12 }}>
          <Button
            variant="contained"
            endIcon={<ArrowForwardIcon />}
            onClick={handleSubmit}
            disabled={sending}
            sx={{
              py: 1.2,
              px: 4,
              borderRadius: 9999,
              fontWeight: 800,
              fontSize: "0.9rem",
              bgcolor: "#000000",
              color: "#ffffff",
              textTransform: "none",
              boxShadow: "none",
              "&:hover": { bgcolor: "#262626" },
            }}
          >
            Send Inquiry
          </Button>
        </Grid>
      </Grid>
    </Card>
  );
}
