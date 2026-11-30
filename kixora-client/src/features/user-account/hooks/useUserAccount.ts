import { useCallback, useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import MemberService from "../../../app/services/MemberService";
import OrderService from "../../../app/services/OrderService";
import { useGlobals } from "../../../app/hooks/useGlobals";
import { useWishlist } from "../../../app/hooks/useWishlist";
import { useStoreRules } from "../../../app/hooks/useStoreRules";
import { OrderStatus } from "../../../lib/enums/common.enum";
import { ORDER_STATUS_GROUPS } from "../../../lib/orderStatus";
import type { Member, MemberUpdateInput } from "../../../lib/types/member";
import type { Order } from "../../../lib/types/order";
import { sweetErrorAlert, sweetTopSuccessAlert } from "../../../lib/sweetAlert";
import {
  ACCOUNT_TABS,
  type AccountTabKey,
  type FitPreferencesFormState,
  type ProfileFormState,
} from "../types";

const ALLOWED_AVATAR_MIME = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);
const MAX_AVATAR_BYTES = 5 * 1024 * 1024;

function isAccountTabKey(val: string | null): val is AccountTabKey {
  return Boolean(val && ACCOUNT_TABS.some((t) => t.key === val));
}

function getApiErrorMessage(err: unknown, fallback: string): string {
  if (typeof err === "object" && err !== null) {
    const maybeResp = (err as { response?: { data?: { message?: string } }; message?: string });
    if (maybeResp.response?.data?.message) return maybeResp.response.data.message;
    if (maybeResp.message) return maybeResp.message;
  }
  return fallback;
}

const memberService = new MemberService();
const orderService = new OrderService();

