export interface GalleryItem {
  id: string;
  label: string;
  css: string;
  tint: string;
}

export const galleryData: GalleryItem[] = [
  {
    id: "alpine",
    label: "Alpine dawn",
    css: "linear-gradient(135deg, #ffecd2 0%, #fcb69f 25%, #a1c4fd 60%, #c2e9fb 100%)",
    tint: "#e0c9ff",
  },
  {
    id: "ocean",
    label: "Pacific blue",
    css: "linear-gradient(160deg, #0093e9 0%, #80d0c7 50%, #c2e9fb 100%)",
    tint: "#a1d8ff",
  },
  {
    id: "meadow",
    label: "Meadow afternoon",
    css: "linear-gradient(120deg, #d4fc79 0%, #96e6a1 50%, #84fab0 100%)",
    tint: "#b9f0a0",
  },
  {
    id: "dusk",
    label: "Desert dusk",
    css: "linear-gradient(135deg, #f093fb 0%, #f5576c 30%, #fda085 60%, #f6d365 100%)",
    tint: "#ffb347",
  },
  {
    id: "night",
    label: "City night",
    css: "linear-gradient(135deg, #0f0c29 0%, #302b63 50%, #24243e 100%)",
    tint: "#7b8fff",
  },
  {
    id: "mist",
    label: "Morning mist",
    css: "linear-gradient(135deg, #e0eafc 0%, #cfdef3 50%, #a8c0ff 100%)",
    tint: "#dce8ff",
  },
];
