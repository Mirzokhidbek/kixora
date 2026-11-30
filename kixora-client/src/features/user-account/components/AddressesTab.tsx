import { useEffect, useState } from "react";
import { Alert, Box, Button, Chip, CircularProgress, Grid, Skeleton, TextField, Typography } from "@mui/material";
import AddLocationAltOutlinedIcon from "@mui/icons-material/AddLocationAltOutlined";
import { accountService } from "../../../app/services/AccountService";
import type { SavedAddress, SavedAddressInput } from "../../../lib/types/account";

const EMPTY: SavedAddressInput = { label: "", recipient: "", phone: "", city: "", address: "", postalCode: "" };
const MAX_ADDRESSES = 10;

const inputSx = {
  "& .MuiOutlinedInput-root": {
    borderRadius: "12px",
    bgcolor: "#FFFFFF",
    fontSize: "0.88rem",
    "& fieldset": { borderColor: "rgba(20, 20, 19, 0.1)" },
    "&:hover fieldset": { borderColor: "rgba(20, 20, 19, 0.25)" },
    "&.Mui-focused fieldset": { borderColor: "#141413", borderWidth: "1.5px" },
  },
};

function validate(a: SavedAddressInput): string {
  if (a.recipient.trim().length < 2) return "Enter the recipient's full name.";
  if (!/^\+?[0-9\s()-]{7,20}$/.test(a.phone.trim())) return "Enter a valid phone number.";
  if (!a.city.trim()) return "Enter the city.";
  if (a.address.trim().length < 5) return "Enter the full street address.";
  return "";
}

