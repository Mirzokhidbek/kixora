import { Box, Drawer, List, ListItem, ListItemButton, ListItemText, Typography } from "@mui/material";
import { NavLink } from "react-router-dom";

interface MobileNavDrawerProps {
  open: boolean;
  onClose: () => void;
  links: { title: string; path: string }[];
}

export function MobileNavDrawer({ open, onClose, links }: MobileNavDrawerProps) {
  return (
    <Drawer
      anchor="right"
      open={open}
      onClose={onClose}
      slotProps={{
        paper: {
          sx: { width: 290, bgcolor: "#F3F2EE", color: "#141413", p: 3 },
        },
      }}
    >
      <Box sx={{ mb: 4, display: "flex", alignItems: "baseline" }}>
        <Typography variant="h5" sx={{ fontFamily: '"Outfit", sans-serif', fontWeight: 700, letterSpacing: "-0.03em" }}>
          Kixora
        </Typography>
        <Box component="span" sx={{ width: 6, height: 6, borderRadius: "50%", bgcolor: "#F0522A", ml: 0.4 }} />
      </Box>

      <List sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
        {links.map((item) => (
          <ListItem key={item.title} disablePadding>
            <ListItemButton
              component={NavLink}
              to={item.path}
              onClick={onClose}
              sx={{
                borderRadius: "14px",
                py: 1.2,
                bgcolor: "#FFFFFF",
                border: "1px solid rgba(20, 20, 19, 0.06)",
                "&.active": { bgcolor: "#141413", color: "#FFFFFF" },
              }}
            >
              <ListItemText primary={<Typography sx={{ fontWeight: 700, fontSize: "0.96rem" }}>{item.title}</Typography>} />
            </ListItemButton>
          </ListItem>
        ))}
      </List>
    </Drawer>
  );
}
