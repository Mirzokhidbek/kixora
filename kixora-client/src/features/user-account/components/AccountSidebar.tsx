import { useRef, useState } from "react";
import {
  Avatar,
  Box,
  Button,
  Chip,
  CircularProgress,
  Divider,
  IconButton,
  Typography,
} from "@mui/material";
import PhotoCameraOutlinedIcon from "@mui/icons-material/PhotoCameraOutlined";
import LogoutOutlinedIcon from "@mui/icons-material/LogoutOutlined";
import VerifiedOutlinedIcon from "@mui/icons-material/VerifiedOutlined";
import HomeWorkOutlinedIcon from "@mui/icons-material/HomeWorkOutlined";
import PersonOutlineOutlinedIcon from "@mui/icons-material/PersonOutlineOutlined";
import StraightenOutlinedIcon from "@mui/icons-material/StraightenOutlined";
import FavoriteBorderOutlinedIcon from "@mui/icons-material/FavoriteBorderOutlined";
import ReceiptLongOutlinedIcon from "@mui/icons-material/ReceiptLongOutlined";
import ShieldOutlinedIcon from "@mui/icons-material/ShieldOutlined";
import type { Member } from "../../../lib/types/member";
import { getImageUrl } from "../../../lib/image";
import { TIERS, tierFor } from "../../../lib/loyalty";
import { ACCOUNT_TABS, type AccountTabKey } from "../types";

interface AccountSidebarProps {
  member: Member;
  activeTab: AccountTabKey;
  onSelectTab: (tab: AccountTabKey) => void;
  wishlistCount: number;
  ordersCount: number;
  uploadingAvatar: boolean;
  onUploadAvatar: (file: File) => void;
  onLogout: () => void;
}

const TAB_ICONS: Record<AccountTabKey, React.ReactNode> = {
  profile: <PersonOutlineOutlinedIcon sx={{ fontSize: 18 }} />,
  addresses: <HomeWorkOutlinedIcon sx={{ fontSize: 18 }} />,
  fit: <StraightenOutlinedIcon sx={{ fontSize: 18 }} />,
  wishlist: <FavoriteBorderOutlinedIcon sx={{ fontSize: 18 }} />,
  orders: <ReceiptLongOutlinedIcon sx={{ fontSize: 18 }} />,
  security: <ShieldOutlinedIcon sx={{ fontSize: 18 }} />,
};

