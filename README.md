# nordnet-sheets

Live **Nordnet** prices in **Google Sheets**, with no login, no API key and no add-on to install.

```
=NORDNET("EQNR")                  → 389.2
=NORDNET("2020", "change_pct")    → -0.3332   (format as % → -33.32 %)
=NORDNET("EQNR", "name")          → EQUINOR
=NORDNET_SEARCH("Kongsberg")      → table of matching stocks, funds and ETFs
```

It works with stocks, funds and ETFs on Nordnet Norway, Sweden, Denmark and Finland.

> ⚠️ **Unofficial.** This project is not affiliated with or endorsed by Nordnet. It uses the same public endpoints Nordnet's own website uses for visitors who aren't logged in. Nordnet can change or block them at any time. Prices may be delayed. Not investment advice.

---

## Install (about 2 minutes)

1. Open your Google Sheet.
2. Click **Extensions → Apps Script**.
3. Delete everything in the editor and paste in the contents of [`Code.gs`](Code.gs).
4. Click **Save** (or press Ctrl+S).
5. Go back to the sheet and **reload the page**. A **Nordnet** menu appears next to *Help*.
6. Click **Nordnet → Refresh prices now** and approve the permissions:
   - Choose your Google account.
   - If Google says *"Google hasn't verified this app"*, click **Advanced → Go to (project name) (unsafe) → Allow**. This is normal for your own scripts. The script only reads Nordnet's public prices and writes a timestamp to a hidden sheet called `_nordnet`.

The script belongs to that spreadsheet only. In a new spreadsheet, paste it in again. With **File → Make a copy**, the script comes along with the copy.

### Nordnet Sweden, Denmark or Finland

Change the first setting at the top of `Code.gs`:

```js
const NN_BASE = 'https://www.nordnet.se';   // or .dk / .fi
```

---

## Usage

### `NORDNET(query, field, refresh)`

| Argument | Description |
|---|---|
| `query` | Ticker (`"EQNR"`, `"2020"`) or name (`"Equinor"`). An exact ticker match is preferred. |
| `field` | What to return (optional, default `price`). See the table below. |
| `refresh` | Optional, but recommended. Set it to `'_nordnet'!$A$1` so the refresh menu and auto-refresh update the cell. |

| Field | Returns |
|---|---|
| `price` | Last price |
| `close` | Previous close |
| `change_pct` | Today's change as a decimal (`-0.3332` = -33.32 %). Format the cell as a percentage. |
| `change_1y` | 1-year change as a decimal |
| `name` | Company or fund name |
| `symbol` | Ticker |
| `currency` | Trading currency, e.g. `NOK` |
| `id` | Nordnet instrument ID |
| `status` | Trading status, e.g. *Handelsstoppet* when trading is halted |
| `volume` | Shares traded today |
| `turnover` | Turnover today |
| `link` | Link to the instrument page on Nordnet |

### `NORDNET_SEARCH(query)`

Returns a table of matches (name, symbol, ID, price, currency, type). Use it to find the right ticker.

### Recommended formula

```
=NORDNET(A2, "price", '_nordnet'!$A$1)
```

---

## Example portfolio tracker

| | A | B | C | D | E | F | G | H |
|---|---|---|---|---|---|---|---|---|
| **1** | Ticker | Name | Shares | Buy price | Price | Today | Value | Gain/loss |
| **2** | EQNR | `=NORDNET(A2,"name",'_nordnet'!$A$1)` | 10 | 350 | `=NORDNET(A2,"price",'_nordnet'!$A$1)` | `=NORDNET(A2,"change_pct",'_nordnet'!$A$1)` | `=C2*E2` | `=G2-C2*D2` |

Format column F as a percentage.

---

## Refreshing prices

Google Sheets doesn't recalculate custom functions on its own. Use the **Nordnet** menu:

- **Refresh prices now:** updates all cells that use `'_nordnet'!$A$1`.
- **Auto-refresh every 15 min:** sets up a timed trigger that keeps prices fresh.
- **Stop auto-refresh:** removes the timed trigger.

Results are cached for 5 minutes to keep the load on Nordnet low.

---

## Troubleshooting

| Problem | Fix |
|---|---|
| `#NAME?` / *Unknown function: 'NORDNET'* | The script isn't in this spreadsheet. Open **Extensions → Apps Script** from this sheet, paste, save and reload. |
| No **Nordnet** menu | Reload the sheet after saving the script. |
| `#REF!` on `'_nordnet'!$A$1` | Click **Nordnet → Refresh prices now** once to create the hidden sheet. |
| `Nordnet answered HTTP 403` / `401` | Nordnet changed or blocked the endpoint. Please [open an issue](https://github.com/Zupermini09/nordnet-sheets/issues). |
| `No Nordnet instrument found` | Check the ticker with `=NORDNET_SEARCH("name")`. |
| Prices look old | Click **Nordnet → Refresh prices now**, or turn on auto-refresh. |

---

## Credits

The endpoints and request headers are based on [luimu64/nordnet-sdk](https://github.com/luimu64/nordnet-sdk) and [luimu64/nordnet-mcp](https://github.com/luimu64/nordnet-mcp) (MIT).

## License

[MIT](LICENSE)
