/**
 * ============================================================================
 * App.tsx - Root Application Component & Layout Shell
 * ============================================================================
 */

import { useState, useEffect, lazy, Suspense } from "react";
import {
  BrowserRouter as Router,
  Routes,
  Route,
  Navigate,
  useLocation,
  useNavigate,
  useNavigationType,
} from "react-router-dom";
import { ThemeProvider, CssBaseline, GlobalStyles, Box, CircularProgress } from "@mui/material";
import customTheme from "./MaterialTheme/theme";

import { Navbar } from "./components/headers/Navbar";
import { Footer } from "./components/footers/Footer";
import { CursorFollower } from "./components/motion/CursorFollower";
import { AuthModal } from "./components/auth/AuthModal";
import { CheckoutModal, type CheckoutRequest } from "./components/checkout/CheckoutModal";
import { AIAssistantDrawer, AIConfirmOrderModal } from "../features/ai-assistant";
import PaymentService from "./services/PaymentService";
import { UnsubscribePage } from "./screens/UnsubscribePage";
import { ResetPasswordPage } from "./screens/AccountLinkPages";
import type { CartItem } from "../lib/types/cart";

const HomePage = lazy(() => import("./screens/homePage").then((m) => ({ default: m.HomePage })));
const ProductsPage = lazy(() => import("./screens/productsPage").then((m) => ({ default: m.ProductsPage })));
const OrdersPage = lazy(() => import("./screens/ordersPage").then((m) => ({ default: m.OrdersPage })));
const UserPage = lazy(() => import("./screens/userPage").then((m) => ({ default: m.UserPage })));
const HelpPage = lazy(() => import("./screens/helpPage").then((m) => ({ default: m.HelpPage })));

import { useBasket } from "./hooks/useBasket";
import { useGlobals } from "./hooks/useGlobals";
import { useStoreRules } from "./hooks/useStoreRules";
import MemberService from "./services/MemberService";
import OrderService from "./services/OrderService";
import { sweetTopSuccessAlert, sweetErrorAlert, sweetTopSmallSuccessAlert } from "../lib/sweetAlert";

function ScrollToTopOnRouteChange() {
  const { pathname } = useLocation();
  const navigationType = useNavigationType();
  useEffect(() => {
    if (navigationType !== "POP") window.scrollTo(0, 0);
  }, [pathname, navigationType]);
  return null;
}

function RouteBasketSync({
  syncCart,
}: {
  syncCart: (force?: boolean) => Promise<{ items: CartItem[]; notes: string[] }>;
}) {
  const { pathname } = useLocation();
  useEffect(() => {
    if (pathname.startsWith("/orders")) {
      syncCart(false).then(({ notes }) => {
        if (notes.length) sweetErrorAlert(`Your bag was updated:\n${notes.join("\n")}`);
      });
    }
  }, [pathname, syncCart]);
  return null;
}

