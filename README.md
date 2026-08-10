# Compressly

Fast, browser-based image compression. Reduce file size without noticeable quality loss — no upload, no login, no storage.

Built for developers, students, freelancers, and anyone who needs quick image optimization.

## Features

- **Drag & drop or browse** — upload JPG, PNG, WEBP, or GIF (up to 10 MB)
- **Quality slider** — adjust compression from 1–100%
- **Resize controls** — set max width and height (aspect ratio preserved)
- **WebP conversion** — optional output format for smaller web files
- **Before / after preview** — compare original and compressed images side by side
- **Size stats** — original size, compressed size, and % saved
- **One-click download** — save the compressed image locally

## Privacy

All processing happens **100% in your browser**. Images are never uploaded to a server and are never stored on disk by the app. Files exist only in memory while you work with them. The only time a file is written is when you explicitly click **Download**.

## Tech stack

- [Next.js 16](https://nextjs.org/) — App Router
- [React 19](https://react.dev/)
- [Tailwind CSS v4](https://tailwindcss.com/) — styling
- [browser-image-compression](https://github.com/Donaldcwl/browser-image-compression) — client-side compression
- [Tabler Icons](https://tabler.io/icons) — UI icons

## Getting started

Requires [Node.js](https://nodejs.org/) 18+ and [pnpm](https://pnpm.io/).

```bash
git clone https://github.com/dhirajaryaa/Compressly.git
cd Compressly
pnpm install
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### Scripts

| Command       | Description              |
| ------------- | ------------------------ |
| `pnpm dev`    | Start development server |
| `pnpm build`  | Production build         |
| `pnpm start`  | Run production server    |
| `pnpm lint`   | Run ESLint               |

## Usage

1. Drop an image onto the upload area or click **Browse files**
2. Adjust quality, dimensions, or enable **Convert to WebP**
3. Preview the result and check the size reduction
4. Click **Download** to save the compressed image

## Author

Made with ❤️ by [Dhiraj Arya](https://github.com/dhirajaryaa)
