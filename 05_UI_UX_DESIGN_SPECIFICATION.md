# UI/UX Design Specification

## 1. Primary visual reference

Use `references/storefront-design-reference.png` as the primary visual reference. The target is a polished electronics retail storefront with:
- A slim dark announcement strip at the top.
- A bright, spacious white navigation header.
- A large product-led hero banner.
- A trust/benefit strip below the hero.
- Horizontal category shortcuts.
- Larger popular-category tiles.
- Compact product cards for best sellers and new arrivals.
- A clear desktop composition that adapts intentionally to mobile.

Do not copy the reference store's name, logo, Arabic language control, AED currency, UAE-specific claims or exact product assortment. Replace them with the enterprise's approved identity and Ghana-focused information. The reference image includes other electronics categories; the MVP should prominently feature **Phones, Laptops and Tablets** only.

## 2. Visual direction

**Design keywords:** modern, premium, trustworthy, clear, product-led, spacious, accessible and conversion-focused.

**Colour direction:** white and very light grey surfaces, dark navy/charcoal text and a blue primary accent inspired by the reference image. Use the actual enterprise brand colours if supplied later. Do not use the temporary blue as an immutable brand decision.

Suggested starting tokens (tune after implementation review):
- Primary blue: `#1558C0` or a close accessible variant.
- Main text: `#111827`.
- Secondary text: `#5B6472`.
- Page background: `#FFFFFF`.
- Soft surface: `#F4F6F8`.
- Border: `#E5E7EB`.
- Announcement/header dark: `#111827`.
- Success/warning/error states: semantic colours with accessible contrast.

Use rounded corners consistently but avoid excessive pill shapes. Product photography should be clean, well-lit and consistent, preferably isolated against a white/light neutral background. Avoid random stock images that misrepresent the actual device model.

## 3. Typography and spacing

- Use a clean sans-serif type family for navigation, body text, controls and product data.
- A restrained serif or display face may be used for a hero headline if it supports the reference's editorial feel; use it sparingly.
- Use a clear hierarchy: large hero heading, compact section titles, readable product names and tabular price/specification values.
- Use a centred content container with a maximum width appropriate for large desktop screens.
- Use consistent spacing increments and align section edges.
- Keep product cards compact enough to show multiple products across desktop, but never sacrifice product name or price legibility.

## 4. Shared site shell

### Announcement bar
- Slim dark bar above the main header.
- Show one approved message such as delivery information or a promotion.
- Message must be editable through admin/store settings.
- Do not promise free delivery until the business approves eligibility and thresholds.

### Main header
- Left: enterprise logo/wordmark.
- Centre or middle: navigation links, with clear active state.
- Right: search, account and cart icons with accessible labels and cart count.
- Header may become sticky after testing, but must not obscure content or consume excessive mobile height.

### Navigation
Suggested desktop labels:
- Home
- Shop
- Phones
- Laptops
- Tablets
- Brands
- Deals
- Support

Use a responsive menu/drawer on mobile. Search should be easy to access without requiring desktop hover interactions. The cart and account controls must remain discoverable.

### Footer
- Business identity and short description.
- Quick links to shopping categories.
- Customer support/contact details.
- Delivery, warranty, returns and privacy policy links.
- Social links where provided.
- Payment-method logos only for methods actually enabled.
- Copyright text generated from the current year.

## 5. Homepage composition

Recommended section order:

1. Announcement bar.
2. Main navigation/header.
3. Hero campaign carousel or static hero.
4. Trust/benefit strip.
5. Quick category shortcuts.
6. Popular categories.
7. Best sellers.
8. Special offers/deals.
9. Shop by brand.
10. New arrivals.
11. Featured collection or campaign banner.
12. Customer reviews/testimonials only when genuine and approved.
13. Newsletter signup only if the business will manage consent and communications.
14. Footer.

