import { useState } from "react";
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Divider,
  IconButton,
  InputAdornment,
  TextField,
  Typography,
} from "@mui/material";
import VisibilityOutlinedIcon from "@mui/icons-material/VisibilityOutlined";
import VisibilityOffOutlinedIcon from "@mui/icons-material/VisibilityOffOutlined";
import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutlineOutlined";
import RadioButtonUncheckedIcon from "@mui/icons-material/RadioButtonUnchecked";
import type { Member } from "../../../lib/types/member";

interface SecurityTabProps {
  member: Member;
  changing: boolean;
  onChangePassword: (currentPassword: string | undefined, newPassword: string) => Promise<boolean>;
}

const inputSx = {
  "& .MuiOutlinedInput-root": {
    borderRadius: "12px",
    bgcolor: "#FFFFFF",
    "& fieldset": { borderColor: "rgba(20, 20, 19, 0.14)" },
    "&:hover fieldset": { borderColor: "rgba(20, 20, 19, 0.3)" },
    "&.Mui-focused fieldset": { borderColor: "#141413", borderWidth: "1.5px" },
  },
  "& .MuiInputLabel-root.MuiInputLabel-shrink": {
    bgcolor: "#FFFFFF",
    px: 0.5,
  },
};

export function SecurityTab({ member, changing, onChangePassword }: SecurityTabProps) {
  const hasLocalPassword = member.hasPassword !== false;

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [formError, setFormError] = useState("");

  const hasMinLen = newPassword.length >= 8;
  const hasLetterAndDigit = /[a-zA-Z]/.test(newPassword) && /\d/.test(newPassword);
  const matchesConfirm = newPassword.length > 0 && newPassword === confirmPassword;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError("");

    if (hasLocalPassword && !currentPassword) {
      setFormError("Please enter your current password.");
      return;
    }
    if (!hasMinLen || !hasLetterAndDigit) {
      setFormError("New password must be at least 8 characters and include a letter and number.");
      return;
    }
    if (!matchesConfirm) {
      setFormError("New password confirmation does not match.");
      return;
    }

    const ok = await onChangePassword(hasLocalPassword ? currentPassword : undefined, newPassword);
    if (ok) {
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    }
  };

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
          Account Protection
        </Typography>
        <Typography
          variant="h5"
          sx={{ fontFamily: '"Outfit", sans-serif', fontWeight: 700, color: "#141413", mt: 0.25 }}
        >
          Security &amp; Sign-In Methods
        </Typography>
        <Typography variant="body2" sx={{ color: "#6F6D66", mt: 0.5 }}>
          Manage your password and session protection. Updating your password invalidates older device tokens.
        </Typography>
      </Box>

      {/* Connected Methods Overview */}
      <Box
        sx={{
          p: 2.2,
          borderRadius: "16px",
          bgcolor: "#F3F2EE",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 1.5,
          mb: 3,
        }}
      >
        <Box>
          <Typography variant="subtitle2" sx={{ fontWeight: 700, color: "#141413" }}>
            Authentication Status
          </Typography>
          <Typography variant="caption" sx={{ color: "#6F6D66" }}>
            {hasLocalPassword
              ? "Email & password login active"
              : "Google OAuth active — no local password set yet"}
            {member.googleId ? " · Google account connected" : ""}
          </Typography>
        </Box>
        <Chip
          size="small"
          label={hasLocalPassword ? "Password Active" : "Google-Only Sign-In"}
          sx={{
            fontWeight: 700,
            bgcolor: "#141413",
            color: "#FFFFFF",
            borderRadius: "9999px",
            px: 0.8,
          }}
        />
      </Box>

      {!hasLocalPassword && (
        <Alert severity="info" sx={{ mb: 2.5, borderRadius: "14px" }}>
          You signed up with Google. You may set a local password below if you also want to sign in with your email address.
        </Alert>
      )}

      {formError && (
        <Alert severity="error" sx={{ mb: 2.5, borderRadius: "14px" }}>
          {formError}
        </Alert>
      )}

      <Box component="form" onSubmit={handleSubmit} sx={{ maxWidth: 460, display: "flex", flexDirection: "column", gap: 2 }}>
        {hasLocalPassword && (
          <TextField
            fullWidth
            size="small"
            type={showCurrent ? "text" : "password"}
            label="Current Password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            autoComplete="current-password"
            slotProps={{
              input: {
                endAdornment: (
                  <InputAdornment position="end">
                    <IconButton
                      size="small"
                      aria-label="Toggle current password visibility"
                      onClick={() => setShowCurrent((s) => !s)}
                    >
                      {showCurrent ? <VisibilityOffOutlinedIcon fontSize="small" /> : <VisibilityOutlinedIcon fontSize="small" />}
                    </IconButton>
                  </InputAdornment>
                ),
              },
            }}
            sx={inputSx}
          />
        )}

        <TextField
          fullWidth
          size="small"
          type={showNew ? "text" : "password"}
          label={hasLocalPassword ? "New Password" : "Set Local Password"}
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
          autoComplete="new-password"
          slotProps={{
            input: {
              endAdornment: (
                <InputAdornment position="end">
                  <IconButton
                    size="small"
                    aria-label="Toggle new password visibility"
                    onClick={() => setShowNew((s) => !s)}
                  >
                    {showNew ? <VisibilityOffOutlinedIcon fontSize="small" /> : <VisibilityOutlinedIcon fontSize="small" />}
                  </IconButton>
                </InputAdornment>
              ),
            },
          }}
          sx={inputSx}
        />

        <TextField
          fullWidth
          size="small"
          type={showNew ? "text" : "password"}
          label="Confirm New Password"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          autoComplete="new-password"
          sx={inputSx}
        />

        {/* Live password requirement checklist */}
        <Box sx={{ display: "flex", flexDirection: "column", gap: 0.65, py: 0.5 }}>
          {[
            { ok: hasMinLen, text: "At least 8 characters" },
            { ok: hasLetterAndDigit, text: "Includes at least one letter and one number" },
            { ok: matchesConfirm, text: "Confirmation matches new password" },
          ].map((rule) => (
            <Box key={rule.text} sx={{ display: "flex", alignItems: "center", gap: 1 }}>
              {rule.ok ? (
                <CheckCircleOutlineIcon sx={{ fontSize: 16, color: "#15803D" }} />
              ) : (
                <RadioButtonUncheckedIcon sx={{ fontSize: 16, color: "#96938A" }} />
              )}
              <Typography variant="caption" sx={{ color: rule.ok ? "#141413" : "#6F6D66", fontWeight: rule.ok ? 600 : 400 }}>
                {rule.text}
              </Typography>
            </Box>
          ))}
        </Box>

        <Divider sx={{ my: 0.5, borderColor: "rgba(20, 20, 19, 0.08)" }} />

        <Box>
          <Button
            type="submit"
            variant="contained"
            disabled={changing}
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
            {changing ? (
              <CircularProgress size={18} sx={{ color: "#FFFFFF" }} />
            ) : hasLocalPassword ? (
              "Update Password"
            ) : (
              "Set Local Password"
            )}
          </Button>
        </Box>
      </Box>
    </Box>
  );
}