export function AddressesTab() {
  const [addresses, setAddresses] = useState<SavedAddress[] | null>(null);
  const [editing, setEditing] = useState<{ id: string | null; form: SavedAddressInput } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    accountService
      .getAddresses()
      .then(setAddresses)
      .catch(() => {
        setAddresses([]);
        setError("Could not load your addresses.");
      });
  }, []);

  const run = async (action: () => Promise<SavedAddress[]>) => {
    setBusy(true);
    setError("");
    try {
      setAddresses(await action());
      return true;
    } catch (err: any) {
      setError(err?.response?.data?.message || "Something went wrong. Please try again.");
      return false;
    } finally {
      setBusy(false);
    }
  };

  const save = async () => {
    if (!editing) return;
    const problem = validate(editing.form);
    if (problem) return setError(problem);
    const ok = await run(() =>
      editing.id ? accountService.updateAddress(editing.id, editing.form) : accountService.addAddress(editing.form)
    );
    if (ok) setEditing(null);
  };

  const field = (key: keyof SavedAddressInput, label: string, size = 6, placeholder = "") => (
    <Grid size={{ xs: 12, sm: size }}>
      <TextField
        fullWidth
        size="small"
        label={label}
        placeholder={placeholder}
        value={(editing?.form[key] as string) ?? ""}
        onChange={(e) => editing && setEditing({ ...editing, form: { ...editing.form, [key]: e.target.value } })}
        sx={inputSx}
      />
    </Grid>
  );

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
      <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: 2, flexWrap: "wrap", mb: 3 }}>
        <Box>
          <Typography variant="overline" sx={{ color: "#6F6D66", fontWeight: 700, letterSpacing: "0.1em", fontSize: "0.7rem" }}>
            Address Book
          </Typography>
          <Typography variant="h5" sx={{ fontFamily: '"Outfit", sans-serif', fontWeight: 700, color: "#141413", mt: 0.25 }}>
            Saved delivery addresses
          </Typography>
          <Typography variant="body2" sx={{ color: "#6F6D66", mt: 0.5 }}>
            Pick one at checkout instead of typing it again. Up to {MAX_ADDRESSES} addresses.
          </Typography>
        </Box>
        {!editing && (
          <Button
            variant="contained"
            startIcon={<AddLocationAltOutlinedIcon sx={{ fontSize: 17 }} />}
            disabled={busy || (addresses?.length ?? 0) >= MAX_ADDRESSES}
            onClick={() => {
              setError("");
              setEditing({ id: null, form: { ...EMPTY } });
            }}
            sx={{
              bgcolor: "#141413",
              borderRadius: "9999px",
              px: 2.5,
              textTransform: "none",
              fontWeight: 700,
              boxShadow: "none",
              "&:hover": { bgcolor: "#F0522A" },
            }}
          >
            Add address
          </Button>
        )}
      </Box>

      {error && (
        <Alert severity="error" sx={{ mb: 2, borderRadius: "14px" }} onClose={() => setError("")}>
          {error}
        </Alert>
      )}

      {editing && (
        <Box sx={{ p: 2.5, mb: 3, borderRadius: "18px", bgcolor: "#F3F2EE", border: "1px solid rgba(20,20,19,0.08)" }}>
          <Typography sx={{ fontFamily: '"Outfit", sans-serif', fontWeight: 700, mb: 2, color: "#141413" }}>
            {editing.id ? "Edit address" : "New address"}
          </Typography>
          <Grid container spacing={1.5}>
            {field("label", "Label (optional)", 4, "Home, Work…")}
            {field("recipient", "Recipient full name", 8)}
            {field("phone", "Phone", 6, "+998 90 123 45 67")}
            {field("city", "City", 6, "Tashkent")}
            {field("address", "Street, house, apartment", 8)}
            {field("postalCode", "Postal code (optional)", 4)}
          </Grid>
          <Box sx={{ display: "flex", gap: 1, mt: 2 }}>
            <Button
              variant="contained"
              onClick={save}
              disabled={busy}
              sx={{ bgcolor: "#141413", borderRadius: "9999px", px: 2.8, textTransform: "none", fontWeight: 700, boxShadow: "none" }}
            >
              {busy ? <CircularProgress size={18} sx={{ color: "#fff" }} /> : "Save address"}
            </Button>
            <Button
              onClick={() => setEditing(null)}
              disabled={busy}
              sx={{ textTransform: "none", color: "#6F6D66", fontWeight: 700, borderRadius: "9999px" }}
            >
              Cancel
            </Button>
          </Box>
        </Box>
      )}

      {addresses === null ? (
        <Skeleton variant="rounded" height={96} sx={{ borderRadius: "16px", bgcolor: "#ECEAE3" }} />
      ) : addresses.length === 0 && !editing ? (
        <Box
          sx={{
            textAlign: "center",
            py: 5.5,
            px: 2,
            bgcolor: "#F3F2EE",
            borderRadius: "18px",
            border: "1px dashed rgba(20, 20, 19, 0.16)",
            color: "#6F6D66",
          }}
        >
          <Typography sx={{ fontFamily: '"Outfit", sans-serif', fontWeight: 700, color: "#141413", mb: 0.5 }}>
            No saved addresses yet
          </Typography>
          <Typography variant="body2">Add one now, or tick “Save this address” at checkout.</Typography>
        </Box>
      ) : (
        <Grid container spacing={1.8}>
          {addresses.map((a) => (
            <Grid key={a._id} size={{ xs: 12, sm: 6 }}>
              <Box
                sx={{
                  height: "100%",
                  p: 2.2,
                  borderRadius: "18px",
                  bgcolor: a.isDefault ? "#FAF9F6" : "#FFFFFF",
                  border: a.isDefault ? "1.5px solid #141413" : "1px solid rgba(20, 20, 19, 0.09)",
                  display: "flex",
                  flexDirection: "column",
                  gap: 0.5,
                }}
              >
                <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 0.5 }}>
                  <Typography sx={{ fontFamily: '"Outfit", sans-serif', fontWeight: 700, color: "#141413" }}>
                    {a.label || a.recipient}
                  </Typography>
                  {a.isDefault && (
                    <Chip
                      label="Default"
                      size="small"
                      sx={{ height: 21, fontWeight: 700, bgcolor: "#F0522A", color: "#FFFFFF", borderRadius: "9999px" }}
                    />
                  )}
                </Box>
                <Typography variant="body2" sx={{ color: "#3F3E3A", fontWeight: 600 }}>
                  {a.recipient} · {a.phone}
                </Typography>
                <Typography variant="body2" sx={{ color: "#6F6D66" }}>
                  {a.city}, {a.address}
                  {a.postalCode ? `, ${a.postalCode}` : ""}
                </Typography>
                <Box sx={{ display: "flex", gap: 0.8, mt: "auto", pt: 1.4 }}>
                  <Button
                    size="small"
                    disabled={busy}
                    onClick={() =>
                      setEditing({
                        id: a._id,
                        form: {
                          label: a.label || "",
                          recipient: a.recipient,
                          phone: a.phone,
                          city: a.city,
                          address: a.address,
                          postalCode: a.postalCode || "",
                        },
                      })
                    }
                    sx={{ textTransform: "none", fontWeight: 700, color: "#141413", bgcolor: "#F3F2EE", borderRadius: "9999px", px: 1.6 }}
                  >
                    Edit
                  </Button>
                  {!a.isDefault && (
                    <Button
                      size="small"
                      disabled={busy}
                      onClick={() => run(() => accountService.setDefaultAddress(a._id))}
                      sx={{ textTransform: "none", fontWeight: 600, color: "#6F6D66", borderRadius: "9999px" }}
                    >
                      Make default
                    </Button>
                  )}
                  <Button
                    size="small"
                    disabled={busy}
                    onClick={() => window.confirm("Remove this address?") && run(() => accountService.deleteAddress(a._id))}
                    sx={{ textTransform: "none", fontWeight: 700, color: "#DC2626", ml: "auto", borderRadius: "9999px" }}
                  >
                    Remove
                  </Button>
                </Box>
              </Box>
            </Grid>
          ))}
        </Grid>
      )}
    </Box>
  );
}
