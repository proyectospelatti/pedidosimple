import { alpha, createTheme } from "@mui/material/styles";

const paletteByMode = {
  light: {
    background: {
      default: "#f7f9fd",
      paper: "#ffffff",
    },
    text: {
      primary: "#17233d",
      secondary: "#526078",
    },
    primary: {
      main: "#315d99",
      light: "#6288bf",
      dark: "#244a7e",
      contrastText: "#f5f8ff",
    },
    secondary: {
      main: "#f1f1ef",
      contrastText: "#171716",
    },
    success: {
      main: "#2f8c54",
      contrastText: "#edf8f1",
    },
    error: {
      main: "#c45151",
      contrastText: "#fdeeee",
    },
    info: {
      main: "#3d6fae",
      contrastText: "#eef4ff",
    },
    divider: alpha("#355174", 0.16),
  },
  dark: {
    background: {
      default: "#121211",
      paper: "#1a1a18",
    },
    text: {
      primary: "#f3f3f0",
      secondary: "#c9c9c3",
    },
    primary: {
      main: "#7a9fd6",
      light: "#a3bee4",
      dark: "#5f86be",
      contrastText: "#101521",
    },
    secondary: {
      main: "#232320",
      contrastText: "#f3f3f0",
    },
    success: {
      main: "#88c9a3",
      contrastText: "#12211a",
    },
    error: {
      main: "#de8f8f",
      contrastText: "#2c1414",
    },
    info: {
      main: "#9db8df",
      contrastText: "#141d2a",
    },
    divider: alpha("#f3f3f0", 0.22),
  },
};

export function createAppTheme(mode = "light") {
  const palette = paletteByMode[mode] || paletteByMode.light;
  const primaryGradient = mode === "dark"
    ? "linear-gradient(135deg, #6f97d4 0%, #5f86be 100%)"
    : "linear-gradient(135deg, #3E73B9 0%, #28558F 100%)";

  return createTheme({
    palette: {
      mode,
      ...palette,
    },
    shape: {
      borderRadius: 12,
    },
    typography: {
      fontFamily: '"Nunito", ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
      h4: {
        fontWeight: 800,
        lineHeight: 1.15,
        letterSpacing: -0.4,
      },
      h5: {
        fontWeight: 760,
        lineHeight: 1.18,
        letterSpacing: -0.2,
      },
      h6: {
        fontWeight: 720,
        lineHeight: 1.22,
      },
      body1: {
        fontSize: "1rem",
        lineHeight: 1.55,
      },
      body2: {
        fontSize: "0.92rem",
        lineHeight: 1.5,
      },
      button: {
        textTransform: "none",
        fontWeight: 700,
        letterSpacing: 0.1,
      },
    },
    components: {
      MuiCssBaseline: {
        styleOverrides: {
          ":root": { colorScheme: mode },
        },
      },
      MuiPaper: {
        styleOverrides: {
          root: {
            border: `1px solid ${palette.divider}`,
            backgroundImage: "none",
          },
        },
      },
      MuiButton: {
        defaultProps: {
          disableElevation: true,
        },
        styleOverrides: {
          root: {
            borderRadius: 10,
            minHeight: 44,
            paddingInline: 16,
            fontWeight: 700,
            '&:focus-visible': {
              outline: `3px solid ${alpha(palette.primary.main, 0.4)}`,
              outlineOffset: 2,
            },
          },
          containedPrimary: {
            background: primaryGradient,
            color: palette.primary.contrastText,
            border: `1px solid ${alpha(palette.primary.dark, 0.52)}`,
            '&:hover': {
              filter: "brightness(0.97)",
              background: primaryGradient,
            },
            '&.Mui-disabled': {
              background: alpha(palette.primary.main, 0.5),
              color: alpha(palette.primary.contrastText, 0.86),
            },
          },
          outlined: {
            borderColor: palette.divider,
            backgroundColor: mode === "dark" ? alpha("#fff", 0.02) : alpha("#fff", 0.88),
            '&:hover': {
              borderColor: alpha(palette.text.secondary, 0.62),
              backgroundColor: mode === "dark" ? alpha("#fff", 0.05) : "#fff",
            },
          },
          sizeSmall: {
            minHeight: 38,
            paddingInline: 12,
          },
        },
      },
      MuiChip: {
        styleOverrides: {
          root: {
            borderRadius: 999,
            fontWeight: 600,
          },
        },
      },
      MuiTab: {
        styleOverrides: {
          root: {
            textTransform: "none",
            fontWeight: 600,
            minHeight: 42,
            paddingInline: 12,
          },
        },
      },
      MuiTabs: {
        styleOverrides: {
          indicator: {
            height: 0,
            borderRadius: 999,
          },
        },
      },
    },
  });
}
