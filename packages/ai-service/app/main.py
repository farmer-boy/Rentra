import re
from collections import Counter
from statistics import median
from typing import Any

from fastapi import FastAPI
from pydantic import BaseModel, Field
from app.recommendation_model import router as recommendation_router

app = FastAPI(title="Rentra Local Intelligence", version="1.0.0")
app.include_router(recommendation_router)


class Payload(BaseModel):
    data: dict[str, Any] = Field(default_factory=dict)


def clean(value: Any) -> str:
    return re.sub(r"\s+", " ", str(value or "")).strip()


@app.get("/health")
def health():
    return {"status": "ok", "service": "rentra-local-intelligence", "mode": "local-rules", "externalProvider": False}


@app.post("/assist/search/parse")
def parse_search(payload: Payload):
    query = clean(payload.data.get("query"))
    text = query.lower()
    filters: dict[str, Any] = {"city": None, "area": None, "propertyType": None, "minRent": None, "maxRent": None, "bedrooms": None, "furnishedStatus": None, "rentalDuration": None, "amenities": []}
    cities = ["islamabad", "rawalpindi", "lahore", "karachi", "faisalabad", "multan", "peshawar", "quetta", "gujranwala", "sialkot", "hyderabad", "bahawalpur", "abbottabad"]
    filters["city"] = next((city.title() for city in cities if re.search(rf"\b{re.escape(city)}\b", text)), None)
    price = re.search(r"(?:under|below|upto|up to|max(?:imum)?|budget(?: of)?|less than)\s*(?:rs\.?|pkr)?\s*([\d,]+)", text)
    if price:
        filters["maxRent"] = int(price.group(1).replace(",", ""))
    price = re.search(r"(?:above|over|minimum|more than)\s*(?:rs\.?|pkr)?\s*([\d,]+)", text)
    if price:
        filters["minRent"] = int(price.group(1).replace(",", ""))
    bedrooms = re.search(r"(\d+)\s*(?:bed(?:room)?s?|br)\b", text)
    if bedrooms:
        filters["bedrooms"] = int(bedrooms.group(1))
    for key, pattern in [("FURNISHED", r"\bfurnished\b"), ("UNFURNISHED", r"\bunfurnished\b"), ("SEMI_FURNISHED", r"\bsemi[- ]furnished\b")]:
        if re.search(pattern, text):
            filters["furnishedStatus"] = key
            break
    type_terms = {"APARTMENT": ["apartment", "flat"], "HOUSE": ["house"], "ROOM": ["room"], "HOSTEL": ["hostel"], "STUDIO": ["studio"], "PORTION": ["portion"]}
    for property_type, terms in type_terms.items():
        if any(term in text for term in terms):
            filters["propertyType"] = property_type
            break
    durations = {"MONTHLY": ["monthly", "per month"], "WEEKLY": ["weekly", "per week"], "DAILY": ["daily", "per day"], "NIGHTLY": ["nightly", "per night"]}
    for duration, terms in durations.items():
        if any(term in text for term in terms):
            filters["rentalDuration"] = duration
            break
    amenities = [name for name in ["parking", "wifi", "furnished", "kitchen", "security", "generator", "air conditioning"] if name in text]
    filters["amenities"] = amenities
    return {"filters": filters, "interpretation": query, "notice": "Local parser found only explicit details. Review filters before searching; it does not infer unmentioned preferences."}


@app.post("/assist/listing/copy")
def listing_copy(payload: Payload):
    data = payload.data
    title, kind, city = clean(data.get("title")), clean(data.get("type")), clean(data.get("city"))
    details = []
    if data.get("bedrooms") is not None:
        details.append(f"{data['bedrooms']} bedroom(s)")
    if data.get("bathrooms") is not None:
        details.append(f"{data['bathrooms']} bathroom(s)")
    if data.get("furnishedStatus"):
        details.append(clean(data["furnishedStatus"]).replace("_", " ").lower())
    amenities = [clean(item) for item in data.get("amenities", []) if clean(item)]
    location = " · ".join(item for item in [clean(data.get("area")), city] if item)
    paragraphs = [f"{title} is a {kind.replace('_', ' ').lower()} available in {location or city}." if title and kind and city else f"A rental property is available in {location or city or 'the selected area'}." ]
    if details:
        paragraphs.append("Property details include " + ", ".join(details) + ".")
    if amenities:
        paragraphs.append("Listed amenities: " + ", ".join(amenities) + ".")
    if data.get("rent") is not None:
        paragraphs.append(f"The listed rent is PKR {int(data['rent']):,}. Confirm the payment schedule and any additional charges with the landlord.")
    if data.get("rules"):
        paragraphs.append("House rules: " + clean(data["rules"]))
    missing = [label for key, label in [("bedrooms", "bedroom count"), ("bathrooms", "bathroom count"), ("rent", "rent and payment period"), ("amenities", "confirmed amenities"), ("furnishedStatus", "furnishing status")] if not data.get(key)]
    return {"description": "\n\n".join(paragraphs), "missingDetails": missing, "notice": "Draft uses only the facts entered. Review it and correct anything before publishing."}


