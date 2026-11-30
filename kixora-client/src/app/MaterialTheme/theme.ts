import { createTheme, responsiveFontSizes } from "@mui/material/styles";

export const KX_TOKENS = {
  bg: "#F3F2EE",
  bgSoft: "#EBE9E3",
  surface: "#FFFFFF",
  well: "#ECEAE3",
  ink: "#141413",
  muted: "#6F6D66",
  subtle: "#96938A",
  border: "rgba(20, 20, 19, 0.08)",
  borderStrong: "rgba(20, 20, 19, 0.16)",
  accent: "#F0522A",
  accentHover: "#DC411A",
  accentSoft: "rgba(240, 82, 42, 0.10)",
  success: "#15803D",
};

let customTheme = createTheme({
  palette: {
    mode: "light",
    primary: {
      main: KX_TOKENS.ink,
      light: "#2A2A27",
      dark: "#090908",
      contrastText: "#FFFFFF",
    },
    secondary: {
      main: KX_TOKENS.accent,
      light: "#FF6F4B",
      dark: KX_TOKENS.accentHover,
      contrastText: "#FFFFFF",
    },
    background: {
      default: KX_TOKENS.bg,
      paper: KX_TOKENS.surface,
    },
    text: {
      primary: KX_TOKENS.ink,
      secondary: KX_TOKENS.muted,
    },
    divider: KX_TOKENS.border,
  },
  typography: {
    fontFamily: ['"Plus Jakarta Sans"', '"Inter"', "sans-serif"].join(","),
    h1: {
      fontFamily: ['"Outfit"', '"Plus Jakarta Sans"', "sans-serif"].join(","),
      fontWeight: 700,
      letterSpacing: "-0.035em",
      color: KX_TOKENS.ink,
    },
    h2: {
      fontFamily: ['"Outfit"', '"Plus Jakarta Sans"', "sans-serif"].join(","),
      fontWeight: 700,
      letterSpacing: "-0.03em",
      color: KX_TOKENS.ink,
    },
    h3: {
      fontFamily: ['"Outfit"', '"Plus Jakarta Sans"', "sans-serif"].join(","),
      fontWeight: 700,
      letterSpacing: "-0.025em",
      color: KX_TOKENS.ink,
    },
    h4: {
      fontFamily: ['"Outfit"', '"Plus Jakarta Sans"', "sans-serif"].join(","),
      fontWeight: 700,
      letterSpacing: "-0.02em",
      color: KX_TOKENS.ink,
    },
    h5: {
      fontFamily: ['"Outfit"', '"Plus Jakarta Sans"', "sans-serif"].join(","),
      fontWeight: 700,
      color: KX_TOKENS.ink,
    },
    h6: {
      fontFamily: ['"Outfit"', '"Plus Jakarta Sans"', "sans-serif"].join(","),
      fontWeight: 700,
      color: KX_TOKENS.ink,
    },
    button: {
      fontFamily: ['"Plus Jakarta Sans"', "sans-serif"].join(","),
      fontWeight: 600,
      textTransform: "none",
      letterSpacing: "0.005em",
    },
  },
  shape: {
    borderRadius: 10,
  },
  components: {
    MuiButton: {
      styleOverrides: {
        root: {
          borderRadius: 9999,
          padding: "10px 22px",
          transition: "all 0.22s cubic-bezier(0.22, 1, 0.36, 1)",
          boxShadow: "none",
          "&:hover": {
            boxShadow: "0 6px 18px rgba(20, 20, 19, 0.10)",
          },
        },
        contained: {
          fontWeight: 700,
          backgroundColor: KX_TOKENS.ink,
          color: "#FFFFFF",
          "&:hover": {
            backgroundColor: "#292926",
          },
        },
        outlined: {
          borderColor: KX_TOKENS.borderStrong,
          color: KX_TOKENS.ink,
          backgroundColor: "#FFFFFF",
          "&:hover": {
            borderColor: KX_TOKENS.ink,
            backgroundColor: "#FAF9F6",
          },
        },
      },
    },
    MuiCard: {
      styleOverrides: {
        root: {
          borderRadius: 20,
          boxShadow: "0 2px 10px rgba(20, 20, 19, 0.03)",
          border: `1px solid ${KX_TOKENS.border}`,
          backgroundColor: KX_TOKENS.surface,
          transition: "all 0.25s cubic-bezier(0.22, 1, 0.36, 1)",
          "&:hover": {
            borderColor: KX_TOKENS.borderStrong,
            boxShadow: "0 14px 32px rgba(20, 20, 19, 0.07)",
          },
        },
      },
    },
    MuiChip: {
      styleOverrides: {
        root: {
          borderRadius: 9999,
          fontWeight: 600,
        },
      },
    },
  },
});

customTheme = responsiveFontSizes(customTheme);

export default customTheme;
