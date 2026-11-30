import { useState } from "react";
import { AppBar, Badge, Box, Button, Container, IconButton, Toolbar, Typography } from "@mui/material";
import SearchIcon from "@mui/icons-material/Search";
import FavoriteBorderIcon from "@mui/icons-material/FavoriteBorder";
import MenuIcon from "@mui/icons-material/Menu";
import { NavLink, useLocation } from "react-router-dom";

import { AccountMenu } from "./AccountMenu";
import { BasketDrawer } from "./BasketDrawer";
import { MobileBottomNav } from "./MobileBottomNav";
import { MobileNavDrawer } from "./MobileNavDrawer";
import { QuickSearchPopover } from "./QuickSearchPopover";
import { WishlistDrawer } from "./WishlistDrawer";
import { useWishlist } from "../../hooks/useWishlist";
import type { CartItem } from "../../../lib/types/cart";
import type { Member } from "../../../lib/types/member";

const NAV_LINKS = [
  { title: "Home", path: "/" },
  { title: "Shop", path: "/products" },
  { title: "Orders", path: "/orders" },
  { title: "Account", path: "/user" },
  { title: "Contact", path: "/help" },
];

interface NavbarProps {
  cartItems: CartItem[];
  onAdd: (item: any, quantity?: number, size?: number, color?: string) => boolean | void;
  onRemove: (item: CartItem) => void;
  onDelete: (item: CartItem) => void;
  onDeleteAll: () => void;
  onCheckout: () => void;
  member: Member | null;
  onLoginClick: () => void;
  onLogoutClick: () => void;
  basketOpen?: boolean;
  onBasketOpenChange?: (open: boolean) => void;
}