### Hero section
- Large, wide, product-focused visual, not a generic abstract gradient.
- Heading and supporting copy on the left on desktop; product imagery on the right.
- Prominent primary CTA, such as “Shop now”.
- The CTA should lead to a real listing/collection, not a dead link.
- On mobile, stack copy and image cleanly. Avoid shrinking desktop text into a narrow column.
- If carousel controls exist, provide keyboard controls, visible indicators and pause behaviour for motion-sensitive users. A single hero is acceptable for MVP if there is only one approved campaign.
- As built: two or more active banners form one carousel, in their staff order. It is swipeable, with previous, next, dots and pause controls, and wraps at both ends. It advances every 7 seconds, holds while hovered or focused, and stops once the visitor uses it. It never advances by itself when reduced motion is requested.

### Trust strip
Possible items, only after confirmation:
- Genuine products.
- Warranty support.
- Delivery options.
- Secure checkout.

Do not publish a trust claim that the business cannot substantiate. Use short labels and simple line icons.

### Category shortcuts
- Compact horizontal tiles directly beneath the hero/trust area.
- MVP categories: Phones, Laptops, Tablets.
- On mobile, use horizontal scroll with visible affordance or a tidy two/three-column arrangement; avoid clipping category labels.

### Popular categories

On phones (below 640px) this section is hidden, because the category shortcuts above it already show the same categories with pictures. On wider screens the shortcuts are names only and these tiles carry the pictures.
- Larger image-led cards for Phones, Laptops and Tablets.
- Each tile links to its category listing.
- Use consistent image ratio, surface colour, label placement and hover/focus state.

### Product sections
- Best sellers, deals and new arrivals should be data-driven and controlled through admin.
- Each section has a clear title and “View all” link.
- Hide empty sections rather than displaying broken placeholders.
- Do not fabricate sales ranking; use a manually curated featured/best-seller flag until sufficient real order data exists.

## 6. Product card specification

Every product card should support:
- Primary product image with consistent aspect ratio and object-fit behaviour.
- Optional secondary image on hover for desktop only.
- Brand and concise product title/model.
- Variant cue where useful (for example available storage options).
- Price in GH₵.
- Original/compare-at price only when a real valid discount exists.
- Condition badge: Brand new, Refurbished or Used.
- Stock/availability cue where appropriate.
- Wishlist action only when wishlist functionality is implemented.
- Quick add only when a default variant is unambiguous; otherwise navigate to product detail for variant selection.
- Accessible product link and button labels.

Avoid star ratings until the application has a real review source. Do not create fake ratings or review counts for visual completeness.

## 7. Product detail page

On phones, while the main "Add to cart" button is off screen, a bar fixed to the bottom shows the selected price, option and the same button. It confirms an addition with a link to the cart and hides when the footer is in view.

Recommended layout:
- Breadcrumbs.
- Large image gallery with thumbnails and keyboard/touch support.
- Brand, product name and model.
- Condition clearly visible.
- Price and valid discount display.
- Variant selectors (storage, RAM, colour or other relevant options).
- Availability/stock message.
- Main CTA: Add to cart / Buy now.
- Delivery or collection information based on configured rules.
- Warranty information based on approved product data/policy.
- Detailed description.
- Structured specifications grouped under headings.
- Related products where relevant.

On mobile, place purchase controls where they remain easy to reach. A sticky add-to-cart bar may be used only if it does not cover content or keyboard controls.

## 8. Listing and search pages

- Page title, short intro and breadcrumbs.
- Result count.
- Filters for brand, price, condition, availability and category-relevant specifications.
- Sort control.
- Desktop filter sidebar or top filter row; mobile filter drawer/sheet.
- Active filter chips and clear-all action.
- Pagination or accessible load-more pattern.
- URL query parameters should represent search/filter/sort state so users can share results.
- Provide useful no-results suggestions and a clear reset action.

## 9. Cart and checkout UX

### Cart
- Product thumbnail, name, selected variant, condition, unit price and quantity.
- Update/remove controls.
- Subtotal and clear notice that delivery is calculated according to configured rules.
- Continue shopping and proceed-to-checkout actions.
- Empty-cart state with a link back to shopping.

### Checkout

