# Metrics

## Traffic: Cloudflare Web Analytics
Cloudflare dashboard → Workers & Pages → kalmate → Metrics → enable Web Analytics. No code needed, no cookies.

## Upgrade funnel
Daily aggregate counters in KV (no user ids, IPs or emails):

| Step | Source |
|---|---|
| `pricing_view`, `get_pro_click`, `pro_modal_view` | browser, `POST /api/metrics/event` (rate limited) |
| `checkout_started` | server, checkout created |
| `payment_paid`, `payment_failed`, `subscription_canceled` | server, verified webhook |

Read it:

```bash
curl -H "Authorization: Bearer $METRICS_TOKEN" "https://<host>/api/metrics/funnel?days=30"
```

Set `METRICS_TOKEN` (32+ random chars) as a Pages secret. Without it the endpoint answers 404.
Counts are approximate (KV has no atomic increment).