export function Navbar({
  cartItems,
  onAdd,
  onRemove,
  onDelete,
  onDeleteAll,
  onCheckout,
  member,
  onLoginClick,
  onLogoutClick,
  basketOpen,
  onBasketOpenChange,
}: NavbarProps) {
  const location = useLocation();
  const { wishlist, removeFromWishlist, clearWishlist } = useWishlist();

  const [searchAnchorEl, setSearchAnchorEl] = useState<null | HTMLElement>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [internalBasketOpen, setInternalBasketOpen] = useState(false);
  const [wishlistOpen, setWishlistOpen] = useState(false);

  const isBasketOpen = basketOpen !== undefined ? basketOpen : internalBasketOpen;
  const setEffectiveBasketOpen = (open: boolean) => {
    if (onBasketOpenChange) onBasketOpenChange(open);
    else setInternalBasketOpen(open);
  };

  const totalCartCount = cartItems.reduce((count, item) => count + item.quantity, 0);

  return (
    <>
      <Box
        sx={{
          position: "sticky",
          top: 0,
          zIndex: 1200,
          width: "100%",
          bgcolor: "rgba(243, 242, 238, 0.88)",
          backdropFilter: "blur(14px)",
          WebkitBackdropFilter: "blur(14px)",
          borderBottom: "1px solid rgba(20, 20, 19, 0.06)",
        }}
      >
        <AppBar position="static" elevation={0} sx={{ bgcolor: "transparent", color: "#141413", py: 0.6 }}>
          <Container maxWidth="lg" sx={{ px: { xs: 2, sm: 3 } }}>
            <Toolbar disableGutters sx={{ justifyContent: "space-between", minHeight: { xs: 62, md: 72 }, gap: 2 }}>
              {/* Left: Search Orb + Wordmark + Pill Navigation */}
              <Box sx={{ display: "flex", alignItems: "center", gap: { xs: 1.5, md: 2.5 } }}>
                <IconButton
                  className="kx-border-draw kx-border-draw-accent"
                  aria-label="Search footwear products"
                  onClick={(e) => setSearchAnchorEl(e.currentTarget)}
                  sx={{
                    width: 38,
                    height: 38,
                    bgcolor: "#141413",
                    color: "#FFFFFF",
                    flexShrink: 0,
                    transition: "transform 0.18s ease, background-color 0.18s ease",
                    "&:hover": { bgcolor: "#292926", transform: "scale(1.04)" },
                  }}
                >
                  <SearchIcon sx={{ fontSize: 18 }} />
                </IconButton>

                <Box
                  component={NavLink}
                  to="/"
                  sx={{ display: "inline-flex", alignItems: "baseline", textDecoration: "none", mr: { md: 1.5 } }}
                >
                  <Typography
                    component="span"
                    sx={{
                      fontFamily: '"Outfit", sans-serif',
                      fontWeight: 700,
                      fontSize: { xs: "1.35rem", md: "1.55rem" },
                      letterSpacing: "-0.04em",
                      color: "#141413",
                      lineHeight: 1,
                    }}
                  >
                    Kixora
                  </Typography>
                  <Box
                    component="span"
                    sx={{ width: 6, height: 6, borderRadius: "50%", bgcolor: "#F0522A", ml: 0.35, display: "inline-block" }}
                  />
                </Box>

                <Box
                  component="nav"
                  aria-label="Primary navigation"
                  sx={{ display: { xs: "none", md: "flex" }, alignItems: "center", gap: 0.9 }}
                >
                  {NAV_LINKS.map((item) => {
                    const isActive =
                      item.path === "/" ? location.pathname === "/" : location.pathname.startsWith(item.path);
                    return (
                      <Box
                        key={item.title}
                        className={isActive ? "kx-border-draw kx-border-draw-accent" : "kx-border-draw"}
                        component={NavLink}
                        to={item.path}
                        sx={{
                          textDecoration: "none",
                          px: 2.1,
                          py: 0.85,
                          borderRadius: "9999px",
                          fontSize: "0.84rem",
                          fontWeight: isActive ? 700 : 600,
                          letterSpacing: "-0.005em",
                          bgcolor: isActive ? "#141413" : "#FFFFFF",
                          color: isActive ? "#FFFFFF" : "#3F3E3A",
                          border: isActive ? "1px solid #141413" : "1px solid rgba(20, 20, 19, 0.08)",
                          boxShadow: isActive ? "0 4px 12px rgba(20,20,19,0.14)" : "0 1px 3px rgba(20,20,19,0.03)",
                          transition: "all 0.2s cubic-bezier(0.22, 1, 0.36, 1)",
                          whiteSpace: "nowrap",
                          "&:hover": {
                            bgcolor: isActive ? "#141413" : "#FAF9F6",
                            borderColor: isActive ? "#141413" : "rgba(20, 20, 19, 0.2)",
                            color: isActive ? "#FFFFFF" : "#141413",
                          },
                        }}
                      >
                        {item.title}
                      </Box>
                    );
                  })}
                </Box>
              </Box>

              {/* Right Action Cluster */}
              <Box sx={{ display: "flex", alignItems: "center", gap: { xs: 1, sm: 1.25 } }}>
                {wishlist.length > 0 && (
                  <IconButton
                    className="kx-border-draw"
                    aria-label="Open saved wishlist"
                    onClick={() => setWishlistOpen(true)}
                    sx={{
                      width: 38,
                      height: 38,
                      bgcolor: "#FFFFFF",
                      border: "1px solid rgba(20, 20, 19, 0.08)",
                      color: "#141413",
                      display: { xs: "none", sm: "inline-flex" },
                      "&:hover": { bgcolor: "#FAF9F6", borderColor: "rgba(20, 20, 19, 0.2)" },
                    }}
                  >
                    <Badge
                      badgeContent={wishlist.length}
                      sx={{
                        "& .MuiBadge-badge": {
                          bgcolor: "#F0522A",
                          color: "#FFFFFF",
                          fontWeight: 700,
                          fontSize: "0.65rem",
                          minWidth: 16,
                          height: 16,
                        },
                      }}
                    >
                      <FavoriteBorderIcon sx={{ fontSize: 18 }} />
                    </Badge>
                  </IconButton>
                )}

                <Button
                  className="kx-border-draw"
                  aria-label="Open shopping bag"
                  onClick={() => setEffectiveBasketOpen(true)}
                  sx={{
                    bgcolor: "#FFFFFF",
                    color: "#141413",
                    border: "1px solid rgba(20, 20, 19, 0.09)",
                    borderRadius: "9999px",
                    pl: { xs: 1.6, sm: 2.1 },
                    pr: 1.1,
                    py: 0.65,
                    minWidth: 0,
                    gap: 1.5,
                    fontSize: "0.85rem",
                    fontWeight: 700,
                    boxShadow: "0 1px 4px rgba(20,20,19,0.04)",
                    "&:hover": {
                      bgcolor: "#FAF9F6",
                      borderColor: "rgba(20, 20, 19, 0.22)",
                      boxShadow: "0 4px 14px rgba(20,20,19,0.08)",
                    },
                  }}
                >
                  <Box component="span" sx={{ lineHeight: 1 }}>
                    Bag
                  </Box>
                  <Badge
                    badgeContent={totalCartCount}
                    showZero
                    sx={{
                      "& .MuiBadge-badge": {
                        position: "static",
                        transform: "none",
                        bgcolor: totalCartCount > 0 ? "#F0522A" : "#141413",
                        color: "#FFFFFF",
                        fontWeight: 800,
                        fontSize: "0.72rem",
                        minWidth: 24,
                        height: 24,
                        borderRadius: "9999px",
                        px: 0.8,
                        transition: "background-color 0.2s ease",
                      },
                    }}
                  />
                </Button>

                <AccountMenu member={member} onLoginClick={onLoginClick} onLogoutClick={onLogoutClick} />

                <IconButton
                  aria-label="Toggle navigation menu"
                  sx={{
                    color: "#141413",
                    bgcolor: "#FFFFFF",
                    border: "1px solid rgba(20,20,19,0.08)",
                    display: { xs: "flex", md: "none" },
                    width: 38,
                    height: 38,
                  }}
                  onClick={() => setMobileOpen(true)}
                >
                  <MenuIcon sx={{ fontSize: 19 }} />
                </IconButton>
              </Box>
            </Toolbar>
          </Container>
        </AppBar>
      </Box>

      <QuickSearchPopover anchorEl={searchAnchorEl} onClose={() => setSearchAnchorEl(null)} />
      <MobileNavDrawer open={mobileOpen} onClose={() => setMobileOpen(false)} links={NAV_LINKS} />
      <MobileBottomNav cartItems={cartItems} onOpenBasket={() => setEffectiveBasketOpen(true)} />

      <BasketDrawer
        open={isBasketOpen}
        onClose={() => setEffectiveBasketOpen(false)}
        cartItems={cartItems}
        onAdd={onAdd}
        onRemove={onRemove}
        onDelete={onDelete}
        onDeleteAll={onDeleteAll}
        onCheckout={() => {
          setEffectiveBasketOpen(false);
          onCheckout();
        }}
      />

      <WishlistDrawer
        open={wishlistOpen}
        onClose={() => setWishlistOpen(false)}
        wishlist={wishlist}
        onRemove={removeFromWishlist}
        onClear={clearWishlist}
        onAddToCart={onAdd}
      />
    </>
  );
}
