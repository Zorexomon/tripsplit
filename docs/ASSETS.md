# TripSplit Visual Assets

Inventory of all raster images and inline SVG illustrations used on the TripSplit login screen.

## Raster Images (`public/images/`)

All raster cutouts are stored as `2x` WebP assets relative to their rendered CSS width, with explicit `width`/`height` attributes and `loading="lazy"` for below-the-fold elements.

| File | Dimensions (2x) | Rendered Width | Source | Licence |
|---|---|---|---|---|
| `public/images/ticket.webp` | `256x211` | `128px` (`w-32`) | Cropped cutout from user-uploaded travel collage (`media_1796707327029_fe0cc9af.jpg`) | User-provided project asset |
| `public/images/passports.webp` | `160x139` | `80px` (`w-20`) | Cropped cutout from user-uploaded travel collage (`media_1796707327029_fe0cc9af.jpg`) | User-provided project asset |
| `public/images/around-world.webp` | `192x159` | `96px` (`w-24`) | Cropped cutout from user-uploaded travel collage (`media_1796707327029_fe0cc9af.jpg`) | User-provided project asset |
| `public/images/suitcase.webp` | `128x218` | `64px` (`w-16`) | Cropped cutout from user-uploaded travel collage (`media_1796707327029_fe0cc9af.jpg`) | User-provided project asset |
| `public/images/camera.webp` | `112x100` | `56px` (`w-14`) | Cropped cutout from user-uploaded travel collage (`media_1796707327029_fe0cc9af.jpg`) | User-provided project asset |
| `public/images/palace.webp` | `224x235` | `96px–112px` (`w-24 sm:w-28`) | Cropped cutout from user-uploaded heritage palace illustration (`media_1796707327023_de9fbacc.jpg`) | User-provided project asset |

## Inline SVG Components (`components/TravelDecorations.tsx`)

Built as vector components using the TripSplit Warm Editorial palette (`#FAF7F2`, `#1B4332`, `#EA580C`).

| Component | Purpose | Source | Licence |
|---|---|---|---|
| `CompassSticker` | Decorative compass sticker near auth card | Original inline SVG authored for TripSplit | Project-owned (MIT / Repo Licence) |
| `BoardingPassSticker` | Decorative boarding pass sticker near auth card | Original inline SVG authored for TripSplit | Project-owned (MIT / Repo Licence) |
| `PostageStampSticker` | Decorative India/Rajasthan stamp (desktop auth card & mobile hero) | Original inline SVG authored for TripSplit | Project-owned (MIT / Repo Licence) |
| `SkylineSilhouette` | Low-opacity `#1B4332` footer skyline silhouette | Original inline SVG authored for TripSplit | Project-owned (MIT / Repo Licence) |
| `TransportIcon` | Plane, train, and car icons along the scroll journey path | Original inline SVG authored for TripSplit | Project-owned (MIT / Repo Licence) |
