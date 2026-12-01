# Graph Report - lppeptide  (2026-12-01)

## Corpus Check
- 291 files · ~412,394 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 20 file(s) not represented in the graph (top: .css 17, .example 1, (none) 1)

## Summary
- 1585 nodes · 4460 edges · 92 communities (74 shown, 18 thin omitted)
- Extraction: 97% EXTRACTED · 3% INFERRED · 0% AMBIGUOUS · INFERRED: 152 edges (avg confidence: 0.86)
- Token cost: 482,938 input · 0 output

## Graph Freshness
- Built from commit: `706b8851`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- ShelfResults.tsx
- lucide-react
- formatCents
- ContentPages.tsx
- Zod Server Actions & Product Forms
- metadata.ts
- getSettings
- Seed & Admin Scripts
- Cart & Checkout Pages
- Captured Help Pages
- Home Videos, Footer & Product Top (screens)
- lib/auth.ts
- Order Creation & Cart Quote
- Node Scripts & Backups
- 0003_v2.sql
- Dev Dependencies
- Product Page & Warehouse Grid (screens)
- Phase Plan, Migrate & Smoke
- client.tsx
- schema.ts
- TypeScript Config
- Home Hero & Supply Sections (screens)
- COA Library Content
- COA, Calculator & Cart (screens)
- Project Rules & Scope
- Runtime Dependencies
- SettingsForms.tsx
- npm Scripts
- payment-proof.ts
- Catalog Cards & Product Claims
- Order Flow Design Decisions
- Admin Auth & Routing Design
- orders/[id]/page.tsx
- About Page Content
- Order Totals Rules (shipping, handling, minimum)
- pricing.ts
- Catalog Data Discrepancies
- Parity Checker
- URL & Slug Parity
- Look-alike Design Rules
- getI18n
- Product Families
- product_prices Table
- Content Source & Fixes
- SQLite & Pure-JS Stack
- customer.ts
- SEO, Backups & Launch
- Affiliate Program Content
- ESLint Config
- Calculator Content
- Promo & Scene Images
- [file]/page.tsx
- queries/products.ts
- Country List
- Terms Content
- Capture Summary Notes
- esbuild Allow-scripts
- Brand Logos
- Client Blockers & DNS
- Drizzle Config
- Admin Overview KPIs
- Live-Site Crawling
- Next.js 16 Stack
- Tailwind 4
- Announcement Bar Token
- Footer Token
- Typography Tokens
- GrowthForms.tsx
- deploy.yml
- useI18n
- reviews.ts
- (panel)/shipping/page.tsx
- [lang]/page.tsx
- next
- [slug]/page.tsx
- google-oauth.ts
- v2.1 — Payment methods and customer proof of payment (designed and built 2026-12-01)
- [number]/page.tsx
- affiliate/page.tsx
- translate.ts
- check-v2.ts
- checkout/page.tsx
- deployment

## God Nodes (most connected - your core abstractions)
1. `next` - 78 edges
2. `requireAdmin()` - 71 edges
3. `getSettings()` - 70 edges
4. `useI18n()` - 57 edges
5. `react` - 50 edges
6. `formatCents()` - 50 edges
7. `sqlite` - 42 edges
8. `getI18n()` - 37 edges
9. `LocaleLink()` - 34 edges
10. `Button()` - 33 edges

## Surprising Connections (you probably didn't know these)
- `Routes` --references--> `requireAdmin()`  [INFERRED]
  docs/10-v2-design.md → src/lib/auth.ts
- `Server rules` --references--> `requireAdmin()`  [INFERRED]
  docs/10-v2-design.md → src/lib/auth.ts
- `placeOrder Checkout Flow` --implements--> `placeOrder()`  [INFERRED]
  docs/02-architecture.md → src/lib/actions/checkout.ts
- `Folder Layout` --references--> `requireAdmin()`  [EXTRACTED]
  docs/02-architecture.md → src/lib/auth.ts
