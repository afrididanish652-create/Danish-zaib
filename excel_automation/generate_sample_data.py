"""Generate realistic sample sales data -> data/sample_sales.xlsx

Run:  python3 generate_sample_data.py
Then: python3 automate.py
"""
import random
from datetime import date, timedelta
from pathlib import Path

import pandas as pd

random.seed(42)
OUT = Path(__file__).parent / "data" / "sample_sales.xlsx"

PRODUCTS = {
    "Electronics": [("Laptop", 850), ("Smartphone", 620), ("Headphones", 85), ("Monitor", 240)],
    "Furniture": [("Office Chair", 180), ("Desk", 350), ("Bookshelf", 140)],
    "Clothing": [("Jacket", 95), ("Shoes", 110), ("T-Shirt", 35)],
    "Groceries": [("Coffee Beans 1kg", 22), ("Olive Oil 1L", 14), ("Snack Box", 18)],
}
REGIONS = ["North", "South", "East", "West", "Central"]
SALESPEOPLE = ["Ali", "Sara", "Ahmed", "Fatima", "Usman", "Ayesha", "Bilal", "Zainab"]
CUSTOMERS = [f"Customer-{i:03d}" for i in range(1, 121)]


def main(rows: int = 1000) -> None:
    start = date(2025, 1, 1)
    records = []
    for i in range(1, rows + 1):
        category = random.choice(list(PRODUCTS))
        product, base_price = random.choice(PRODUCTS[category])
        units = random.randint(1, 20)
        unit_price = round(base_price * random.uniform(0.9, 1.15), 2)
        records.append({
            "OrderID": f"ORD-{i:04d}",
            "OrderDate": start + timedelta(days=random.randint(0, 545)),
            "Customer": random.choice(CUSTOMERS),
            "Product": product,
            "Category": category,
            "Region": random.choice(REGIONS),
            "Salesperson": random.choice(SALESPEOPLE),
            "Units": units,
            "UnitPrice": unit_price,
            "Revenue": round(units * unit_price, 2),
        })
    df = pd.DataFrame(records).sort_values("OrderDate")
    OUT.parent.mkdir(parents=True, exist_ok=True)
    df.to_excel(OUT, index=False)
    print(f"✅ Created {OUT}  ({len(df)} rows)")


if __name__ == "__main__":
    main()