export function AccountSidebar({
  member,
  activeTab,
  onSelectTab,
  wishlistCount,
  ordersCount,
  uploadingAvatar,
  onUploadAvatar,
  onLogout,
}: AccountSidebarProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [failedAvatarUrl, setFailedAvatarUrl] = useState<string | null>(null);

  const resolvedAvatar = getImageUrl(member.memberImage);
  const avatarFailed = Boolean(resolvedAvatar && failedAvatarUrl === resolvedAvatar);

  const points = member.memberPoints || 0;
  const tier = tierFor(points);
  const currentTierMin = TIERS.find((t) => t.name === tier.name)?.min ?? 0;
  const nextTierMin = tier.next ? points + tier.next.pointsNeeded : Math.max(points, 1500);
  const progressPct = tier.next
    ? Math.min(100, Math.max(8, ((points - currentTierMin) / Math.max(1, nextTierMin - currentTierMin)) * 100))
    : 100;

  const displayPhone = member.memberPhone?.startsWith("G_") ? "" : member.memberPhone || "";
  const joinedYear = member.createdAt ? new Date(member.createdAt).getFullYear() : 2026;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (file) onUploadAvatar(file);
  };

  return (
    <Box
      sx={{
        position: { md: "sticky" },
        top: { md: 96 },
        display: "flex",
        flexDirection: "column",
        gap: 2,
      }}
    >
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileChange}
        accept="image/jpeg,image/png,image/webp,image/gif"
        style={{ display: "none" }}
      />

      {/* Editorial Identity Card */}
      <Box
        sx={{
          bgcolor: "#FFFFFF",
          border: "1px solid rgba(20, 20, 19, 0.07)",
          borderRadius: "22px",
          p: 2.8,
          boxShadow: "0 2px 12px rgba(20, 20, 19, 0.025)",
        }}
      >
        <Box sx={{ display: "flex", alignItems: "center", gap: 2, mb: 2.5 }}>
          <Box sx={{ position: "relative", flexShrink: 0 }}>
            <Avatar
              src={!avatarFailed && resolvedAvatar ? resolvedAvatar : undefined}
              alt={member.memberNick}
              slotProps={{
                img: {
                  onError: () => setFailedAvatarUrl(resolvedAvatar || null),
                },
              }}
              sx={{
                width: 72,
                height: 72,
                bgcolor: "#141413",
                color: "#FFFFFF",
                fontFamily: '"Outfit", sans-serif',
                fontWeight: 700,
                fontSize: "1.65rem",
                border: "3px solid #ECEAE3",
              }}
            >
              {member.memberNick?.charAt(0)?.toUpperCase() || "K"}
            </Avatar>
            <IconButton
              size="small"
              disabled={uploadingAvatar}
              aria-label="Upload profile avatar"
              onClick={() => fileInputRef.current?.click()}
              sx={{
                position: "absolute",
                right: -3,
                bottom: -3,
                width: 28,
                height: 28,
                bgcolor: "#141413",
                color: "#FFFFFF",
                border: "2px solid #FFFFFF",
                "&:hover": { bgcolor: "#F0522A" },
              }}
            >
              {uploadingAvatar ? (
                <CircularProgress size={14} sx={{ color: "#FFFFFF" }} />
              ) : (
                <PhotoCameraOutlinedIcon sx={{ fontSize: 14 }} />
              )}
            </IconButton>
          </Box>

          <Box sx={{ minWidth: 0, flex: 1 }}>
            <Typography
              variant="h6"
              noWrap
              sx={{
                fontFamily: '"Outfit", sans-serif',
                fontWeight: 700,
                color: "#141413",
                fontSize: "1.15rem",
                letterSpacing: "-0.02em",
              }}
            >
              {member.memberNick}
            </Typography>
            <Typography
              variant="body2"
              noWrap
              sx={{ color: "#6F6D66", fontSize: "0.81rem", mt: 0.2 }}
            >
              {member.memberEmail || displayPhone || "Kixora Member"}
            </Typography>
            <Box sx={{ display: "flex", alignItems: "center", gap: 0.75, mt: 1, flexWrap: "wrap" }}>
              <Chip
                size="small"
                icon={<VerifiedOutlinedIcon sx={{ fontSize: "13px !important", color: "#141413 !important" }} />}
                label={member.googleId ? "Google Linked" : "Verified"}
                sx={{
                  height: 22,
                  fontSize: "0.7rem",
                  fontWeight: 700,
                  bgcolor: "#F3F2EE",
                  color: "#141413",
                  border: "1px solid rgba(20, 20, 19, 0.08)",
                  borderRadius: "9999px",
                }}
              />
              <Typography variant="caption" sx={{ color: "#96938A", fontWeight: 600 }}>
                Since {joinedYear}
              </Typography>
            </Box>
          </Box>
        </Box>

        {/* Loyalty Card Strip */}
        <Box
          sx={{
            bgcolor: "#141413",
            color: "#FFFFFF",
            borderRadius: "16px",
            p: 2,
            mb: 2,
            position: "relative",
            overflow: "hidden",
            backgroundImage: "radial-gradient(circle at 92% 12%, rgba(240, 82, 42, 0.24) 0%, transparent 55%)",
          }}
        >
          <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", mb: 1.1 }}>
            <Box>
              <Typography
                variant="caption"
                sx={{
                  display: "block",
                  color: "rgba(255,255,255,0.62)",
                  fontWeight: 700,
                  letterSpacing: "0.09em",
                  textTransform: "uppercase",
                  fontSize: "0.64rem",
                }}
              >
                Kixora Club
              </Typography>
              <Typography
                variant="subtitle1"
                sx={{ fontFamily: '"Outfit", sans-serif', fontWeight: 700, color: "#FFFFFF" }}
              >
                {tier.name} Tier
              </Typography>
            </Box>
            <Typography
              variant="h6"
              sx={{
                fontFamily: '"Outfit", sans-serif',
                fontWeight: 700,
                fontVariantNumeric: "tabular-nums",
                color: "#FFFFFF",
              }}
            >
              {points}{" "}
              <Typography component="span" variant="caption" sx={{ color: "rgba(255,255,255,0.65)" }}>
                PTS
              </Typography>
            </Typography>
          </Box>

          <Box
            sx={{
              height: 6,
              borderRadius: "9999px",
              bgcolor: "rgba(255,255,255,0.16)",
              overflow: "hidden",
            }}
          >
            <Box
              sx={{
                width: `${progressPct}%`,
                height: "100%",
                bgcolor: "#F0522A",
                borderRadius: "9999px",
                transition: "width 0.35s ease",
              }}
            />
          </Box>
          <Typography
            variant="caption"
            sx={{ display: "block", mt: 0.9, color: "rgba(255,255,255,0.72)", fontSize: "0.72rem" }}
          >
            {tier.next
              ? `${tier.next.pointsNeeded} pts to unlock ${tier.next.name}`
              : "Top Elite tier unlocked — priority drop access"}
          </Typography>
        </Box>

        {/* Quick Stats inside Warm Stone Wells */}
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: "repeat(3, 1fr)",
            gap: 1,
          }}
        >
          {[
            { label: "Saved", value: String(wishlistCount) },
            { label: "Orders", value: String(ordersCount) },
            { label: "EU Size", value: member.memberPreferredSize ? `${member.memberPreferredSize}` : "—" },
          ].map((stat) => (
            <Box
              key={stat.label}
              sx={{
                py: 1.2,
                px: 1,
                textAlign: "center",
                bgcolor: "#F3F2EE",
                borderRadius: "14px",
              }}
            >
              <Typography
                variant="subtitle2"
                sx={{
                  fontFamily: '"Outfit", sans-serif',
                  fontWeight: 700,
                  color: "#141413",
                  fontVariantNumeric: "tabular-nums",
                }}
              >
                {stat.value}
              </Typography>
              <Typography
                variant="caption"
                sx={{
                  color: "#6F6D66",
                  fontSize: "0.68rem",
                  fontWeight: 600,
                  textTransform: "uppercase",
                  letterSpacing: "0.05em",
                }}
              >
                {stat.label}
              </Typography>
            </Box>
          ))}
        </Box>
      </Box>

      {/* Responsive Single Tablist */}
      <Box
        sx={{
          bgcolor: "#FFFFFF",
          border: "1px solid rgba(20, 20, 19, 0.07)",
          borderRadius: "22px",
          p: { xs: 1.1, md: 1.6 },
          boxShadow: "0 2px 12px rgba(20, 20, 19, 0.025)",
        }}
      >
        <Box
          role="tablist"
          aria-label="Account sections"
          sx={{
            display: "flex",
            flexDirection: { xs: "row", md: "column" },
            gap: 0.75,
            overflowX: { xs: "auto", md: "visible" },
            scrollbarWidth: "none",
            "&::-webkit-scrollbar": { display: "none" },
          }}
        >
          {ACCOUNT_TABS.map((tab) => {
            const selected = activeTab === tab.key;
            const badge =
              tab.key === "wishlist" && wishlistCount > 0
                ? wishlistCount
                : tab.key === "orders" && ordersCount > 0
                ? ordersCount
                : null;
            return (
              <Button
                key={tab.key}
                role="tab"
                aria-selected={selected}
                onClick={() => onSelectTab(tab.key)}
                sx={{
                  flexShrink: 0,
                  justifyContent: { xs: "center", md: "space-between" },
                  gap: 1.2,
                  px: { xs: 1.8, md: 1.6 },
                  py: 1.1,
                  borderRadius: { xs: "9999px", md: "14px" },
                  textTransform: "none",
                  whiteSpace: "nowrap",
                  fontWeight: selected ? 700 : 600,
                  fontSize: "0.84rem",
                  bgcolor: selected ? "#141413" : "transparent",
                  color: selected ? "#FFFFFF" : "#3F3E3A",
                  boxShadow: "none",
                  "&:hover": {
                    bgcolor: selected ? "#141413" : "#F3F2EE",
                    boxShadow: "none",
                  },
                }}
              >
                <Box sx={{ display: "inline-flex", alignItems: "center", gap: 1.2 }}>
                  {TAB_ICONS[tab.key]}
                  <Box component="span" sx={{ display: { xs: "none", md: "inline" } }}>
                    {tab.label}
                  </Box>
                  <Box component="span" sx={{ display: { xs: "inline", md: "none" } }}>
                    {tab.shortLabel}
                  </Box>
                </Box>
                {badge !== null && (
                  <Box
                    component="span"
                    sx={{
                      display: { xs: "none", md: "inline-flex" },
                      alignItems: "center",
                      justifyContent: "center",
                      minWidth: 22,
                      height: 22,
                      px: 0.7,
                      borderRadius: "9999px",
                      fontSize: "0.72rem",
                      fontWeight: 700,
                      bgcolor: selected ? "rgba(255,255,255,0.18)" : "#F3F2EE",
                      color: selected ? "#FFFFFF" : "#141413",
                    }}
                  >
                    {badge}
                  </Box>
                )}
              </Button>
            );
          })}
        </Box>

        <Divider sx={{ my: 1.5, borderColor: "rgba(20, 20, 19, 0.08)", display: { xs: "none", md: "block" } }} />

        <Button
          fullWidth
          variant="outlined"
          startIcon={<LogoutOutlinedIcon sx={{ fontSize: 17 }} />}
          onClick={onLogout}
          sx={{
            display: { xs: "none", md: "inline-flex" },
            borderRadius: "9999px",
            borderColor: "rgba(20, 20, 19, 0.12)",
            color: "#6F6D66",
            fontWeight: 600,
            py: 0.95,
            "&:hover": {
              borderColor: "#141413",
              color: "#141413",
              bgcolor: "#F3F2EE",
            },
          }}
        >
          Sign Out
        </Button>
      </Box>
    </Box>
  );
}