export function useUserAccount(propMember?: Member | null) {
  const { authMember, setAuthMember, orderBuilder } = useGlobals();
  const member = propMember || authMember || null;
  const location = useLocation();
  const navigate = useNavigate();

  const { wishlist, toggleWishlist } = useWishlist();
  const { rules, loading: rulesLoading, freeDeliveryThreshold, deliveryFee, returnDays } =
    useStoreRules();

  const activeTab: AccountTabKey = useMemo(() => {
    const param = new URLSearchParams(location.search).get("tab");
    return isAccountTabKey(param) ? param : "profile";
  }, [location.search]);

  const setActiveTab = useCallback(
    (tab: AccountTabKey) => {
      const params = new URLSearchParams(location.search);
      params.set("tab", tab);
      navigate(`${location.pathname}?${params.toString()}`, { replace: true });
    },
    [location.pathname, location.search, navigate]
  );

  const [profileForm, setProfileForm] = useState<ProfileFormState>({
    memberNick: member?.memberNick || "",
    memberPhone: member?.memberPhone?.startsWith("G_") ? "" : member?.memberPhone || "",
    memberAddress: member?.memberAddress || "",
    memberDesc: member?.memberDesc || "",
  });

  const [fitForm, setFitForm] = useState<FitPreferencesFormState>({
    memberPreferredSize: member?.memberPreferredSize ?? null,
    memberPreferredCollections: member?.memberPreferredCollections ?? [],
    memberPreferredColors: member?.memberPreferredColors ?? [],
  });

  const syncFormState = useCallback((m: Member) => {
    setProfileForm({
      memberNick: m.memberNick || "",
      memberPhone: m.memberPhone?.startsWith("G_") ? "" : m.memberPhone || "",
      memberAddress: m.memberAddress || "",
      memberDesc: m.memberDesc || "",
    });
    setFitForm({
      memberPreferredSize: m.memberPreferredSize ?? null,
      memberPreferredCollections: m.memberPreferredCollections ?? [],
      memberPreferredColors: m.memberPreferredColors ?? [],
    });
  }, []);

  // Refresh latest member detail on mount when authenticated so hasPassword & fit prefs are synced
  useEffect(() => {
    if (!authMember?._id) return;
    let active = true;
    memberService
      .getMemberDetail()
      .then((fresh) => {
        if (!active) return;
        setAuthMember(fresh);
        syncFormState(fresh);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [authMember?._id, setAuthMember, syncFormState]);

  const [ordersState, setOrdersState] = useState<{
    memberId: string | null;
    items: Order[];
  }>({ memberId: null, items: [] });

  const ordersLoading = Boolean(member?._id && ordersState.memberId !== member._id);
  const recentOrders = member?._id && ordersState.memberId === member._id ? ordersState.items : [];

  useEffect(() => {
    const memberId = member?._id;
    if (!memberId) return;
    let active = true;

    Promise.allSettled([
      orderService.getMyOrders({ page: 1, limit: 6, orderStatus: ORDER_STATUS_GROUPS.pending }),
      orderService.getMyOrders({ page: 1, limit: 6, orderStatus: ORDER_STATUS_GROUPS.active }),
      orderService.getMyOrders({ page: 1, limit: 6, orderStatus: [OrderStatus.DELIVERED] }),
    ]).then((results) => {
      if (!active) return;
      const combined: Order[] = [];
      for (const r of results) {
        if (r.status === "fulfilled" && Array.isArray(r.value)) {
          combined.push(...r.value);
        }
      }
      combined.sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
      setOrdersState({ memberId, items: combined });
    });

    return () => {
      active = false;
    };
  }, [member?._id, orderBuilder]);

  const [savingProfile, setSavingProfile] = useState(false);
  const [savingFit, setSavingFit] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);

  const showToast = useCallback((severity: "success" | "error", message: string) => {
    if (severity === "error") {
      void sweetErrorAlert(message);
    } else {
      void sweetTopSuccessAlert(message, 2800);
    }
  }, []);

  const saveProfile = useCallback(async () => {
    const trimmedNick = profileForm.memberNick.trim();
    if (trimmedNick.length < 2) {
      showToast("error", "Nickname must be at least 2 characters long.");
      return;
    }
    setSavingProfile(true);
    try {
      const payload: MemberUpdateInput = {
        memberNick: trimmedNick,
        memberPhone: profileForm.memberPhone.trim(),
        memberAddress: profileForm.memberAddress.trim(),
        memberDesc: profileForm.memberDesc.trim(),
      };
      const updated = await memberService.updateMember(payload);
      setAuthMember(updated);
      showToast("success", "Profile & delivery details saved.");
    } catch (err) {
      showToast("error", getApiErrorMessage(err, "Unable to save profile updates."));
    } finally {
      setSavingProfile(false);
    }
  }, [profileForm, setAuthMember, showToast]);

  const saveFitPreferences = useCallback(async () => {
    setSavingFit(true);
    try {
      const updated = await memberService.patchMe({
        memberPreferredSize: fitForm.memberPreferredSize,
        memberPreferredCollections: fitForm.memberPreferredCollections,
        memberPreferredColors: fitForm.memberPreferredColors,
      });
      setAuthMember(updated);
      showToast("success", "Fit preferences updated & synced with AI concierge.");
    } catch (err) {
      showToast("error", getApiErrorMessage(err, "Unable to save fit preferences."));
    } finally {
      setSavingFit(false);
    }
  }, [fitForm, setAuthMember, showToast]);

  const uploadAvatar = useCallback(
    async (file: File) => {
      if (!ALLOWED_AVATAR_MIME.has(file.type)) {
        showToast("error", "Please select a JPG, PNG, WEBP, or GIF image.");
        return;
      }
      if (file.size > MAX_AVATAR_BYTES) {
        showToast("error", "Avatar image must be smaller than 5 MB.");
        return;
      }
      setUploadingAvatar(true);
      try {
        const updated = await memberService.updateMember({ memberImage: file });
        setAuthMember(updated);
        showToast("success", "Profile avatar updated.");
      } catch (err) {
        showToast("error", getApiErrorMessage(err, "Avatar upload failed."));
      } finally {
        setUploadingAvatar(false);
      }
    },
    [setAuthMember, showToast]
  );

  const changePassword = useCallback(
    async (currentPassword: string | undefined, newPassword: string): Promise<boolean> => {
      setChangingPassword(true);
      try {
        const updated = await memberService.changePassword({
          ...(currentPassword ? { currentPassword } : {}),
          newPassword,
        });
        setAuthMember(updated);
        showToast("success", "Password updated cleanly. Older sessions revoked.");
        return true;
      } catch (err) {
        showToast("error", getApiErrorMessage(err, "Could not update password."));
        return false;
      } finally {
        setChangingPassword(false);
      }
    },
    [setAuthMember, showToast]
  );

  const handleLogout = useCallback(async () => {
    try {
      await memberService.logout();
    } catch {
      // clear local session regardless
    } finally {
      setAuthMember(null);
      navigate("/", { replace: true });
    }
  }, [navigate, setAuthMember]);

  return {
    member,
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
    rulesLoading,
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
  };
}
