# Log Send Grafana Loki

This is the Cloudflare Workers' code which send Cloudflare's audit log to Grafana Loki.

## Require

- Cloudflare TOKEN - Grant Read Account Setting permission.

## How to deploy

```sh
wrangler secret put CF_ACCOUNT # Account ID
wrangler secret put CF_TOKEN # The Cloudflare Access TOKEN
wrangler secret put LOKI_HOST # Loki API Hostname

# + Change job label { "job": "cloudflare-logpush-http-requests" } in src/index.js as needed

wrangler publish src/index.js
```
