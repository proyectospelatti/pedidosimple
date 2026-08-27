import { Badge, Box, Button, Chip, Paper, Stack, Tab, Tabs, Typography } from "@mui/material";
import { alpha } from "@mui/material/styles";

// Escala visual compartida: controles 10 px, cajas 14 px y diálogos 18 px.
// Los elementos circulares (avatares, estados y pills) conservan su forma propia.
const CONTROL_RADIUS = 1.25;
const CARD_RADIUS = 1.75;

export function PrimaryButton({ children, small, full, disabled, onClick, sx, ...rest }) {
  return (
    <Button
      variant="contained"
      color="primary"
      size={small ? "small" : "medium"}
      fullWidth={!!full}
      disabled={disabled}
      onClick={onClick}
      sx={{
        minHeight: small ? 40 : 44,
        fontWeight: 700,
        borderRadius: CONTROL_RADIUS,
        px: small ? 2 : 2.5,
        boxShadow: "0 10px 24px rgba(37, 80, 138, 0.22)",
        ...sx,
      }}
      {...rest}
    >
      {children}
    </Button>
  );
}

export function SecondaryButton({ children, small, full, disabled, onClick, sx, ...rest }) {
  return (
    <Button
      variant="outlined"
      color="inherit"
      size={small ? "small" : "medium"}
      fullWidth={!!full}
      disabled={disabled}
      onClick={onClick}
      sx={{
        minHeight: small ? 40 : 44,
        color: "text.primary",
        borderColor: "divider",
        fontWeight: 650,
        borderRadius: CONTROL_RADIUS,
        px: small ? 2 : 2.5,
        backgroundColor: (theme) => theme.palette.mode === "dark" ? alpha("#fff", 0.06) : "rgba(255,255,255,0.72)",
        '&:hover': {
          borderColor: "text.secondary",
          backgroundColor: (theme) => theme.palette.mode === "dark" ? alpha("#fff", 0.1) : "rgba(255,255,255,0.92)",
        },
        ...sx,
      }}
      {...rest}
    >
      {children}
    </Button>
  );
}

export function DangerButton({ children, small, full, disabled, onClick, ghost, sx, ...rest }) {
  if (ghost) {
    return (
      <Button
        variant="text"
        color="error"
        size={small ? "small" : "medium"}
        fullWidth={!!full}
        disabled={disabled}
        onClick={onClick}
        sx={{ minHeight: small ? 40 : 44, fontWeight: 700, borderRadius: CONTROL_RADIUS, ...sx }}
        {...rest}
      >
        {children}
      </Button>
    );
  }

  return (
    <Button
      variant="outlined"
      color="error"
      size={small ? "small" : "medium"}
      fullWidth={!!full}
      disabled={disabled}
      onClick={onClick}
      sx={{
        minHeight: small ? 40 : 44,
        borderRadius: CONTROL_RADIUS,
        backgroundColor: (theme) => alpha(theme.palette.error.main, theme.palette.mode === "dark" ? 0.16 : 0.1),
        borderColor: (theme) => alpha(theme.palette.error.main, 0.45),
        color: "error.main",
        fontWeight: 700,
        '&:hover': {
          backgroundColor: (theme) => alpha(theme.palette.error.main, theme.palette.mode === "dark" ? 0.22 : 0.14),
          borderColor: (theme) => alpha(theme.palette.error.main, 0.62),
        },
        ...sx,
      }}
      {...rest}
    >
      {children}
    </Button>
  );
}

const CHIP_TONES = {
  green: { bg: "#edf8f1", fg: "#1a6937", border: "#b7d9c3" },
  red: { bg: "#fdeeee", fg: "#8e2323", border: "#e3bbbb" },
  blue: { bg: "#ecf2ff", fg: "#174b8a", border: "#bfd0ec" },
  gray: { bg: "#f1f1ef", fg: "#474744", border: "#d4d4cf" },
  amber: { bg: "#fff6e9", fg: "#7a520d", border: "#e8d1a8" },
  purple: { bg: "#f0ecff", fg: "#55439c", border: "#cec5ef" },
  teal: { bg: "#ecf7f4", fg: "#176456", border: "#b9ddd6" },
};

