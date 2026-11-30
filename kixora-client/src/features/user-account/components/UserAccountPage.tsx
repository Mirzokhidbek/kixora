import { Box, Container, Grid, Typography } from "@mui/material";
import NorthEastIcon from "@mui/icons-material/NorthEast";
import { useNavigate } from "react-router-dom";
import type { Member } from "../../../lib/types/member";
import type { Product } from "../../../lib/types/product";
import { tierFor } from "../../../lib/loyalty";
import { useGlobals } from "../../../app/hooks/useGlobals";
import { useUserAccount } from "../hooks/useUserAccount";
import { AccountGuestGuard } from "./AccountGuestGuard";
import { AccountSidebar } from "./AccountSidebar";
import { ProfileSettingsTab } from "./ProfileSettingsTab";
import { FitPreferencesTab } from "./FitPreferencesTab";
import { WishlistTab } from "./WishlistTab";
import { RecentOrdersTab } from "./RecentOrdersTab";
import { SecurityTab } from "./SecurityTab";
import { AddressesTab } from "./AddressesTab";

export interface UserAccountPageProps {
  member?: Member | null;
  onLoginClick?: () => void;
  onAdd?: (product: Product, quantity?: number, size?: number, color?: string) => void;
}

function AuthenticatedAccountHub({
  member,
  onAdd,
}: {
  member: Member;
  onAdd?: (product: Product, quantity?: number, size?: number, color?: string) => void;
}) {
  const navigate = useNavigate();
  const {
    member: activeMember,
    activeTab,
    setActiveTab,
    profileForm,
    setProfileForm,
    fitForm,
    setFitForm,
    wishlist,
    toggleWishlist,
    recentOrders,
    ordersLoading,
    rules,
    freeDeliveryThreshold,
    deliveryFee,
    returnDays,
    savingProfile,
    savingFit,
    uploadingAvatar,
    changingPassword,
    saveProfile,
    saveFitPreferences,
    uploadAvatar,
    changePassword,
    handleLogout,
  } = useUserAccount(member);

  const currentMember = activeMember || member;
  const points = currentMember.memberPoints || 0;
  const tier = tierFor(points);

  return (
    <Box sx={{ pt: { xs: 3, md: 4.5 }, pb: { xs: 14, md: 9 }, minHeight: "86vh", bgcolor: "#F3F2EE" }}>
      <Container maxWidth="lg">
        <Box
          sx={{
            mb: { xs: 3, md: 4 },
            display: "flex",
            flexDirection: { xs: "column", md: "row" },
            justifyContent: "space-between",
            alignItems: { xs: "flex-start", md: "flex-end" },
            gap: 2.5,
          }}
        >
          <Box>
            <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 1 }}>
              <Typography
                component="button"
                type="button"
                onClick={() => navigate("/")}
                sx={{
                  background: "none",
                  border: "none",
                  p: 0,
                  cursor: "pointer",
                  fontFamily: "inherit",
                  color: "#6F6D66",
                  fontWeight: 600,
                  fontSize: "0.82rem",
                  "&:hover": { color: "#141413" },
                }}
              >
                Home
              </Typography>
              <Typography component="span" sx={{ color: "#96938A", fontSize: "0.82rem" }}>
                /
              </Typography>
              <Typography component="span" sx={{ color: "#141413", fontWeight: 600, fontSize: "0.82rem" }}>
                Account
              </Typography>
            </Box>

            <Typography
              variant="h1"
              sx={{
                fontFamily: '"Outfit", sans-serif',
                fontWeight: 600,
                color: "#141413",
                fontSize: { xs: "2.15rem", md: "3rem" },
                letterSpacing: "-0.04em",
                lineHeight: 1.05,
                mb: 0.8,
              }}
            >
              Your Kixora Account
            </Typography>
            <Typography variant="body2" sx={{ color: "#6F6D66", fontSize: "0.94rem", maxWidth: 480 }}>
              Personalize your EU footwear sizing, saved addresses, curated wishlist, and live order dispatches.
            </Typography>
          </Box>

          <Box
            onClick={() => navigate("/products")}
            sx={{
              bgcolor: "#FFFFFF",
              borderRadius: "20px",
              border: "1px solid rgba(20, 20, 19, 0.08)",
              boxShadow: "0 12px 30px rgba(20, 20, 19, 0.06)",
              p: 1.3,
              pr: 1.5,
              display: "flex",
              alignItems: "center",
              gap: 1.5,
              cursor: "pointer",
              minWidth: { xs: "100%", sm: 290 },
              transition: "transform 0.2s ease, box-shadow 0.2s ease",
              "&:hover": {
                transform: "translateY(-2px)",
                boxShadow: "0 16px 36px rgba(20, 20, 19, 0.1)",
              },
            }}
          >
            <Box
              sx={{
                width: 48,
                height: 48,
                borderRadius: "12px",
                bgcolor: "#ECEAE3",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0,
              }}
            >
              <Box
                component="img"
                src="/img/kixora/hero_shoe1.png"
                alt="Browse Kixora catalog"
                sx={{ width: "86%", height: "86%", objectFit: "contain" }}
              />
            </Box>
            <Box sx={{ minWidth: 0, flex: 1 }}>
              <Typography variant="subtitle2" sx={{ fontFamily: '"Outfit", sans-serif', fontWeight: 700, color: "#141413", lineHeight: 1.2 }}>
                {tier.name} Tier · {points} pts
              </Typography>
              <Typography variant="caption" sx={{ color: "#6F6D66", display: "block" }}>
                {currentMember.memberPreferredSize
                  ? `Shop drops in EU ${currentMember.memberPreferredSize}`
                  : "Browse latest footwear drops"}
              </Typography>
            </Box>
            <Box
              sx={{
                width: 34,
                height: 34,
                borderRadius: "50%",
                bgcolor: "#F0522A",
                color: "#FFFFFF",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0,
                boxShadow: "0 4px 12px rgba(240, 82, 42, 0.3)",
              }}
            >
              <NorthEastIcon sx={{ fontSize: 16 }} />
            </Box>
          </Box>
        </Box>

        <Grid container spacing={{ xs: 2.5, md: 3.5 }}>
          <Grid size={{ xs: 12, md: 4, lg: 3.6 }}>
            <AccountSidebar
              member={currentMember}
              activeTab={activeTab}
              onSelectTab={setActiveTab}
              wishlistCount={wishlist.length}
              ordersCount={recentOrders.length}
              uploadingAvatar={uploadingAvatar}
              onUploadAvatar={uploadAvatar}
              onLogout={handleLogout}
            />
          </Grid>

          <Grid size={{ xs: 12, md: 8, lg: 8.4 }}>
            <Box role="tabpanel" aria-label={`Account ${activeTab} panel`}>
              {activeTab === "profile" && (
                <ProfileSettingsTab
                  member={currentMember}
                  form={profileForm}
                  onChange={setProfileForm}
                  saving={savingProfile}
                  onSave={saveProfile}
                  freeDeliveryThreshold={freeDeliveryThreshold}
                  deliveryFee={deliveryFee}
                  returnDays={returnDays}
                />
              )}
              {activeTab === "addresses" && <AddressesTab />}
              {activeTab === "fit" && (
                <FitPreferencesTab
                  euSizes={rules.euSizes}
                  form={fitForm}
                  onChange={setFitForm}
                  saving={savingFit}
                  onSave={saveFitPreferences}
                />
              )}
              {activeTab === "wishlist" && (
                <WishlistTab
                  wishlist={wishlist}
                  preferredSize={currentMember.memberPreferredSize}
                  onToggleWishlist={toggleWishlist}
                  onAdd={onAdd}
                />
              )}
              {activeTab === "orders" && (
                <RecentOrdersTab orders={recentOrders} loading={ordersLoading} />
              )}
              {activeTab === "security" && (
                <SecurityTab
                  member={currentMember}
                  changing={changingPassword}
                  onChangePassword={changePassword}
                />
              )}
            </Box>
          </Grid>
        </Grid>
      </Container>
    </Box>
  );
}

export function UserAccountPage({ member: propMember, onLoginClick, onAdd }: UserAccountPageProps) {
  const { authMember } = useGlobals();
  const member = propMember || authMember || null;
  if (!member) {
    return <AccountGuestGuard onLoginClick={onLoginClick} />;
  }
  return <AuthenticatedAccountHub key={member._id} member={member} onAdd={onAdd} />;
}