- `P4 Cart, Checkout, Emails` --references--> `placeOrder()`  [EXTRACTED]
  prompt.md → src/lib/actions/checkout.ts

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Affiliate commission lifecycle** — _capture_pages_affiliate_program_qualification, _capture_pages_affiliate_program_commission, _capture_pages_affiliate_program_hold_period, _capture_pages_affiliate_program_withdrawal, _capture_pages_affiliate_program_controls [EXTRACTED 1.00]
- **Product buy-box purchase flow: price, ships-from warehouse, delivery country** — _capture_screens_06_product_top_sale_price, _capture_screens_06_product_top_ships_from_card, _capture_screens_06_product_top_country_select, _capture_screens_06_product_top_buy_box [EXTRACTED 1.00]
- **Product card anatomy: stock badge, sale pricing, add-to-cart CTA** — _capture_screens_09_warehouse_grid_product_card, _capture_screens_09_warehouse_grid_stock_badge, _capture_screens_09_warehouse_grid_sale_pricing, _capture_screens_09_warehouse_grid_add_to_cart_button [EXTRACTED 1.00]
- **Shared storefront chrome (announcement bar + floating header) across COA, calculator and cart pages** — _capture_screens_10_coa, _capture_screens_11_calculator, _capture_screens_12_cart_empty, _capture_screens_10_coa_announcement_bar, _capture_screens_10_coa_site_header [EXTRACTED 1.00]
- **Admin authorization layers** — src_proxy, src_lib_auth_requireadmin, docs_07_admin_dashboard_admin_auth, docs_03_tech_stack_jose_bcryptjs [EXTRACTED 1.00]
- **LPPEPTIDE logo variants share one mark** — public_brand_lppeptide_logo_center_logo_hexagon, public_brand_lppeptide_logo_disc_logo_disc, public_brand_lppeptide_logo_center_lp_monogram [EXTRACTED 1.00]
- **Lab/production scene imagery for storefront sections** — public_scenes_scene_lab_center_lab_scene, public_scenes_scene_production_vials_production_scene, public_scenes_scene_lab_center_lab_quality_imagery [INFERRED 0.75]
- **Research-use-only positioning across the site** — _capture_pages_home_research_use_disclaimer, _capture_pages_legal__terms_research_use_notice, _capture_pages_reconstitution_calculator_disclaimer, _capture_pages_category__weight_loss_metabolic_research_use_note, _capture_pages_about_core_standards [INFERRED 0.85]
- **Global site chrome: announcement bar, floating header, dark footer** — _capture_screens_04_home_videos_announcement_bar, _capture_screens_04_home_videos_floating_header, _capture_screens_05_footer_dark_footer [INFERRED 0.85]
- **Product detail page layout: spec table + purchase panel + tabbed content sections** — _capture_screens_07_product_specs_tabs_spec_table, _capture_screens_07_product_specs_tabs_purchase_panel, _capture_screens_07_product_specs_tabs_tab_bar, _capture_screens_08_product_sections_section_card [INFERRED 0.85]
- **Reconstitution calculator flow: tool tab -> input form -> results panel** — _capture_screens_11_calculator_tool_sidebar_tabs, _capture_screens_11_calculator_reconstitution_form, _capture_screens_11_calculator_results_panel [INFERRED 0.85]
- **Shared card language: serif title, gold tag, gold bullets, outcome footer** — _capture_screens_01_home_hero_serif_display_headings, _capture_screens_01_home_hero_gold_pill_tag, _capture_screens_02_home_supply_model_gold_bullet_list, _capture_screens_03_home_supply_assurance_outcome_footer [INFERRED 0.85]
- **Home page top-to-bottom sections: hero, supply model, supply assurance** — _capture_screens_01_home_hero_hero_banner, _capture_screens_02_home_supply_model_supply_model_section, _capture_screens_03_home_supply_assurance_supply_assurance_section [INFERRED 0.85]
- **Three-warehouse fulfillment model (stock, prices, shipping rules per warehouse)** — _capture_summary_cnfc_warehouse, _capture_summary_usfc_warehouse, _capture_summary_ausfc_warehouse, _capture_pages_help__shipping_us_warehouse_rate, _capture_pages_help__shipping_australia_warehouse_rate, _capture_pages_help__shipping_asia_warehouse_rate, _capture_products_warehouse_prices_warehouse_prices, _capture_pages_home_hot_products_by_warehouse [INFERRED 0.85]
- **Checkout / order capture flow** — docs_02_architecture_place_order_flow, src_lib_actions_checkout_placeorder, docs_04_data_model_server_repricing, docs_04_data_model_order_items, docs_08_security_and_deployment_rate_limits, docs_07_admin_dashboard_emails [INFERRED 0.85]
- **URL parity mechanisms** — docs_05_routes_and_seo_url_parity, docs_02_architecture_d6_keep_slugs_html, docs_09_project_tracker_single_hop_redirects, docs_05_routes_and_seo_product_route, scripts_smoke [INFERRED 0.85]