function AppShell() {
  const navigate = useNavigate();
  useStoreRules();
  const { cartItems, onAdd, onRemove, onDelete, onDeleteAll, syncCart } = useBasket();
  const { authMember, setAuthMember, setOrderBuilder } = useGlobals();

  const [authOpen, setAuthOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [basketOpen, setBasketOpen] = useState(false);

  useEffect(() => {
    const memberJson = localStorage.getItem("member_data");
    if (memberJson) {
      new MemberService()
        .getMemberDetail()
        .then((data) => setAuthMember(data))
        .catch(() => setAuthMember(null));
    }
  }, [setAuthMember]);

  const handleLogout = async () => {
    try {
      await new MemberService().logout();
      setAuthMember(null);
      sweetTopSmallSuccessAlert("Successfully logged out!");
    } catch {
      setAuthMember(null);
    }
  };

  const handleCheckoutClick = async () => {
    if (!authMember) {
      sweetErrorAlert("Please sign in to place your luxury footwear order!");
      setAuthOpen(true);
      return;
    }

    if (cartItems.length === 0) {
      sweetErrorAlert("Your shopping bag is empty!");
      return;
    }

    const { items, notes } = await syncCart(true);
    if (notes.length) {
      sweetErrorAlert(`Your bag was updated before checkout:\n${notes.join("\n")}`);
      if (!items.length) return;
    }
    setCheckoutOpen(true);
  };

  const handleBasketOpenChange = (open: boolean) => {
    setBasketOpen(open);
    if (open) {
      syncCart(true).then(({ notes }) => {
        if (notes.length) sweetErrorAlert(`Your bag was updated:\n${notes.join("\n")}`);
      });
    }
  };

  const handleConfirmOrder = async ({ shipping, paymentMethod, couponCode }: CheckoutRequest) => {
    try {
      const createdOrder = await new OrderService().createOrder(cartItems, shipping, couponCode);
      onDeleteAll();
      setOrderBuilder(new Date());

      let tab = "paused";
      if (paymentMethod === "TEST") {
        try {
          await new PaymentService().payWithTestProvider(createdOrder._id);
          tab = "process";
          sweetTopSuccessAlert("Order placed and test payment confirmed!", 3000);
        } catch {
          sweetErrorAlert("Order placed, but the test payment failed. You can retry from your orders.");
        }
      } else {
        sweetTopSuccessAlert("Order placed! The store will confirm your payment.", 3000);
      }
      navigate(`/orders?tab=${tab}`);
    } catch (err: any) {
      if (err.response?.status === 401) {
        setAuthMember(null);
        sweetErrorAlert("Session expired. Please sign in again.");
        setAuthOpen(true);
        throw new Error("Session expired. Please sign in again.");
      }
      const msg = err.response?.data?.message || "Order placement failed.";
      sweetErrorAlert(msg);
      throw new Error(msg);
    }
  };

  return (
    <>
      <ScrollToTopOnRouteChange />
      <RouteBasketSync syncCart={syncCart} />
      <Box sx={{ display: "flex", flexDirection: "column", minHeight: "100vh", bgcolor: "#F3F2EE" }}>
        <Navbar
          cartItems={cartItems}
          onAdd={onAdd}
          onRemove={onRemove}
          onDelete={onDelete}
          onDeleteAll={onDeleteAll}
          onCheckout={handleCheckoutClick}
          member={authMember}
          onLoginClick={() => setAuthOpen(true)}
          onLogoutClick={handleLogout}
          basketOpen={basketOpen}
          onBasketOpenChange={handleBasketOpenChange}
        />

        <Box component="main" sx={{ flexGrow: 1, bgcolor: "#F3F2EE" }}>
          <Suspense
            fallback={
              <Box
                sx={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  minHeight: "60vh",
                  bgcolor: "#F3F2EE",
                }}
              >
                <CircularProgress size={36} sx={{ color: "#141413" }} />
              </Box>
            }
          >
            <Routes>
              <Route path="/" element={<HomePage onAdd={onAdd} />} />
              <Route path="/products/*" element={<ProductsPage onAdd={onAdd} />} />
              <Route path="/orders" element={<OrdersPage onLoginClick={() => setAuthOpen(true)} />} />
              <Route path="/user" element={<UserPage member={authMember} onLoginClick={() => setAuthOpen(true)} onAdd={onAdd} />} />
              <Route path="/member-page" element={<Navigate to="/user" replace />} />
              <Route path="/help" element={<HelpPage />} />
              <Route path="/unsubscribe" element={<UnsubscribePage />} />
              <Route path="/reset-password" element={<ResetPasswordPage onLoginClick={() => setAuthOpen(true)} />} />
            </Routes>
          </Suspense>
        </Box>

        <Footer />

        <AuthModal
          open={authOpen}
          onClose={() => setAuthOpen(false)}
          onSuccess={(member) => {
            setAuthMember(member);
            sweetTopSuccessAlert(`Welcome back, ${member?.memberNick || "Member"}! ✨`);
          }}
        />

        <CheckoutModal
          open={checkoutOpen}
          onClose={() => setCheckoutOpen(false)}
          cartItems={cartItems}
          member={authMember}
          onConfirmOrder={handleConfirmOrder}
        />

        <AIAssistantDrawer
          cartItems={cartItems}
          onAdd={onAdd}
          onDeleteAll={onDeleteAll}
          openBasketDrawer={() => setBasketOpen(true)}
          openAuthModal={() => setAuthOpen(true)}
          triggerOrdersRefresh={() => setOrderBuilder(new Date())}
        />
        <AIConfirmOrderModal />
        <CursorFollower />
      </Box>
    </>
  );
}

export default function App() {
  return (
    <ThemeProvider theme={customTheme}>
      <CssBaseline />
      <GlobalStyles styles={{ "html, body": { overflowX: "clip", touchAction: "pan-x pan-y" } }} />
      <Router>
        <AppShell />
      </Router>
    </ThemeProvider>
  );
}
