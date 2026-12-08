# TripSplit Visual Assets

Inventory of all raster images and inline SVG illustrations used on the TripSplit login/landing page.

## Raster Stickers (`public/images/`)

Kept to at most three decorative stickers (`>= 120px` wide) with a uniform `3px` white border, `drop-shadow` filter, and `2x` WebP sizing.

| File | Dimensions (2x) | Rendered Width | Source | Licence |
|---|---|---|---|---|
| `public/images/ticket.webp` | `256x211` | `128px` (`w-32`) | Cropped cutout from user-uploaded travel collage (`media_1796707327029_fe0cc9af.jpg`) | User-provided project asset |
| `public/images/palace.webp` | `224x235` | `120px–128px` (`w-[120px] sm:w-32`) | Cropped cutout from user-uploaded heritage palace illustration (`media_1796707327023_de9fbacc.jpg`) | User-provided project asset |

## Inline SVG Components (`components/TravelDecorations.tsx` & `components/LandingVisuals.tsx`)

Built as vector components using the TripSplit Warm Editorial palette (`#FAF7F2`, `#1B4332`, `#EA580C`).

| Component | Purpose | Source | Licence |
|---|---|---|---|
| `PostageStampSticker` | Third decorative sticker (`120px` wide) near auth/postcard stack | Original inline SVG authored for TripSplit | Project-owned (MIT / Repo Licence) |
| `SkylineSilhouette` | `#FAF7F2` skyline silhouette inside the forest-green footer band | Original inline SVG authored for TripSplit | Project-owned (MIT / Repo Licence) |
| `BackgroundRouteSvg` | Low-opacity full-page dotted route curve behind the landing layout | Original inline SVG authored for TripSplit | Project-owned (MIT / Repo Licence) |
| `RouteEditorPreview`, `JoinTimelinePreview`, `SplitReceiptPreview`, `DebtSimplificationPreview`, `TripPostcard` | In-page feature previews and Rajasthan trip postcard | Original inline SVG/HTML authored for TripSplit | Project-owned (MIT / Repo Licence) |