## Communities (92 total, 18 thin omitted)

### Community 0 - "ShelfResults.tsx"
Cohesion: 0.19
Nodes (20): RelatedPanel(), ChooseWarehouseButtons(), PickWarehouse, CatalogCard(), CategoryCard(), Rating(), Tags(), Props (+12 more)

### Community 1 - "lucide-react"
Cohesion: 0.19
Nodes (15): lucide-react, HomePage(), ShopLayout(), AnnouncementBar(), CartCount(), ContextHeader(), ContextMenu(), NavLink() (+7 more)

### Community 2 - "formatCents"
Cohesion: 0.16
Nodes (31): A, AdminAffiliatePage(), metadata, AdminAffiliatesPage(), metadata, Row, TONE, AdminCustomersPage() (+23 more)

### Community 3 - "ContentPages.tsx"
Cohesion: 0.11
Nodes (25): AboutPage(), generateMetadata, ContactPage(), generateMetadata, FaqPage(), generateMetadata, FeesPage(), generateMetadata (+17 more)

### Community 4 - "Zod Server Actions & Product Forms"
Cohesion: 0.13
Nodes (32): Zod Validation, AdminProductPage(), metadata, AdminProductsPage(), metadata, ContentEditor(), dollars(), EnabledToggle() (+24 more)

### Community 5 - "metadata.ts"
Cohesion: 0.14
Nodes (27): CartPage(), generateMetadata, generateMetadata, Page(), generateMetadata, generateMetadata, Page(), generateMetadata (+19 more)

### Community 6 - "getSettings"
Cohesion: 0.08
Nodes (59): POST(), CoaCodePage(), generateMetadata(), generateStaticParams(), instant, load(), CoaPage(), generateMetadata (+51 more)

### Community 7 - "Seed & Admin Scripts"
Cohesion: 0.09
Nodes (28): bcryptjs, zod, input, bySort(), categoryIn, COZE_FIXES, excludedSet(), fixName() (+20 more)

### Community 8 - "Cart & Checkout Pages"
Cohesion: 0.20
Nodes (21): blockerText(), CartView(), noop(), PrivateNote(), problemText(), shippingLabel(), useQuote(), CheckoutForm() (+13 more)

### Community 9 - "Captured Help Pages"
Cohesion: 0.11
Nodes (22): FAQ page (/help/faq/), FAQ: Ordering (checkout from account, reorder from history), FAQ: Shipping after payment and documentation review, FAQ: Support contact details to include, Fees & payment overview page (/help/fees/), Order not paid until payment confirmed in order record, Price and stock at checkout depend on selected warehouse and destination, Asia warehouse rate by weight: US $85 first 0.5kg, other $60, +$25 per 0.5kg (+14 more)

### Community 10 - "Home Videos, Footer & Product Top (screens)"
Cohesion: 0.11
Nodes (23): Navy announcement bar (Welcome to Lp / Telegram notice), A closer look section heading, Floating rounded white header pill (logo, Affiliate, COA, search/account/cart icons), Pale blue-grey section background, Home - A closer look videos section (screenshot), 4-column square video card grid with 'videos' captions (placeholders unloaded), Footer brand block (logo, LPPEPTIDE, FOR RESEARCH USE ONLY, email, phone), Copyright line (2026 LPPEPTIDE) (+15 more)

### Community 11 - "lib/auth.ts"
Cohesion: 0.43
Nodes (6): AdminUser, key(), SESSION_COOKIE, setSessionCookie(), signSession(), verifySession()

### Community 12 - "Order Creation & Cart Quote"
Cohesion: 0.10
Nodes (29): getCartQuote(), CheckoutState, FIELDS, CheckoutRules, CreatedOrder, createOrderSync(), linesStmt(), loadRulesSync() (+21 more)

### Community 13 - "Node Scripts & Backups"
Cohesion: 0.11
Nodes (15): db, dbFile, dbOut, out, privateDir, privOut, stamp, uploads (+7 more)

