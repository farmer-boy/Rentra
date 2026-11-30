import csv
import random
from pathlib import Path


AREAS = {
    "DHA": 85000,
    "Johar Town": 62000,
    "Bahria Town": 57000,
    "Gulberg": 95000,
    "Model Town": 78000,
    "Wapda Town": 50000,
    "Askari": 72000,
    "Faisal Town": 60000,
    "Garden Town": 70000,
    "Township": 40000,
    "Valencia": 52000,
    "Cantt": 88000,
}


def main() -> None:
    randomizer = random.Random(2026)
    output = Path(__file__).resolve().parents[1] / "data" / "rents.csv"
    output.parent.mkdir(parents=True, exist_ok=True)

    with output.open("w", newline="", encoding="utf-8") as csv_file:
        csv_file.write(
            "# PLACEHOLDER synthetic sample data; replace with verified real rental data before production use.\n"
        )
        writer = csv.DictWriter(
            csv_file,
            fieldnames=[
                "city",
                "area",
                "bedrooms",
                "bathrooms",
                "size_marla",
                "furnished",
                "rent",
            ],
        )
        writer.writeheader()
        for _ in range(1000):
            area = randomizer.choice(list(AREAS))
            bedrooms = randomizer.randint(1, 5)
            bathrooms = randomizer.randint(1, min(4, bedrooms + 1))
            size_marla = round(randomizer.uniform(2.5, 12), 1)
            furnished = randomizer.random() < 0.28
            base_rent = (
                AREAS[area]
                + size_marla * 3200
                + bedrooms * 5200
                + bathrooms * 2400
                + (16000 if furnished else 0)
            )
            rent = max(20000, round(base_rent * randomizer.uniform(0.90, 1.10) / 1000) * 1000)
            writer.writerow(
                {
                    "city": "Lahore",
                    "area": area,
                    "bedrooms": bedrooms,
                    "bathrooms": bathrooms,
                    "size_marla": size_marla,
                    "furnished": furnished,
                    "rent": rent,
                }
            )

    print(f"Wrote 1000 placeholder rental records to {output}")


if __name__ == "__main__":
    main()
