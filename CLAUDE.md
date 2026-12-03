# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

A personal portfolio website built with Nuxt 3, showcasing a full-stack developer's projects, experience, and technical expertise. The site features a modern dark-themed UI with Tailwind CSS, particle animations, and multiple sections including a blog system, resume page, and project gallery.

**Tech Stack:**
- **Framework:** Nuxt 3 (latest) with Vue 3 & TypeScript
- **Styling:** Tailwind CSS v4 with custom animations & Tailwind Animate
- **Icons:** Lucide (`@lucide/vue`), auto-imported as `<LucideArrowRight />` by `modules/lucide.ts`; GitHub/LinkedIn marks via `<BrandIcon>`
- **Build Tool:** Vite (via Nuxt)
- **Package Manager:** npm

## Development Commands

```bash
# Install dependencies
npm install

# Start development server (http://localhost:3000)
npm run dev

# Build for production
npm run build

# Preview production build locally
npm run preview

# Generate static site (if needed)
npm run generate

# Prepare Nuxt (runs automatically on postinstall)
npm run postinstall
```

## Project Structure

```
src/
├── components/          # Vue components (auto-imported by Nuxt)
│   ├── Navigation.vue   # Fixed navbar with mobile menu
│   ├── ParticleAnimation.vue
│   ├── EnhancedNameParticles.vue
│   ├── ProjectCard.vue  # Reusable project card
│   ├── ExperienceCard.vue
│   ├── TechCard.vue
│   ├── BlogCard.vue
│   └── ContactCard.vue
├── pages/              # Route pages (file-based routing)
│   ├── index.vue       # Homepage with all major sections
│   ├── resume.vue      # Resume/CV page
│   ├── sheju.vue
│   ├── bookshelf/
│   │   ├── index.vue          # Library (Read Now, Want to Read, shelves, all books)
│   │   ├── [slug].vue         # Reader (?page=N)
│   │   └── category/[id].vue  # One shelf
│   └── onTheWayToBeCreative/
│       ├── index.vue   # Blog listing page
│       └── [slug].vue  # Dynamic blog post page
├── composables/        # Reusable composition functions (auto-imported)
│   └── useBlog.ts      # Blog data queries and utilities
├── data/               # Static data files
│   ├── blog-posts.json # Blog post content & metadata
│   └── resume.ts       # Resume data (typed exports)
├── assets/
│   └── css/
│       └── main.css    # Tailwind directives
├── public/             # Static assets
├── app.vue             # Root layout component
├── nuxt.config.ts      # Nuxt configuration
└── tsconfig.json       # TypeScript config

server/               # Optional API routes & server middleware
```

## Key Architectural Patterns

**Component Organization:**
- All Vue components auto-import without explicit imports (Nuxt convention)
- Components are presentational and receive data via props
- Use scoped styles (`<style scoped>`) to avoid global CSS conflicts

**Data Management:**
- Static data stored in TypeScript files (`resume.ts`) and JSON (`blog-posts.json`)
- Blog composable (`useBlog.ts`) provides query functions with filtering, sorting, and search
- Data is loaded once at build/render time; no API calls needed

**Routing:**
- File-based routing: `pages/` directory structure maps to routes
- Dynamic routes use `[param]` naming convention (e.g., `[slug].vue` for blog posts)
- `useRouter()` and `useRoute()` composables for programmatic navigation

**Styling Approach:**
- Tailwind CSS v4 (latest) with utility classes
- Custom animations in component `<style>` blocks
- Responsive design using Tailwind breakpoints (`md:`, `lg:`, etc.)
- Homepage tokens in `assets/css/lab.css` (PIPILIKA teal theme, light variant); legacy pages still use Tailwind grays

**Blog System:**
- Blog posts stored as JSON with metadata (slug, title, date, tags, category)
- `useBlog()` composable provides:
  - `getAllPosts()`, `getFeaturedPosts()`
  - `getPostBySlug(slug)`, `getPostsByCategory()`, `getPostsByTag()`
  - `searchPosts(query)`, `getRecentPosts(limit)`
  - `formatDate()` utility
- Dynamic page `pages/onTheWayToBeCreative/[slug].vue` uses `useRoute().params.slug` to fetch post data

## Common Development Tasks

**Adding a New Component:**
1. Create `.vue` file in `components/` directory
2. It auto-imports—no explicit import needed
3. Use props for data, emit for events
4. Add TypeScript interfaces if needed (`<script lang="ts">`)

**Adding a Blog Post:**
1. Add entry to `data/blog-posts.json` with required fields (slug, title, excerpt, content, date, tags, category)
2. Use `useBlog().getPostBySlug(slug)` to fetch in dynamic route
3. Format date with `useBlog().formatDate(dateString)`

**Adding a New Page:**
1. Create `.vue` file in `pages/` directory
2. File path determines route (e.g., `pages/about.vue` → `/about`)
3. Use `<NuxtLink>` component for navigation
4. Access route params/query with `useRoute()`

