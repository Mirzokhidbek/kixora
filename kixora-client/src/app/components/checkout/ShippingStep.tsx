import { Box, Checkbox, Chip, FormControlLabel, Stack, TextField, Typography } from "@mui/material";
import { fieldLabelSx, inputSx, stepSubtitleSx, stepTitleSx } from "./checkoutStyles";
import { fromSavedAddress, sameAddress, type ShippingForm } from "./shipping";
import type { SavedAddress } from "../../../lib/types/account";

interface ShippingStepProps {
  value: ShippingForm;
  onChange: (next: ShippingForm) => void;
  /** Signed-in customer's address book (empty for none) */
  savedAddresses?: SavedAddress[];
  saveAddress?: boolean;
  onSaveAddressChange?: (save: boolean) => void;
}

/** Step 1: delivery address. Sent with the order and shown to the store admin. */
export function ShippingStep({ value, onChange, savedAddresses = [], saveAddress = false, onSaveAddressChange }: ShippingStepProps) {
  const pickedId = savedAddresses.find((a) => sameAddress(value, a))?._id;
  const field = (key: keyof ShippingForm, label: string, placeholder = "", multiline = false) => (
    <Box>
      <Typography variant="caption" sx={fieldLabelSx}>
        {label}
      </Typography>
      <TextField
        fullWidth
        size="small"
        placeholder={placeholder}
        multiline={multiline}
        minRows={multiline ? 2 : undefined}
        value={value[key]}
        onChange={(e) => onChange({ ...value, [key]: e.target.value })}
        sx={inputSx}
      />
    </Box>
  );

  return (
    <Box>
      <Typography variant="subtitle1" sx={stepTitleSx}>
        1. Shipping & Contact Information
      </Typography>
      <Typography variant="body2" sx={stepSubtitleSx}>
        Enter the delivery address for your order.
      </Typography>

      {savedAddresses.length > 0 && (
        <Box sx={{ mb: 2.5 }}>
          <Typography variant="caption" sx={fieldLabelSx}>
            Your saved addresses
          </Typography>
          <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
            {savedAddresses.map((a) => (
              <Chip
                key={a._id}
                label={`${a.label || a.recipient} · ${a.city}`}
                onClick={() => onChange(fromSavedAddress(a, value.note))}
                variant={pickedId === a._id ? "filled" : "outlined"}
                sx={{
                  fontWeight: 700,
                  ...(pickedId === a._id ? { bgcolor: "#111827", color: "#fff", "&:hover": { bgcolor: "#000" } } : {}),
                }}
              />
            ))}
          </Box>
        </Box>
      )}

      <Stack spacing={2}>
        <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" }, gap: 2 }}>
          {field("fullName", "Full Name *", "e.g. Aziz Karimov")}
          {field("phone", "Phone Number *", "+998 90 123 45 67")}
        </Box>
        {field("address", "Street Address & Apartment *", "Amir Temur Avenue 45, Apt 12")}
        <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" }, gap: 2 }}>
          {field("city", "City / Region *", "Tashkent")}
          {field("postalCode", "Postal Code", "100000")}
        </Box>
        {field("note", "Courier Note (optional)", "e.g. Call before arriving", true)}
        {onSaveAddressChange && !pickedId && (
          <FormControlLabel
            control={<Checkbox size="small" checked={saveAddress} onChange={(e) => onSaveAddressChange(e.target.checked)} />}
            label={<Typography variant="body2" sx={{ fontWeight: 600 }}>Save this address to my account</Typography>}
          />
        )}
      </Stack>
    </Box>
  );
}
