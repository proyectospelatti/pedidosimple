import { alpha, createTheme } from "@mui/material/styles";

const paletteByMode = {
  light: {
    background: {
      default: "#f8f8f7",
      paper: "#ffffff",
    },
    text: {
      primary: "#171716",
      secondary: "#474744",
    },
    primary: {
      main: "#3f6fb5",
      light: "#6d93cb",
      dark: "#2f5690",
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
    divider: alpha("#171716", 0.18),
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

  return createTheme({
    palette: {
      mode,
      ...palette,
    },
    shape: {
      borderRadius: 10,
    },
    typography: {
      fontFamily: '"Manrope", "Segoe UI", sans-serif',
      button: {
        textTransform: "none",
        fontWeight: 700,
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
            minHeight: 40,
            paddingInline: 14,
            '&:focus-visible': {
              outline: `2px solid ${alpha(palette.primary.main, 0.55)}`,
              outlineOffset: 1,
            },
          },
          containedPrimary: {
            background: palette.primary.main,
            color: palette.primary.contrastText,
            border: `1px solid ${alpha(palette.primary.dark, 0.52)}`,
            '&:hover': {
              background: palette.primary.dark,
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
            height: 2,
            borderRadius: 999,
          },
        },
      },
    },
  });
}