When only the delivery region is missing, "Place order" stays usable and a hint beside it asks for the region; pressing it moves to that field. Delivery fee and total appear once the server has priced the chosen region.
- Keep the process focused and avoid unnecessary account creation.
- Guest checkout by default.
- Contact details, address and delivery/collection choice only where enabled.
- Display order summary and final total before payment.
- Validate phone/email/address fields with clear inline messages.
- Explain payment hand-off and return states.
- Preserve safe form information on recoverable errors where appropriate, but never store sensitive payment credentials.

## 10. Account and administration UX

### Customer account
- Simple sign-in/register forms.
- Clear order history with order reference, date, amount, payment state and fulfilment state.
- Order detail showing purchased item snapshots and delivery information.

### Admin dashboard

Adding and editing list items (categories, brands, delivery options, banners, content pages, stock, variants, pictures, new products, and customers' saved addresses) happens in a pop-up dialog. It closes with Escape, the close button or Cancel, asks before discarding typed changes, keeps server errors inside, and returns focus to the button that opened it. A product's main details and store settings are edited on the page.

The overview shows headline figures with the change from the previous period, a paid-revenue chart, top products, recent orders and items needing stock, each only to roles allowed to see it. Reports have Sales and Stock views with period presets and Excel, PDF and CSV downloads. Charts use the brand colour for a single series, can be read by pointer, touch or arrow keys, and have a table view.

The product editor is divided into details, specifications (one row per group, label and value), warranty and placement, and a collapsed search and web address section, with "Save details" kept in view. Each variant opens from a one-line summary.
- Functional, information-dense interface that is visually consistent but prioritises staff efficiency over marketing visuals.
- Clear navigation for Overview, Products, Categories, Brands, Inventory, Orders, Promotions/Content, Customers, Reports and Settings (show only implemented modules).
- Data tables with search, pagination, filters, empty states and clear actions.
- Forms should be grouped logically and show server validation errors.
- Destructive actions require confirmation.
- Stock changes and manual payment/order overrides should ask for a reason and be audited.

## 11. Responsive requirements

Design deliberately at these representative widths:
- Small mobile: 320–375 px.
- Standard mobile: 390–430 px.
- Tablet: 768–1024 px.
- Desktop: 1280 px and above.

Rules:
- No horizontal page overflow.
- No tiny tap targets; aim for comfortably touchable controls.
- Mobile navigation uses a drawer/menu with accessible focus management.
- Product grids adapt from 2 columns on many phones to 3–4 on tablets and 4–6 on wide desktop depending on card width.
- Hero image and copy reflow; do not crop essential product details.
- Search, filters and checkout remain fully usable on touch screens.
- Tables in admin may use responsive cards or controlled horizontal scrolling on mobile.

## 12. Accessibility and motion

- Use semantic landmarks and heading order.
- Buttons must be actual buttons; navigation must be links.
- All icon-only controls require accessible names.
- Keyboard focus must be visible.
- Provide alt text based on the actual product image/model; decorative images use empty alt text.
- Maintain adequate text/background contrast.
- Respect `prefers-reduced-motion`.
- Do not rely on colour alone for stock, payment or order status.

## 13. Content and localisation

- Initial language: English.
- Currency: Ghana cedis (GHS), displayed consistently as `GH₵`.
- Phone entry should support local Ghanaian numbers and international `+233` format; normalise and validate on the backend.
- Address forms should support Ghanaian regions and configurable address fields. Do not hard-code an incomplete list if the business needs a maintained administrative-area dataset.
- Use the business's real approved name, contact information and policy content when supplied.
- All sample products, prices, discounts, stock quantities and images must be visibly treated as demo/seed data until replaced with verified catalogue information.

## 14. Design QA checklist

- Screenshot comparison against the supplied reference at desktop and mobile widths.
- Header hierarchy and spacing are consistent.
- Hero remains legible and visually balanced.
- Product image aspect ratios are consistent.
- Category tiles are easy to scan and tap.
- Prices and product names are readable at mobile widths.
- All CTAs lead to implemented destinations.
- Focus, hover, active, disabled, loading and error states are designed.
- No fake prices, ratings, trust claims or policies appear in production UI.
