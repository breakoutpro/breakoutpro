# Angel One SmartAPI (market data only)

Breakout Pro reads market data from Angel One. It never places, changes or cancels an order.

## What it does

* **Live quotes:** indices (NIFTY, BANKNIFTY, FINNIFTY, INDIA VIX, SENSEX) and NSE stocks come from Angel One first, up to 50 symbols a request, 1 request a second. Anything Angel One does not return comes from Yahoo as before. Angel One quotes carry the exchange time, so the app can mark them LIVE.
* **Pro chart candles:** Dhan first, then Angel One, then Yahoo (`source` in `/api/market?action=procandles` says which).
* **Option chain:** stays on Dhan.

With the keys missing or `ANGELONE_ENABLED` not `true`, nothing changes: the app works exactly as before.

## Vercel environment variables (Production)

| Name | What to put |
| --- | --- |
| `ANGELONE_ENABLED` | `true` (turn Angel One off by setting `false`, no need to delete keys) |
| `ANGELONE_API_KEY` | API key of your SmartAPI app (smartapi.angelone.in, sign in, My Apps, create a "Market Feeds" or "Trading" app) |
| `ANGELONE_CLIENT_CODE` | Your Angel One client ID |
| `ANGELONE_MPIN` | Your 4 digit Angel One MPIN |
| `ANGELONE_TOTP_SECRET` | The text key shown when you enable TOTP for SmartAPI on the SmartAPI site (its Enable TOTP page), not the 6 digit code |

Redeploy after saving.

## Account safety

These keys can log in to your Angel One account. Anyone with Vercel access to this project can read them.
The code only calls login, quote and candle endpoints, keeps keys on the server, and after one rejected
login (wrong MPIN or TOTP) it waits 30 minutes before trying again so a stale key cannot lock your account.
With Upstash set (`UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN`), all server instances share one login and that lock.

## Check after deploy

* `/api/angelone` shows which keys are set (never their values).
* `/api/angelone?check=1` logs in if needed and reads NIFTY. `check.ok:true` with a price means it works.
* `lastError.code` `login_rejected` means MPIN, TOTP key, client ID or API key is wrong.