### Community 14 - "0003_v2.sql"
Cohesion: 0.07
Nodes (51): `admins`, admins_email_unique, `categories`, categories_slug_unique, `order_events`, order_events_order_idx, `order_items`, order_items_order_idx (+43 more)

### Community 15 - "Dev Dependencies"
Cohesion: 0.13
Nodes (20): devDependencies, tailwindcss@4.3.3, @tailwindcss/turbopack@4.3.3, tsx@^4.23.15, @types/node@^24.19.2, @types/nodemailer@^8.0.2, @types/react@^19, @types/react-dom@^19 (+12 more)

### Community 16 - "Product Page & Warehouse Grid (screens)"
Cohesion: 0.15
Nodes (20): 07 Product Specs & Tabs screenshot, Navy Announcement Bar (Welcome / Telegram notice), View Certificate COA Link (teal), Floating Pill Header with Warehouse Nav, Overview Section (What is RT10?), Sticky Purchase Panel (spec, Add to Cart, Buy Now, Secure checkout), Product Spec Key/Value Table (Form, Knowledge source, Research focus, Reconstitution, Storage, COA), Product Content Tab Bar (Overview, Research, Dosing & Protocol, Side Effects, COA & Testing, Reviews, Q&A, About) (+12 more)

### Community 17 - "Phase Plan, Migrate & Smoke"
Cohesion: 0.17
Nodes (10): drizzle-orm, BASE, Check, db, globalForDb, sqlite, runMigrations(), categories (+2 more)

### Community 18 - "client.tsx"
Cohesion: 0.10
Nodes (29): GlobalNotFound(), metadata, metadata, StoreLayout(), viewport, TABS, CartHydrator(), ActiveLink() (+21 more)

### Community 19 - "schema.ts"
Cohesion: 0.04
Nodes (46): Admin, Affiliate, AFFILIATE_STATUSES, affiliateClicks, affiliateCommissions, affiliatePayouts, affiliates, AffiliateStatus (+38 more)

### Community 20 - "TypeScript Config"
Cohesion: 0.11
Nodes (18): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+10 more)

### Community 21 - "Home Hero & Supply Sections (screens)"
Cohesion: 0.15
Nodes (18): 01-home-hero screenshot, Navy Announcement Bar (Telegram notice), Floating Rounded White Header (logo, Affiliate/COA nav, search/account/cart icons), Gold Uppercase Pill Tag / Eyebrow, Hero Banner: Research Peptides Supply (navy glass panel over lab photo), Hero CTAs: Browse all products (solid) + Understand the Supply Model (outline), Hero Side Info Cards (Transport / Customs / Quality with gold pill tags), Serif Display Headings (navy, bold) (+10 more)

### Community 22 - "COA Library Content"
Cohesion: 0.16
Nodes (17): COA analytical library (24 reports by SKU and batch), COA Certificates page (/coa/), What you can verify: batch identity, analytical evidence, research-use record, Anti-Aging & Longevity (category), DSIP (DS5/DS10), Epithalon 10mg (ET10), Glutathione 1500mg (GTT), Matcha (MC30/MC100) (+9 more)

### Community 23 - "COA, Calculator & Cart (screens)"
Cohesion: 0.17
Nodes (17): COA Certificates page screenshot, Dark navy announcement bar (Telegram warning notice), 3-column grid of Certificate of Analysis document thumbnails, COA search input (product, batch, or report number), COA hero: green eyebrow 'LPPEPTIDE ANALYTICAL LIBRARY', large heading, subtitle, Rounded floating site header with warehouse nav (Worldwide/US/AUS), Affiliate, COA, search/account/cart icons, 'What you can verify' 3-column feature cards (Batch identity, Analytical evidence, Research-use record), Reconstitution Calculator page screenshot (+9 more)

### Community 24 - "Project Rules & Scope"
Cohesion: 0.13
Nodes (14): LPPEPTIDE Rebuild (CLAUDE.md), v1 Deadline Sun 22 Nov 2026, v1 Scope, v2 Scope, Project Phases 0-4, v2 Backlog, Build Prompts (prompt.md), P3 Content Pages, COA, Calculator (+6 more)

### Community 25 - "Runtime Dependencies"
Cohesion: 0.11
Nodes (19): dependencies, bcryptjs@^3.0.3, drizzle-orm@^0.45.4, jose@^6.2.18, lucide-react@^1.77.0, next@16.4.6, nodemailer@^10.6.1, qrcode-generator@^2.0.4 (+11 more)