@app.post("/assist/rent/guidance")
def rent_guidance(payload: Payload):
    data = payload.data
    values = sorted(int(item) for item in data.get("comparableRents", []) if isinstance(item, (int, float)) and item >= 0)
    current = int(data["rent"]) if data.get("rent") is not None else None
    center = median(values) if values else None
    summary = "There are not enough published comparable listings to estimate a local range." if center is None else f"The median of {len(values)} matching Rentra listings is PKR {int(center):,} per {clean(data.get('rentalDuration') or 'month').lower()}. This describes Rentra listings only, not the entire local market."
    comparison = None if center is None or current is None else round((current - center) / center * 100, 1) if center else None
    note = "Utilities can vary with usage and provider billing. Check whether the listing includes utilities and confirm recent bills."
    if current is not None and comparison is not None:
        note += f" The entered rent is {abs(comparison)}% {'above' if comparison > 0 else 'below' if comparison < 0 else 'at'} this sample median."
    return {"summary": summary, "comparisonPercent": comparison, "utilitiesNote": note, "sampleSize": len(values), "limitations": ["Rentra listing sample only", "Listing prices may differ from completed rental prices", "No independent appraisal"]}


@app.post("/assist/maintenance/triage")
def maintenance_triage(payload: Payload):
    text = (clean(payload.data.get("subject")) + " " + clean(payload.data.get("description"))).lower()
    categories = {"PLUMBING": ["leak", "pipe", "drain", "tap", "toilet", "water"], "ELECTRICAL": ["wire", "electric", "socket", "breaker", "spark", "power"], "APPLIANCE": ["fridge", "refrigerator", "oven", "stove", "washing machine", "heater", "ac ", "air conditioner"], "STRUCTURAL": ["ceiling", "roof", "wall crack", "structural", "foundation", "collapse"], "CLEANING": ["clean", "pest", "mold", "mould", "garbage"]}
    category = next((key for key, terms in categories.items() if any(term in text for term in terms)), "OTHER")
    urgent_terms = ["fire", "smoke", "gas smell", "gas leak", "sparking", "electric shock", "flood", "collapse", "exposed wire"]
    urgent = any(term in text for term in urgent_terms)
    steps = ["Share photos and the time the issue started with your landlord.", "Do not attempt repairs that require a licensed professional."]
    if urgent:
        steps = ["Keep away from the affected area and warn other occupants.", "Contact local emergency services or a qualified professional if anyone may be in immediate danger.", "Notify your landlord as soon as it is safe."]
    return {"category": category, "priority": "URGENT" if urgent else "NORMAL", "rationale": "Priority is based on safety keywords and needs human review.", "safeNextSteps": steps, "urgentSafety": urgent, "notice": "This is a local keyword-based suggestion, not a safety diagnosis. You can change the category and priority."}


@app.post("/assist/listing/scan")
def scan_listing(payload: Payload):
    data = payload.data
    flags = []
    rent = data.get("rent")
    if isinstance(rent, (int, float)) and rent <= 0:
        flags.append({"kind": "data", "message": "Rent is missing or non-positive."})
    if len(clean(data.get("description"))) < 40:
        flags.append({"kind": "completeness", "message": "Description is very short; verify key terms and included facilities."})
    title, address = clean(data.get("title")).lower(), clean(data.get("address")).lower()
    if title and address and title == address:
        flags.append({"kind": "consistency", "message": "Title and address are identical; check the listing details."})
    photos = [clean(url) for url in data.get("photoUrls", []) if clean(url)]
    if len(set(photos)) < len(photos):
        flags.append({"kind": "photos", "message": "Repeated photo URLs were found."})
    if not photos:
        flags.append({"kind": "photos", "message": "No photos are attached to review."})
    return {"riskLevel": "REVIEW" if flags else "LOW", "confidence": 0.3, "flags": flags, "nextSteps": ["Check the source listing and evidence yourself.", "This local check does not inspect image content or establish fraud."], "visualAnalysis": "not_available_local_model"}