export function StatusChip({ tone = "gray", small, children, sx, ...rest }) {
  const colors = CHIP_TONES[tone] || CHIP_TONES.gray;
  return (
    <Chip
      label={children}
      size={small ? "small" : "medium"}
      sx={{
        borderRadius: 1,
        backgroundColor: colors.bg,
        color: colors.fg,
        border: `1px solid ${colors.border}`,
        fontWeight: 600,
        fontSize: small ? 11 : 12,
        height: small ? 22 : 26,
        '& .MuiChip-label': { px: small ? 1 : 1.2 },
        ...sx,
      }}
      {...rest}
    />
  );
}

export function AppCard({ children, sx, ...rest }) {
  return (
    <Paper
      elevation={0}
      sx={{
        borderRadius: CARD_RADIUS,
        border: "1px solid",
        borderColor: "divider",
        backgroundColor: (theme) => theme.palette.mode === "dark" ? "rgba(26,26,24,0.9)" : "rgba(255,255,255,0.92)",
        backdropFilter: "blur(14px)",
        WebkitBackdropFilter: "blur(14px)",
        boxShadow: (theme) => theme.palette.mode === "dark"
          ? "0 4px 12px rgba(0,0,0,0.24)"
          : "0 14px 34px rgba(31,63,110,0.08)",
        ...sx,
      }}
      {...rest}
    >
      {children}
    </Paper>
  );
}

export function SectionHeader({ title, subtitle, actions, sx }) {
  return (
    <Stack
      direction={{ xs: "column", sm: "row" }}
      justifyContent="space-between"
      alignItems={{ xs: "flex-start", sm: "center" }}
      gap={1.1}
      sx={sx}
    >
      <Box>
        <Typography variant="h5" sx={{ fontWeight: 760, lineHeight: 1.16 }}>
          {title}
        </Typography>
        {subtitle && (
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.4 }}>
            {subtitle}
          </Typography>
        )}
      </Box>
      {actions && <Box sx={{ width: { xs: "100%", sm: "auto" } }}>{actions}</Box>}
    </Stack>
  );
}

export function ResponsiveTabs({ tabs, value, onChange, sx }) {
  const activeIndex = Math.max(0, tabs.findIndex((t) => t.id === value));

  return (
    <Tabs
      value={activeIndex}
      onChange={(_, i) => onChange(tabs[i].id)}
      variant="standard"
      sx={{
        minHeight: 42,
        border: "1px solid",
        borderColor: "divider",
        borderRadius: CONTROL_RADIUS,
        backgroundColor: (theme) => theme.palette.mode === "dark" ? alpha("#fff", 0.06) : "rgba(255,255,255,0.72)",
        px: 0.6,
        py: 0.5,
        '& .MuiTabs-indicator': { display: "none" },
        '& .MuiTabs-flexContainer': { gap: 0.5, minHeight: 36 },
        '& .MuiTabs-scroller': { overflow: "visible !important" },
        '& .MuiTabs-scrollButtons': { display: "none !important" },
        '& .MuiTab-root': {
          minHeight: 36,
          borderRadius: CONTROL_RADIUS,
          px: 1.7,
          color: "text.secondary",
        },
        '& .MuiTab-root.Mui-selected': {
          color: "text.primary",
          backgroundColor: "background.paper",
          boxShadow: "0 6px 16px rgba(75,49,22,0.1)",
        },
        ...sx,
      }}
    >
      {tabs.map((t) => (
        <Tab
          key={t.id}
          disableRipple
          label={
            t.badge > 0 ? (
              <Badge
                color="error"
                badgeContent={t.badge}
                max={99}
                sx={{ '& .MuiBadge-badge': { fontSize: 10, minWidth: 16, height: 16 } }}
              >
                <Box component="span" sx={{ pr: 1.5 }}>{t.label}</Box>
              </Badge>
            ) : (
              t.label
            )
          }
        />
      ))}
    </Tabs>
  );
}
