import { useState } from "react";
import { useDispatch } from "react-redux";
import { useNavigate } from "react-router-dom";
import {
  Box,
  Button,
  Chip,
  CircularProgress,
  Divider,
  TextField,
  Typography,
} from "@mui/material";
import AutoAwesomeOutlinedIcon from "@mui/icons-material/AutoAwesomeOutlined";
import CheckIcon from "@mui/icons-material/Check";
import type { ProductCollection } from "../../../lib/enums/common.enum";
import { openAssistant } from "../../ai-assistant";
import {
  CURATED_COLORWAYS,
  FOOTWEAR_COLLECTION_OPTIONS,
  type FitPreferencesFormState,
} from "../types";

interface FitPreferencesTabProps {
  euSizes: readonly number[];
  form: FitPreferencesFormState;
  onChange: (next: FitPreferencesFormState) => void;
  saving: boolean;
  onSave: () => void;
}

export function FitPreferencesTab({
  euSizes,
  form,
  onChange,
  saving,
  onSave,
}: FitPreferencesTabProps) {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [customColor, setCustomColor] = useState("");

  const toggleSize = (size: number) => {
    onChange({
      ...form,
      memberPreferredSize: form.memberPreferredSize === size ? null : size,
    });
  };

  const toggleCollection = (col: ProductCollection) => {
    const exists = form.memberPreferredCollections.includes(col);
    const next = exists
      ? form.memberPreferredCollections.filter((c) => c !== col)
      : [...form.memberPreferredCollections, col].slice(0, 5);
    onChange({ ...form, memberPreferredCollections: next });
  };

  const toggleColor = (color: string) => {
    const key = color.trim().toLowerCase();
    const exists = form.memberPreferredColors.some((c) => c.toLowerCase() === key);
    if (exists) {
      onChange({
        ...form,
        memberPreferredColors: form.memberPreferredColors.filter(
          (c) => c.toLowerCase() !== key
        ),
      });
    } else if (form.memberPreferredColors.length < 6) {
      onChange({
        ...form,
        memberPreferredColors: [...form.memberPreferredColors, color.trim()],
      });
    }
  };

  const handleAddCustomColor = () => {
    const trimmed = customColor.trim();
    if (!trimmed || form.memberPreferredColors.length >= 6) return;
    if (!form.memberPreferredColors.some((c) => c.toLowerCase() === trimmed.toLowerCase())) {
      onChange({
        ...form,
        memberPreferredColors: [...form.memberPreferredColors, trimmed],
      });
    }
    setCustomColor("");
  };

  const summaryParts: string[] = [];
  if (form.memberPreferredSize) summaryParts.push(`EU ${form.memberPreferredSize}`);
  if (form.memberPreferredCollections.length) {
    summaryParts.push(
      form.memberPreferredCollections
        .map((c) => FOOTWEAR_COLLECTION_OPTIONS.find((o) => o.value === c)?.label || c)
        .join(", ")
    );
  }
  if (form.memberPreferredColors.length) {
    summaryParts.push(form.memberPreferredColors.join(", "));
  }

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
          Personal Sizing &amp; Aesthetic
        </Typography>
        <Typography
          variant="h5"
          sx={{ fontFamily: '"Outfit", sans-serif', fontWeight: 700, color: "#141413", mt: 0.25 }}
        >
          Footwear Fit Preferences
        </Typography>
        <Typography variant="body2" sx={{ color: "#6F6D66", mt: 0.5 }}>
          Save your EU size, silhouettes, and colorways so drop recommendations match your rotation.
        </Typography>
      </Box>

      {/* EU Size Grid from SSOT */}
      <Box sx={{ mb: 3.5 }}>
        <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", mb: 1.25 }}>
          <Typography variant="subtitle2" sx={{ fontWeight: 700, color: "#141413" }}>
            Preferred EU Shoe Size
          </Typography>
          <Typography variant="caption" sx={{ color: "#6F6D66" }}>
            {form.memberPreferredSize ? `Selected: EU ${form.memberPreferredSize} (click again to clear)` : "Optional"}
          </Typography>
        </Box>
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(84px, 1fr))",
            gap: 1,
          }}
        >
          {euSizes.map((size) => {
            const active = form.memberPreferredSize === size;
            return (
              <Button
                key={size}
                variant="outlined"
                aria-pressed={active}
                onClick={() => toggleSize(size)}
                sx={{
                  py: 1,
                  px: 1,
                  minWidth: 0,
                  whiteSpace: "nowrap",
                  borderRadius: "12px",
                  fontWeight: 700,
                  fontVariantNumeric: "tabular-nums",
                  borderColor: active ? "#141413" : "rgba(20, 20, 19, 0.11)",
                  bgcolor: active ? "#141413" : "#FFFFFF",
                  color: active ? "#FFFFFF" : "#141413",
                  boxShadow: "none",
                  "&:hover": {
                    borderColor: "#141413",
                    bgcolor: active ? "#141413" : "#F3F2EE",
                    boxShadow: "none",
                  },
                }}
              >
                EU {size}
              </Button>
            );
          })}
        </Box>
      </Box>

      {/* Collections */}
      <Box sx={{ mb: 3.5 }}>
        <Typography variant="subtitle2" sx={{ fontWeight: 700, color: "#141413", mb: 1.25 }}>
          Preferred Silhouettes
        </Typography>
        <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.9 }}>
          {FOOTWEAR_COLLECTION_OPTIONS.map((opt) => {
            const selected = form.memberPreferredCollections.includes(opt.value);
            return (
              <Chip
                key={opt.value}
                label={opt.label}
                icon={selected ? <CheckIcon sx={{ fontSize: "15px !important", color: "#FFFFFF !important" }} /> : undefined}
                onClick={() => toggleCollection(opt.value)}
                sx={{
                  px: 0.8,
                  height: 36,
                  borderRadius: "9999px",
                  fontWeight: 600,
                  bgcolor: selected ? "#141413" : "#FFFFFF",
                  color: selected ? "#FFFFFF" : "#141413",
                  border: `1px solid ${selected ? "#141413" : "rgba(20, 20, 19, 0.11)"}`,
                  "&:hover": { bgcolor: selected ? "#292926" : "#F3F2EE" },
                }}
              />
            );
          })}
        </Box>
      </Box>

      {/* Colorways */}
      <Box sx={{ mb: 3.5 }}>
        <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", mb: 1.25 }}>
          <Typography variant="subtitle2" sx={{ fontWeight: 700, color: "#141413" }}>
            Preferred Colorways ({form.memberPreferredColors.length}/6)
          </Typography>
          <Typography variant="caption" sx={{ color: "#6F6D66" }}>
            Up to 6 palette tags
          </Typography>
        </Box>

        <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.9, mb: 1.75 }}>
          {CURATED_COLORWAYS.map((swatch) => {
            const selected = form.memberPreferredColors.some(
              (c) => c.toLowerCase() === swatch.name.toLowerCase()
            );
            return (
              <Chip
                key={swatch.name}
                onClick={() => toggleColor(swatch.name)}
                avatar={
                  <Box
                    sx={{
                      width: 12,
                      height: 12,
                      borderRadius: "50%",
                      bgcolor: swatch.hex,
                      border: "1px solid rgba(20,20,19,0.22)",
                    }}
                  />
                }
                label={swatch.name}
                sx={{
                  height: 34,
                  borderRadius: "9999px",
                  fontWeight: 600,
                  bgcolor: selected ? "#141413" : "#FFFFFF",
                  color: selected ? "#FFFFFF" : "#141413",
                  border: `1px solid ${selected ? "#141413" : "rgba(20, 20, 19, 0.11)"}`,
                  "&:hover": { bgcolor: selected ? "#292926" : "#F3F2EE" },
                }}
              />
            );
          })}
          {form.memberPreferredColors
            .filter((c) => !CURATED_COLORWAYS.some((s) => s.name.toLowerCase() === c.toLowerCase()))
            .map((custom) => (
              <Chip
                key={custom}
                label={custom}
                onDelete={() => toggleColor(custom)}
                sx={{
                  height: 34,
                  borderRadius: "9999px",
                  fontWeight: 600,
                  bgcolor: "#141413",
                  color: "#FFFFFF",
                  "& .MuiChip-deleteIcon": { color: "rgba(255,255,255,0.75)" },
                }}
              />
            ))}
        </Box>

        <Box sx={{ display: "flex", gap: 1, maxWidth: 340 }}>
          <TextField
            size="small"
            placeholder="Custom shade (e.g. Sand)"
            value={customColor}
            disabled={form.memberPreferredColors.length >= 6}
            onChange={(e) => setCustomColor(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                handleAddCustomColor();
              }
            }}
            sx={{
              flex: 1,
              "& .MuiOutlinedInput-root": {
                borderRadius: "9999px",
                bgcolor: "#F3F2EE",
                "& fieldset": { borderColor: "transparent" },
                "&.Mui-focused": { bgcolor: "#FFFFFF" },
                "&.Mui-focused fieldset": { borderColor: "#141413" },
              },
            }}
          />
          <Button
            variant="outlined"
            disabled={!customColor.trim() || form.memberPreferredColors.length >= 6}
            onClick={handleAddCustomColor}
            sx={{
              borderRadius: "9999px",
              borderColor: "rgba(20, 20, 19, 0.14)",
              color: "#141413",
              fontWeight: 700,
              px: 2.25,
            }}
          >
            Add
          </Button>
        </Box>
      </Box>

      {/* AI Concierge Sync Callout */}
      <Box
        sx={{
          p: 2.25,
          borderRadius: "18px",
          bgcolor: "#F3F2EE",
          display: "flex",
          flexDirection: { xs: "column", sm: "row" },
          alignItems: { xs: "flex-start", sm: "center" },
          justifyContent: "space-between",
          gap: 2,
          mb: 3,
        }}
      >
        <Box sx={{ display: "flex", alignItems: "flex-start", gap: 1.5 }}>
          <Box
            sx={{
              width: 38,
              height: 38,
              borderRadius: "12px",
              bgcolor: "#141413",
              color: "#FFFFFF",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
            }}
          >
            <AutoAwesomeOutlinedIcon sx={{ fontSize: 18, color: "#F0522A" }} />
          </Box>
          <Box>
            <Typography variant="subtitle2" sx={{ fontWeight: 700, color: "#141413" }}>
              AI Fit Concierge Active Profile
            </Typography>
            <Typography variant="caption" sx={{ color: "#6F6D66", display: "block", mt: 0.25 }}>
              {summaryParts.length > 0
                ? summaryParts.join(" · ")
                : "Set a preferred EU size or collection to personalize AI concierge picks."}
            </Typography>
          </Box>
        </Box>

        <Box sx={{ display: "flex", gap: 1, flexShrink: 0, flexWrap: "wrap" }}>
          <Button
            size="small"
            variant="outlined"
            onClick={() => navigate("/products")}
            sx={{
              borderRadius: "9999px",
              bgcolor: "#FFFFFF",
              borderColor: "rgba(20, 20, 19, 0.12)",
              color: "#141413",
              fontWeight: 700,
              px: 2,
            }}
          >
            Shop Catalog
          </Button>
          <Button
            size="small"
            variant="outlined"
            onClick={() => dispatch(openAssistant())}
            sx={{
              borderRadius: "9999px",
              bgcolor: "#FFFFFF",
              borderColor: "#141413",
              color: "#141413",
              fontWeight: 700,
              px: 2,
            }}
          >
            Open AI Stylist
          </Button>
        </Box>
      </Box>

      <Divider sx={{ my: 2.5, borderColor: "rgba(20, 20, 19, 0.08)" }} />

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
          {saving ? <CircularProgress size={18} sx={{ color: "#FFFFFF" }} /> : "Save Fit Preferences"}
        </Button>
      </Box>
    </Box>
  );
}