### Community 26 - "SettingsForms.tsx"
Cohesion: 0.05
Nodes (72): instant, PanelLayout(), AdminSettingsPage(), metadata, AdminBreadcrumb(), AdminNav(), GROUPS, isActive() (+64 more)

### Community 27 - "npm Scripts"
Cohesion: 0.12
Nodes (16): scripts, admin:create, assets:fetch, backup, build, check:pricing, check:v2, db:generate (+8 more)

### Community 28 - "payment-proof.ts"
Cohesion: 0.18
Nodes (15): GET(), TYPES, ProofForm(), ProofState, schema, submitPaymentProof(), orderPath(), orderToken() (+7 more)

### Community 29 - "Catalog Cards & Product Claims"
Cohesion: 0.23
Nodes (12): Catalog product card (SKU, stock, rating, tags, Add to Cart, Buy Now, sale/list price), Weight Loss & Metabolic category page, Category research-use note (navigation aid, not medical guidance), 2026 shelf guide to weight-loss and metabolic peptides, Factory hot products by warehouse (Asia / US / Aus), 5-Amino-1MQ (10AM/50AM), AOD 9604 (5AD/10AD), Cagrilintide (CGL5/CGL10) (+4 more)

### Community 30 - "Order Flow Design Decisions"
Cohesion: 0.15
Nodes (10): Cart Server Quote (getCartQuote), placeOrder Checkout Flow, Zustand Persisted Cart, Product Edit Screen, Environment Variables, Rate Limits (login, checkout) + Honeypot, Security Baseline v1, Security Headers (+2 more)

### Community 31 - "Admin Auth & Routing Design"
Cohesion: 0.12
Nodes (22): Folder Layout, jose + bcryptjs Admin Auth, admins Table, Admin Routes (noindex), Admin Auth (lp_admin JWT cookie), P5 Admin Dashboard, approvedAffiliateId(), holdCutoff() (+14 more)

### Community 32 - "orders/[id]/page.tsx"
Cohesion: 0.16
Nodes (35): AdminLoginPage(), BUBBLES, metadata, AdminOrderPage(), metadata, AdminOrdersPage(), metadata, AffiliateDecisionForm() (+27 more)

### Community 33 - "About Page Content"
Cohesion: 0.15
Nodes (12): About LPPEPTIDE page (/about/), Core standards (COA documentation, batch traceability, cold-chain aware fulfillment, research-use positioning), What makes us different (factory-direct, COA-focused, bulk support), Mission: make research product sourcing easier to verify, compare, repeat, Catalog page (/catalog/), Active communities (7000+ Telegram, WhatsApp, Discord), Hero: Research Peptides Supply, Home page (/) (+4 more)

### Community 34 - "Order Totals Rules (shipping, handling, minimum)"
Cohesion: 0.33
Nodes (5): Order Totals Rules (shipping, handling, minimum), settings Key/Value Table, Settings Screen, coaCertificates Setting, Live Cart Rules (5% handling, $199 minimum)

### Community 35 - "pricing.ts"
Cohesion: 0.11
Nodes (26): AU, base, cases, CN, engine, fee(), none, rule() (+18 more)

### Community 36 - "Catalog Data Discrepancies"
Cohesion: 0.22
Nodes (10): Catalog sort (Recommended, Name A-Z, Price) and category filter, CJC-1295 without DAC + Ipamorelin (CP10), Fragrance Intimate Lyophilized Balls (category), Ipamorelin 10mg (IP10), Kisspeptin (KS10), Performance & Growth (category), Captured product table (60 products, 6 categories, 24 with COA), Product URL pattern /peptide/{slug}.html (+2 more)

### Community 37 - "Parity Checker"
Cohesion: 0.25
Nodes (10): args, BASE, decode(), DYNAMIC, entities, KNOWN, main(), norm() (+2 more)

### Community 38 - "URL & Slug Parity"
Cohesion: 0.20
Nodes (6): Product Route /peptide/[slug].html, Storefront Routes, Single-Hop Redirects, nextConfig, securityHeaders, P2 Catalog, Warehouse, Product Pages

### Community 39 - "Look-alike Design Rules"
Cohesion: 0.14
Nodes (11): ISR Reads + revalidateTag, One App, One SQLite File, One Uploads Folder, PM2 + Caddy on VPS, Floating Pill Header, Mall Storefront Tokens, Product Card, Deploy Steps (migrate before build), VPS Hosting (+3 more)

