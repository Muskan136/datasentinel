# Examples

## 1. Ready-made shop orders (10 CSV files)
An imaginary online shop's daily orders with known faults. Upload them **in numeric order**, one at a time, to a new dataset:

| File | Content | Expected result |
|---|---|---|
| `01` to `06` | normal days | nothing flagged (the first becomes the reference; a few are needed to learn "normal") |
| `07_orders_NULL_SPIKE` | `amount_inr` empty in about 40% of rows | Nulls incident |
| `08_orders_COLUMN_MISSING` | `quantity` column missing | Schema incident |
| `09_orders_PRICE_IN_PAISE` | amounts 100 times larger | Drift incident |
| `10_orders_clean_again` | normal again | nothing new; send two more normal files and the incidents auto-resolve |

These expectations were checked against the detection engine before publishing.

## 2. Real data: credit card transactions
`real_data_demo.py` replays the Kaggle Credit Card Fraud dataset as 48 hourly batches. See the header of the script for the command.
Real data is messier than synthetic data: daily cycles produce volume changes that a seasonality-free detector will flag. That limitation is documented in the roadmap.
