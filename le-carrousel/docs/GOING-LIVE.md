# Going live

Fixture mode ships working sample data so the whole system runs offline. This
guide covers wiring the **real** sources. Do it one connector at a time — each is
independent, and the pipeline works with any subset enabled (`LC_SOURCES`).

> **Two rules before you start.**
> 1. **Respect each site's Terms of Service, robots.txt, and rate limits.**
>    Prefer official APIs and partner feeds over scraping. Where you must scrape,
>    use a compliant provider and throttle hard.
> 2. **Never bid on authenticity you haven't verified.** The engine flags
>    likely fakes, but the human review queue is the backstop. Keep it.

## Flip the switch

```bash
LC_MODE=live
LC_SOURCES=ebay,auction,estate,marketplace   # enable only the ones you've wired
```

Each connector throws a clear "not configured" error until you implement its
live branch, so you can bring them up incrementally.

## eBay — do this one first

eBay is both an **inventory source** and the **comp source** that values
everything else, so it's the highest-leverage integration.

- **Inventory:** [Browse API](https://developer.ebay.com/api-docs/buy/browse/overview.html)
  `GET /buy/browse/v1/item_summary/search?q=<term>&filter=...`
- **Comps:** [Marketplace Insights API](https://developer.ebay.com/api-docs/buy/marketplace-insights/overview.html)
  returns *sold* items — implement `CompsProvider` against it and replace
  `FixtureCompsProvider` in `src/cli.ts`.
- **Auth:** OAuth application token from `EBAY_APP_ID` / `EBAY_CERT_ID`.
- Implement the fetch + mapping to `RawListing` in `src/sources/ebay.ts`.

## Auction houses

LiveAuctioneers / Invaluable / HiBid and local houses.

- Best: a **partner feed / API** (structured lots with hammer + end times).
- Otherwise: per-house RSS/JSON catalog endpoints, or a compliant scraping
  provider.
- **Buyer's premium** is real money — fold it into `LC_INBOUND_SHIPPING` or
  extend the fee model per house so max-bid stays honest.
- Key: `AUCTION_API_KEY`. Implement in `src/sources/auctions.ts`.

## Estate sales

EstateSales.net / EstateSale.com / AuctionNinja.

- Usually per-sale item galleries, often no public API. Preferred path is
  company/partner access; fallback is a compliant scraper reading item
  photos + captions.
- These skew **local and cash-and-carry** — filter to LC's pickup radius using
  `RawListing.location` before valuing.
- Messiest data → these most often trip the condition review gate. That's
  working as intended.
- Key: `ESTATE_API_KEY`. Implement in `src/sources/estateSales.ts`.

## Peer marketplaces

Facebook Marketplace / Craigslist / OfferUp.

- No friendly public search API. Compliant options: **Craigslist per-city RSS**
  (`?format=rss`) is legitimate and keyed by search; for FB/OfferUp use a
  ToS-compliant data provider.
- Prices are **asking prices** and negotiable — treat the recommended max bid as
  a walk-in offer ceiling.
- **Highest fake risk.** Authentication before payment is mandatory; the engine
  treats counterfeit tells as a hard `needs_review` stop here.
- Key: `MARKETPLACE_API_KEY`. Implement in `src/sources/marketplace.ts`.

## Mapping a real response to `RawListing`

Whatever the source, map into the shape in `src/domain/types.ts`:

```ts
{
  sourceId, sourceListingId,   // stable id within the source
  url, title, description,
  price, currency, saleFormat, // 'auction' | 'buy_now'
  endsAt,                      // ISO, auctions only — powers the urgency score
  location, shippingCost,
  imageUrls, fetchedAt,
}
```

Get `title` right — it drives brand/model/category detection and therefore comp
matching. If a source buries the model in the description, enrich the title in
the connector before returning.

## Scheduling

`.github/workflows/pipeline.yml` runs the pipeline every 6 hours once this is a
standalone repo. Put the API keys in repo **secrets**, set `LC_MODE=live` (repo
variable or the workflow input), and the Ledger refreshes itself hands-off.