### Community 40 - "getI18n"
Cohesion: 0.12
Nodes (21): Body(), generateMetadata, Page(), generateMetadata, Page(), generateMetadata, Page(), Body() (+13 more)

### Community 41 - "Product Families"
Cohesion: 0.36
Nodes (9): ARA290 (ARA10), BPC 157 10mg (BC10), BPC+TB blends (BB10/BB20), GHK-CU (50mg/100mg), Glow blend TB+BPC+GHK 70mg (BBG70), Klow blend TB+BPC+KPV+GHK 80mg (BBKG80), KPV 10mg (KPV10), Repair & Healing (category) (+1 more)

### Community 42 - "product_prices Table"
Cohesion: 0.12
Nodes (16): Warehouses CNFC / USFC / AUSFC, Nodemailer to Client SMTP, categories Table, order_events Audit Trail, order_items Table (Snapshot), Order Status Machine, orders Table, product_prices Table (+8 more)

### Community 43 - "Content Source & Fixes"
Cohesion: 0.22
Nodes (8): _capture Source of Truth, Content Fixes (Coze wording, AOD 9604), Idempotent Seed from _capture, Coze Wording Replacement at Seed, Parity Script (npm run parity), Smoke Script, P0 Foundation: Schema, Seed, Tokens, npm Scripts Reference

### Community 44 - "SQLite & Pure-JS Stack"
Cohesion: 0.29
Nodes (5): Drizzle ORM sqlite-proxy, node:sqlite (DatabaseSync), Product Detail (pd) Tokens, Product Page Layout + Buy Box, Decisions Log

### Community 45 - "customer.ts"
Cohesion: 0.11
Nodes (38): GET(), formLocale(), addressSchema, dummy(), email, password, pullCart(), pushCart() (+30 more)

### Community 46 - "SEO, Backups & Launch"
Cohesion: 0.29
Nodes (7): /es and /pt 302 to English, SEO Checklist, Nightly Backups, Launch Checklist, P6 SEO, Hardening, Deploy, VPS Deploy Commands, backup.sh script

### Community 47 - "Affiliate Program Content"
Cohesion: 0.33
Nodes (5): Affiliate Program page (/affiliate-program/), 10% commission on net product value, 30-day commission hold period, Affiliate qualification: $3,000 cumulative valid order value, Withdrawal: 3 per month, minimum $100

### Community 48 - "ESLint Config"
Cohesion: 0.33
Nodes (5): eslintConfig, eslint@^9, eslint-config-next@16.4.6, eslint, eslint-config-next

### Community 49 - "Calculator Content"
Cohesion: 0.40
Nodes (5): Reconstitution calculator (mg, mL, mcg dose, syringe U-100/U-50/U-30/custom), Reconstitution Calculator page, Calculator research-use disclaimer, Research tool tabs (Reconstitution, Cost per Dose, Vial Duration, Product Lookup), BAC Water (BA3/BA10)

### Community 50 - "Promo & Scene Images"
Cohesion: 0.50
Nodes (5): Deals / limited-time bundles promotion, Research Deals banner (5MG vials, orange gradient), Laboratory / manufacturing quality imagery, Lab bench scene (flasks, molecule model, blank center), Cleanroom vial production scene (gloved hands, vial tray)

### Community 51 - "[file]/page.tsx"
Cohesion: 0.11
Nodes (34): Body(), generateMetadata(), initials(), instant, load(), longDate(), oneLine(), Product (+26 more)

### Community 52 - "queries/products.ts"
Cohesion: 0.14
Nodes (25): SITE, sitemap(), STATIC_PAGES, CatalogPage(), generateMetadata(), load(), generateStaticParams(), generateStaticParams() (+17 more)

### Community 53 - "Country List"
Cohesion: 0.33
Nodes (5): COUNTRIES, intl, NAMES, ORDER, WORLD_COUNTRIES

### Community 54 - "Terms Content"
Cohesion: 0.50
Nodes (4): Legal contact legal@LPPEPTIDE.com, Terms: orders may be reviewed, declined, delayed or cancelled, Terms: products and research-use notice, Terms of Service page (/legal/terms/)