**Styling Updates:**
- Tailwind classes apply on save; rebuild is automatic in dev mode
- For custom animations, add keyframes in component `<style>` blocks
- Refer to `nuxt.config.ts` for Tailwind plugin setup (`@tailwindcss/vite`)

**Resume/Project Data:**
- Homepage content lives in data files; components only render it:
  - `data/experience.ts`: work history (companies → roles, months as 'YYYY-MM', newest first)
  - `data/projects.ts`: project cards (status badge, featured card, case study) and the "Earlier work" list
  - `data/certifications.ts`: licenses & certifications (add `url` only for a real credential page)
  - `data/portfolio.ts`: everything else on the homepage (capabilities, Mostisko, experiments, articles, sections)
- `data/resume.ts` feeds the separate `/resume` page only
- Project screenshots: `public/assets/work/<id>.jpg`, 1120×700 (16:10)
- Homepage theme follows PIPILIKA (tokens and shared `.lab-card`, `.lab-pill`, `.lab-badge`, `.lab-mono`, `.lab-tags` in `assets/css/lab.css`)
- Contact info is in multiple places: `resume.ts`, components (ContactCard values), Navigation external links

## Bookshelf (`/#/bookshelf`)

An online library with its own PDF reader. Data in `data/books.ts`; pdf.js in `composables/usePdf.ts`;
reader state (progress, bookmarks, Want to Read, pace, settings) in `composables/useReading.ts`, all in
localStorage; page-1 cover thumbnails in IndexedDB (`composables/useCovers.ts`); components in `components/book/`.

**Add a book in one line** (in the `books` array of `data/books.ts`):
```ts
fromUrl(`${HOST}Title_Words-Author_Name.pdf`, { categories: ['classics'], year: 1900, pagesHint: 240 }),
```
The file name gives title, author (after the last `-`), slug and cover colour; override any of them in the
second argument. Categories are ids from the `categories` list; a book can be on several shelves.

**Bangla scans** use the `bangla(file, {...})` helper: give the host's exact file name (it is URL-encoded for
you), a manual `slug`, the Bangla `title`/`author`, and `latin: { title, author }`. Latin names drive sort,
search, SEO and the share image (its fonts are Latin only). `scan: true` turns off the text layer and search,
opens the panel on Pages, and switches Dim/Night to a filter that suits photographed paper. `source` credits
the scan in the Aa sheet.

**Reader modules:** `useTurn` (slide/paper/fade page turns, Web Animations, touch drag), `useThumbs` (Pages
tab, LRU of 60), `useReaderChrome` (3 s auto-hide, fullscreen), `useReaderKeys`, `useWakeLock`,
`usePageSound`. `modules/pdfjs-wasm.ts` serves pdf.js's wasm decoders at `/pdfjs/wasm/`; without them JBIG2
and JPX scans render blank.

**Dev server:** run `npx nuxi dev --port 3000`. `npm run dev -- --port 3000` becomes `nuxi dev --host --port 3000`,
which treats `3000` as the root directory and serves a "Welcome to Nuxt" page.

**Hosting requirements for PDFs on another origin** (currently `https://api.hameemgroup.com:9012/Resources/Pdfs/`):
- `Access-Control-Allow-Origin` for the site (and the dev origin), `Access-Control-Allow-Headers: Range`, and
  206 answers to `Range` requests. Without these the reader falls back to the browser's own viewer
  (`components/book/Fallback.vue`).
- `Access-Control-Expose-Headers: Accept-Ranges, Content-Range, Content-Length` is recommended. The reader
  works without it (it fetches ranges itself through `PDFDataRangeTransport`), but plain pdf.js does not.
- **Page tree:** calibre-made PDFs put every page directly under one `/Pages` node, and pdf.js then fetches
  every page object (the whole file) before page 1 shows. Re-save such files with a balanced page tree
  (16 kids per node) so a long book opens after a few hundred KB. War and Peace: 5.05 MB → 0.58 MB.

## Configuration Notes

- **Compatibility Date:** 2025-05-15 (Nuxt version lockstep)
- **Devtools:** Disabled (`devtools: { enabled: false }`)
- **CSS:** Main Tailwind directives in `assets/css/main.css`
- **Fonts:** Google Fonts (Inter, JetBrains Mono, Hind Siliguri for Bengali) loaded via head link in `nuxt.config.ts`
- **Vite Plugins:** Tailwind Vite plugin configured for CSS processing

## Deployment

- `npm run build` generates `.output/` directory for production
- Output is ready for Node.js hosting or static pre-rendering (via `generate`)
- Environment: Node-based server (not fully static unless using `generate`)

## Tips & Conventions

- Use `<NuxtLink>` (not `<a>`) for internal navigation to preserve SPA behavior
- Keep component files under 300 lines; extract complex logic into composables
- Use `<script setup>` syntax (modern Composition API)
- Props should be typed; avoid `any` types
- Blog content in JSON keeps data separate from presentation
- Particle animations are heavy; consider lazy-loading on slower devices if performance becomes an issue
