import { useState } from "react";
import { Avatar, Box, Button, Menu, MenuItem, Typography } from "@mui/material";
import PersonOutlineOutlinedIcon from "@mui/icons-material/PersonOutlineOutlined";
import LocalMallOutlinedIcon from "@mui/icons-material/LocalMallOutlined";
import LogoutIcon from "@mui/icons-material/Logout";
import { useNavigate } from "react-router-dom";
import { getImageUrl } from "../../../lib/config";
import type { Member } from "../../../lib/types/member";

interface AccountMenuProps {
  member: Member | null;
  onLoginClick: () => void;
  onLogoutClick: () => void;
}

export function AccountMenu({ member, onLoginClick, onLogoutClick }: AccountMenuProps) {
  const navigate = useNavigate();
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);

  if (!member) {
    return (
      <Button
        className="kx-border-draw kx-border-draw-accent"
        variant="contained"
        onClick={onLoginClick}
        sx={{
          bgcolor: "#141413",
          color: "#FFFFFF",
          borderRadius: "9999px",
          px: { xs: 2, sm: 2.6 },
          py: 0.8,
          fontWeight: 700,
          fontSize: { xs: "0.8rem", sm: "0.84rem" },
          textTransform: "none",
          boxShadow: "none",
          "&:hover": {
            bgcolor: "#292926",
            boxShadow: "0 4px 12px rgba(20, 20, 19, 0.16)",
          },
        }}
      >
        Sign In
      </Button>
    );
  }

  return (
    <>
      <Box
        className="kx-border-draw"
        onClick={(e) => setAnchorEl(e.currentTarget)}
        sx={{
          display: "flex",
          alignItems: "center",
          gap: 1,
          cursor: "pointer",
          bgcolor: "#FFFFFF",
          border: "1px solid rgba(20, 20, 19, 0.09)",
          p: 0.45,
          pr: { xs: 0.45, sm: 1.6 },
          borderRadius: "9999px",
          transition: "all 0.2s ease",
          "&:hover": { borderColor: "#141413", bgcolor: "#FAF9F6" },
        }}
      >
        <Avatar
          src={member.memberImage ? getImageUrl(member.memberImage, 480) : undefined}
          sx={{
            width: 29,
            height: 29,
            bgcolor: "#141413",
            color: "#FFFFFF",
            fontWeight: 800,
            fontSize: "0.8rem",
          }}
        >
          {member.memberNick?.charAt(0)?.toUpperCase()}
        </Avatar>
        <Typography
          variant="body2"
          sx={{
            color: "#141413",
            fontWeight: 700,
            fontSize: "0.83rem",
            display: { xs: "none", sm: "block" },
          }}
        >
          {member.memberNick}
        </Typography>
      </Box>

      <Menu
        anchorEl={anchorEl}
        open={Boolean(anchorEl)}
        onClose={() => setAnchorEl(null)}
        sx={{ mt: 1.2 }}
        slotProps={{
          paper: {
            sx: {
              bgcolor: "#FFFFFF",
              color: "#141413",
              borderRadius: "18px",
              border: "1px solid rgba(20, 20, 19, 0.09)",
              minWidth: 215,
              boxShadow: "0 14px 36px rgba(20, 20, 19, 0.10)",
              p: 0.8,
            },
          },
        }}
      >
        <Box sx={{ px: 1.5, py: 1, borderBottom: "1px solid #F3F2EE", mb: 0.5 }}>
          <Typography variant="subtitle2" sx={{ fontWeight: 800, color: "#141413", lineHeight: 1.2 }}>
            {member.memberNick}
          </Typography>
          <Typography variant="caption" sx={{ color: "#6F6D66", display: "block", mt: 0.2 }}>
            {member.memberEmail || member.memberPhone || ""}
          </Typography>
        </Box>
        <MenuItem
          onClick={() => {
            setAnchorEl(null);
            navigate("/user");
          }}
          sx={{ borderRadius: "10px", fontWeight: 600, fontSize: "0.86rem", py: 1 }}
        >
          <PersonOutlineOutlinedIcon sx={{ mr: 1.4, fontSize: 18 }} /> My Profile
        </MenuItem>
        <MenuItem
          onClick={() => {
            setAnchorEl(null);
            navigate("/orders");
          }}
          sx={{ borderRadius: "10px", fontWeight: 600, fontSize: "0.86rem", py: 1 }}
        >
          <LocalMallOutlinedIcon sx={{ mr: 1.4, fontSize: 18 }} /> My Orders
        </MenuItem>
        <MenuItem
          onClick={() => {
            setAnchorEl(null);
            onLogoutClick();
          }}
          sx={{ borderRadius: "10px", fontWeight: 600, fontSize: "0.86rem", py: 1, color: "#DC2626" }}
        >
          <LogoutIcon sx={{ mr: 1.4, fontSize: 18 }} /> Sign Out
        </MenuItem>
      </Menu>
    </>
  );
}
