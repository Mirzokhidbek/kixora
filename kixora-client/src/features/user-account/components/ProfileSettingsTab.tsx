import {
  Box,
  Button,
  CircularProgress,
  Divider,
  Grid,
  TextField,
  Typography,
} from "@mui/material";
import LocalShippingOutlinedIcon from "@mui/icons-material/LocalShippingOutlined";
import AssignmentReturnOutlinedIcon from "@mui/icons-material/AssignmentReturnOutlined";
import type { Member } from "../../../lib/types/member";
import type { ProfileFormState } from "../types";

interface ProfileSettingsTabProps {
  member: Member;
  form: ProfileFormState;
  onChange: (next: ProfileFormState) => void;
  saving: boolean;
  onSave: () => void;
  freeDeliveryThreshold: number;
  deliveryFee: number;
  returnDays: number;
}

const inputSx = {
  "& .MuiOutlinedInput-root": {
    borderRadius: "12px",
    bgcolor: "#FFFFFF",
    fontSize: "0.9rem",
    "& fieldset": { borderColor: "rgba(20, 20, 19, 0.14)" },
    "&:hover fieldset": { borderColor: "rgba(20, 20, 19, 0.3)" },
    "&.Mui-focused fieldset": { borderColor: "#141413", borderWidth: "1.5px" },
  },
  "& .MuiInputLabel-root.MuiInputLabel-shrink": {
    bgcolor: "#FFFFFF",
    px: 0.5,
  },
};

export function ProfileSettingsTab({
  member,
  form,
  onChange,
  saving,
  onSave,
  freeDeliveryThreshold,
  deliveryFee,
  returnDays,
}: ProfileSettingsTabProps) {
  return (
    <Box
      sx={{
        bgcolor: "#FFFFFF",
        border: "1px solid rgba(20, 20, 19, 0.07)",
        borderRadius: "22px",
        p: { xs: 2.5, sm: 3.5 },
        boxShadow: "0 2px 12px rgba(20, 20, 19, 0.025)",
      }}
    >
      <Box sx={{ mb: 3 }}>
        <Typography
          variant="overline"
          sx={{ color: "#6F6D66", fontWeight: 700, letterSpacing: "0.1em", fontSize: "0.7rem" }}
        >
          Identity &amp; Shipping
        </Typography>
        <Typography
          variant="h5"
          sx={{ fontFamily: '"Outfit", sans-serif', fontWeight: 700, color: "#141413", mt: 0.25 }}
        >
          Profile &amp; Delivery Settings
        </Typography>
        <Typography variant="body2" sx={{ color: "#6F6D66", mt: 0.5 }}>
          Keep your recipient details and courier instructions ready for faster drop checkout.
        </Typography>
      </Box>

      <Grid container spacing={2.25}>
        <Grid size={{ xs: 12, sm: 6 }}>
          <TextField
            fullWidth
            label="Full Name / Nickname"
            value={form.memberNick}
            onChange={(e) => onChange({ ...form, memberNick: e.target.value })}
            size="small"
            sx={inputSx}
          />
        </Grid>

        <Grid size={{ xs: 12, sm: 6 }}>
          <TextField
            fullWidth
            label="Phone Number"
            placeholder="+998 90 123 45 67"
            value={form.memberPhone}
            onChange={(e) => onChange({ ...form, memberPhone: e.target.value })}
            size="small"
            sx={inputSx}
          />
        </Grid>

        <Grid size={{ xs: 12 }}>
          <TextField
            fullWidth
            label="Email Address"
            value={member.memberEmail || "Not connected"}
            disabled
            size="small"
            helperText="Primary email identity is tied to account login."
            sx={inputSx}
          />
        </Grid>

        <Grid size={{ xs: 12 }}>
          <TextField
            fullWidth
            label="Default Delivery Address"
            placeholder="e.g. Amir Timur Street 45, Apt 12, Tashkent"
            value={form.memberAddress}
            onChange={(e) => onChange({ ...form, memberAddress: e.target.value })}
            size="small"
            sx={inputSx}
          />
        </Grid>

        <Grid size={{ xs: 12 }}>
          <TextField
            fullWidth
            label="Fit & Concierge Notes"
            placeholder="e.g. Slight wide toe box fit, leave parcel with building concierge..."
            value={form.memberDesc}
            onChange={(e) => onChange({ ...form, memberDesc: e.target.value })}
            size="small"
            multiline
            rows={3}
            sx={inputSx}
          />
        </Grid>
      </Grid>

      <Divider sx={{ my: 3, borderColor: "rgba(20, 20, 19, 0.08)" }} />

      {/* Store Concierge Perks from SSOT */}
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" },
          gap: 1.5,
          mb: 3,
        }}
      >
        <Box
          sx={{
            p: 1.8,
            borderRadius: "16px",
            bgcolor: "#F3F2EE",
            display: "flex",
            alignItems: "center",
            gap: 1.5,
          }}
        >
          <Box
            sx={{
              width: 38,
              height: 38,
              borderRadius: "12px",
              bgcolor: "#FFFFFF",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
            }}
          >
            <LocalShippingOutlinedIcon sx={{ fontSize: 19, color: "#141413" }} />
          </Box>
          <Box>
            <Typography variant="caption" sx={{ fontWeight: 700, color: "#141413", display: "block" }}>
              Express Courier Shipping
            </Typography>
            <Typography variant="caption" sx={{ color: "#6F6D66" }}>
              Free over ${freeDeliveryThreshold} (${deliveryFee} flat below)
            </Typography>
          </Box>
        </Box>

        <Box
          sx={{
            p: 1.8,
            borderRadius: "16px",
            bgcolor: "#F3F2EE",
            display: "flex",
            alignItems: "center",
            gap: 1.5,
          }}
        >
          <Box
            sx={{
              width: 38,
              height: 38,
              borderRadius: "12px",
              bgcolor: "#FFFFFF",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
            }}
          >
            <AssignmentReturnOutlinedIcon sx={{ fontSize: 19, color: "#141413" }} />
          </Box>
          <Box>
            <Typography variant="caption" sx={{ fontWeight: 700, color: "#141413", display: "block" }}>
              Size Exchange Guarantee
            </Typography>
            <Typography variant="caption" sx={{ color: "#6F6D66" }}>
              {returnDays}-day returns on unworn boxed pairs
            </Typography>
          </Box>
        </Box>
      </Box>

      <Box sx={{ display: "flex", justifyContent: "flex-end" }}>
        <Button
          variant="contained"
          disabled={saving}
          onClick={onSave}
          sx={{
            borderRadius: "9999px",
            px: 3.6,
            py: 1.1,
            bgcolor: "#141413",
            color: "#FFFFFF",
            fontWeight: 700,
            textTransform: "none",
            boxShadow: "none",
            "&:hover": { bgcolor: "#F0522A", boxShadow: "0 6px 16px rgba(240,82,42,0.28)" },
          }}
        >
          {saving ? <CircularProgress size={18} sx={{ color: "#FFFFFF" }} /> : "Save Profile"}
        </Button>
      </Box>
    </Box>
  );
}
