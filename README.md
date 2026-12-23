# Product CSV Check

A GitHub Action that checks product CSV files before you import them into a shop. It finds duplicate SKUs, prices that are not plain numbers, barcodes with a wrong check digit, empty required fields and rows with a wrong number of columns.

Each problem appears as an annotation on the file and line, and in the job summary. No dependencies, and no network requests.

## Usage

```yaml
name: Check products
on: [push, pull_request]
permissions:
  contents: read
jobs:
  products:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: etet16ai-jpg/product-csv-check@v1
        with:
          files: data/*.csv
          required: sku,title,price
          unique: sku
          price: price
          barcode: barcode
```

Change the column names to match your file. Upper and lower case are treated the same.

## Inputs

| Input | Default | What it does |
|---|---|---|
| `files` | required | Paths, one per line. `*` works in the file name only |
| `required` | | Columns that must exist and have a value in every row |
| `unique` | | Columns whose values may not repeat inside a file |
| `price` | | Columns that must hold a plain number of zero or more, such as `12.50` |
| `barcode` | | Columns checked as GTIN-8, UPC-A, EAN-13 or GTIN-14 |
| `delimiter` | detected | One character, or `tab` |
| `max-annotations` | `50` | Highest number of problems listed |
| `fail-on-problems` | `true` | `false` reports problems without failing the step |

Outputs: `problems` and `rows`.

## Good to know

- Files are read as UTF-8, and each one is loaded into memory.
- Shopify repeats a product over several rows, for example one row per image. Do not use `unique` on `Handle` there.
- Empty price and barcode cells are allowed unless the column is also in `required`.
- A correct check digit does not prove that a barcode is registered to you.
- GitHub limits how many annotations it displays per step. The job summary lists up to `max-annotations`.

## Development

Run the tests with `node --test test/`. The code was developed with AI assistance and is covered by automated tests.

Provided as is under the MIT License. Made by [SiteFlys](https://siteflys.com/store/hub.html?utm_source=github), which also makes spreadsheet templates and offline tools for online sellers.