@app.post("/assist/agreement/explain")
def explain_agreement(payload: Payload):
    data = payload.data
    lines = [f"Property: {clean(data.get('property')) or 'Not specified'}", f"Status: {clean(data.get('status')) or 'Not specified'}", f"Rent: PKR {data.get('rent'):,}" if isinstance(data.get('rent'), int) else "Rent: Not specified", f"Security deposit: PKR {data.get('deposit'):,}" if isinstance(data.get('deposit'), int) else "Security deposit: Not specified", f"Start: {clean(data.get('startDate')) or 'Not specified'}", f"End: {clean(data.get('endDate')) or 'Not specified'}", f"Payment due day: {data.get('paymentDueDay') or 'Not specified'}"]
    if data.get("rules"):
        lines.append("Rules: " + clean(data["rules"]))
    return {"explanation": "\n".join(lines), "notice": "Plain-language field summary only; not legal advice. Ask a qualified local professional about legal rights or disputes."}


@app.post("/assist/chat/draft")
def draft_reply(payload: Payload):
    intent = clean(payload.data.get("intent")).lower()
    # Use only the latest other participant message to select a fixed local template.
    # The text is never sent to an external provider or echoed into the generated draft.
    messages = payload.data.get("messages", [])
    latest_other = next((clean(item.get("text")).lower() for item in reversed(messages) if isinstance(item, dict) and item.get("from") == "other participant"), "")
    if latest_other:
        intent += " " + latest_other
    drafts = {
        "availability": "Thanks for your message. I’ll confirm the current availability and get back to you.",
        "viewing": "Thanks for your interest. Please share a couple of suitable times so we can arrange a viewing.",
        "rent": "Thanks for asking. I’ll confirm the rent, payment schedule, and any included utilities before we proceed.",
        "documents": "Thanks. Please share which documents you need, and I’ll confirm what I can provide through Rentra.",
        "maintenance": "Thanks for letting me know. I’ve noted the issue and will review it. If there is immediate danger, please move away and contact local emergency help.",
    }
    key = next((key for key in drafts if key in intent), None)
    return {"draft": drafts.get(key, "Thanks for your message. I’ll review the details and get back to you shortly."), "notice": "Locally selected template. Edit it before sending; nothing was sent."}


@app.post("/assist/reviews/summary")
def summarize_reviews(payload: Payload):
    reviews = payload.data.get("reviews", [])
    ratings = [float(item["rating"]) for item in reviews if isinstance(item, dict) and isinstance(item.get("rating"), (int, float))]
    tags = Counter(clean(tag) for item in reviews if isinstance(item, dict) for tag in item.get("tags", []) if clean(tag))
    positive = [tag for tag, _ in tags.most_common(5)]
    average = round(sum(ratings) / len(ratings), 1) if ratings else None
    summary = f"{len(ratings)} published reviews average {average}/5." if ratings else "No published reviews are available to summarize."
    return {"count": len(ratings), "averageRating": average, "summary": summary, "positiveThemes": positive, "improvementThemes": [], "notice": "Summary uses rating and quick-tag counts only; it does not judge individual people."}


@app.post("/assist/recommendations/explain")
def explain_recommendations(payload: Payload):
    items = payload.data.get("items", [])
    return {"items": [{"id": item.get("property", {}).get("id"), "reason": "; ".join(item.get("reasons", [])[:3]) or "Matches available listing details."} for item in items if isinstance(item, dict)]}


@app.post("/assist/admin/risk")
def admin_risk(payload: Payload):
    result = scan_listing(payload)
    return {**result, "reviewerChecklist": ["Compare submitted photos with current property images.", "Check evidence documents in the admin-only verification section.", "Contact the landlord if details remain unclear."], "notice": "Rule-based flags are leads for human review only and must not decide approval or rejection."}