### Community 55 - "Capture Summary Notes"
Cohesion: 0.67
Nodes (3): LPPEPTIDE capture summary, Product detail field shapes (glanceItems, detailSections, qaItems, reviews), Detail section keys (overview, research, dosing, sideeffects, coa, about)

### Community 56 - "esbuild Allow-scripts"
Cohesion: 0.50
Nodes (4): allowScripts, esbuild@0.18.20, esbuild@0.25.12, esbuild@0.28.2

### Community 57 - "Brand Logos"
Cohesion: 0.83
Nodes (4): LPPEPTIDE brand identity (navy blue hexagon, gold wordmark), LPPEPTIDE Hexagon Logo (transparent), LP monogram with DNA helix and molecule mark (navy + gold/cream), LPPEPTIDE Logo Disc (circular badge)

### Community 58 - "Client Blockers & DNS"
Cohesion: 0.67
Nodes (3): Open Questions for Client, DNS Cutover (do not break email), Client Blockers B1-B6

### Community 71 - "GrowthForms.tsx"
Cohesion: 0.12
Nodes (26): AdminReviewsPage(), metadata, Status, TONE, Action, AffiliateRulesForm(), PayoutForm(), QuestionForm() (+18 more)

### Community 72 - "deploy.yml"
Cohesion: 0.08
Nodes (25): env, runs-on, steps, concurrency, cancel-in-progress, group, DATABASE_PATH, PRIVATE_DIR (+17 more)

### Community 73 - "useI18n"
Cohesion: 0.19
Nodes (24): AccountOrLogin(), AddressRow, Dashboard(), generateMetadata, OrderRow, Page(), AddressForm(), AddressValue (+16 more)

### Community 74 - "reviews.ts"
Cohesion: 0.17
Nodes (21): WriteReview(), applyAffiliate(), applySchema, AccountState, buyerOrder(), notifyStore(), questionSchema, ReviewEligibility (+13 more)

### Community 75 - "(panel)/shipping/page.tsx"
Cohesion: 0.13
Nodes (20): AdminShippingPage(), band(), describe(), metadata, MODE, d(), DeleteRule(), RuleForm() (+12 more)

### Community 76 - "[lang]/page.tsx"
Cohesion: 0.15
Nodes (16): ASSURANCE_ICONS, generateMetadata, HotProductCard(), HeroScenes(), Scene, Player(), Preview(), Video (+8 more)

### Community 77 - "next"
Cohesion: 0.15
Nodes (9): next, react, metadata, SITE, PickPrice, OrderLookupForm(), Carrier, lookupOrder() (+1 more)

### Community 78 - "[slug]/page.tsx"
Cohesion: 0.26
Nodes (14): BestSellersPage(), generateMetadata, CategoryPage(), generateMetadata(), instant, introComponents, load(), ShelfHero() (+6 more)

### Community 79 - "google-oauth.ts"
Cohesion: 0.24
Nodes (14): GET(), Body(), generateMetadata, Page(), safeNext(), b64url(), finishGoogle(), googleEnabled() (+6 more)

### Community 80 - "v2.1 — Payment methods and customer proof of payment (designed and built 2026-12-01)"
Cohesion: 0.12
Nodes (15): 10 — v2 design (schema, routes, decisions), Changes made while building (2026-12-01), Decisions, Decisions, Developer defaults (change here if the client prefers otherwise), Emails, Order states, Routes (+7 more)

### Community 81 - "[number]/page.tsx"
Cohesion: 0.29
Nodes (9): metadata, OrderDetails(), OrderPage(), ClearCartAfterOrder(), CopyValue(), countryName(), detailRows(), snapshotOf() (+1 more)

### Community 82 - "affiliate/page.tsx"
Cohesion: 0.31
Nodes (9): Affiliate, Body(), generateMetadata, Page(), AffiliateApplyForm(), CopyLink(), AffiliateStats, affiliateStats() (+1 more)

### Community 83 - "translate.ts"
Cohesion: 0.38
Nodes (6): en, Messages, es, pt, Leaves, Vars

### Community 84 - "check-v2.ts"
Cohesion: 0.36
Nodes (5): check(), dbFile, dir, main(), throws()

### Community 85 - "checkout/page.tsx"
Cohesion: 0.50
Nodes (4): CheckoutBody(), CheckoutPage(), generateMetadata, SavedAddress

## Ambiguous Edges - Review These
- `Quick links (About, Buy peptides, COA results, Fees, Terms)` → `Category pill tags (Best Sellers, Weight Loss, Metabolic)`  [AMBIGUOUS]
  _capture/screens/06-product-top.jpg · relation: conceptually_related_to
- `Hero Side Info Cards (Transport / Customs / Quality with gold pill tags)` → `Warehouse Products Error State (Retry warehouse products button, dashed box)`  [AMBIGUOUS]
  _capture/screens/02-home-supply-model.jpg · relation: conceptually_related_to
- `Rounded floating site header with warehouse nav (Worldwide/US/AUS), Affiliate, COA, search/account/cart icons` → `LPPEPTIDE Support chat widget (verified badge, language picker, FAQ quick questions, Products/Orders/COA/Fees shortcuts, message input)`  [AMBIGUOUS]
  _capture/screens/12-cart-empty.jpg · relation: conceptually_related_to
- `Retatrutide tagline '24% Weight Reduction in Clinical Trials'` → `Terms: products and research-use notice`  [AMBIGUOUS]
  _capture/pages/legal__terms.md · relation: conceptually_related_to

## Knowledge Gaps
- **80 isolated node(s):** `Pale blue-grey section background`, `4-column square video card grid with 'videos' captions (placeholders unloaded)`, `Copyright line (2026 LPPEPTIDE)`, `Support links (Contact us, Account, Calculator, FAQ, Delivery tracking)`, `Breadcrumb (Home > LPPEPTIDE > product)` (+75 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 469 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **18 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `next` connect `next` to `ShelfResults.tsx`, `lucide-react`, `formatCents`, `ContentPages.tsx`, `Zod Server Actions & Product Forms`, `metadata.ts`, `getSettings`, `Cart & Checkout Pages`, `lib/auth.ts`, `Order Creation & Cart Quote`, `Dev Dependencies`, `Phase Plan, Migrate & Smoke`, `client.tsx`, `Runtime Dependencies`, `SettingsForms.tsx`, `payment-proof.ts`, `Admin Auth & Routing Design`, `orders/[id]/page.tsx`, `URL & Slug Parity`, `getI18n`, `customer.ts`, `[file]/page.tsx`, `queries/products.ts`, `GrowthForms.tsx`, `reviews.ts`, `(panel)/shipping/page.tsx`, `[lang]/page.tsx`, `[slug]/page.tsx`, `google-oauth.ts`, `[number]/page.tsx`, `affiliate/page.tsx`?**
  _High betweenness centrality (0.135) - this node is a cross-community bridge._
- **Are the 2 inferred relationships involving `requireAdmin()` (e.g. with `Routes` and `Server rules`) actually correct?**
  _`requireAdmin()` has 2 INFERRED edges - model-reasoned connections that need verification._
- **What connects `Pale blue-grey section background`, `4-column square video card grid with 'videos' captions (placeholders unloaded)`, `Copyright line (2026 LPPEPTIDE)` to the rest of the system?**
  _80 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `ContentPages.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.11428571428571428 - nodes in this community are weakly interconnected._
- **Why does `requireAdmin()` connect `Zod Server Actions & Product Forms` to `orders/[id]/page.tsx`, `formatCents`, `getSettings`, `GrowthForms.tsx`, `(panel)/shipping/page.tsx`, `lib/auth.ts`, `v2.1 — Payment methods and customer proof of payment (designed and built 2026-12-01)`, `SettingsForms.tsx`, `payment-proof.ts`, `Order Flow Design Decisions`, `Admin Auth & Routing Design`?**
  _High betweenness centrality (0.040) - this node is a cross-community bridge._

### Low-confidence Hints
_AMBIGUOUS edges — the extractor was unsure. Verify before acting on these._

- **What is the exact relationship between `Quick links (About, Buy peptides, COA results, Fees, Terms)` and `Category pill tags (Best Sellers, Weight Loss, Metabolic)`?**
  _Edge tagged AMBIGUOUS (relation: conceptually_related_to) - confidence is low._
- **What is the exact relationship between `Hero Side Info Cards (Transport / Customs / Quality with gold pill tags)` and `Warehouse Products Error State (Retry warehouse products button, dashed box)`?**
  _Edge tagged AMBIGUOUS (relation: conceptually_related_to) - confidence is low._