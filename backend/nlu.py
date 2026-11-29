import re
from typing import Any, Dict, List, Optional

WORD_NUMBERS = {
    "aadha": 0.5, "half": 0.5, "ek": 1, "one": 1, "do": 2, "two": 2,
    "teen": 3, "three": 3, "chaar": 4, "char": 4, "four": 4,
    "paanch": 5, "panch": 5, "five": 5, "das": 10, "ten": 10,
    "bees": 20, "twenty": 20, "tees": 30, "thirty": 30,
    "pachaas": 50, "fifty": 50, "sau": 100, "hundred": 100,
}

KNOWN_ALIASES = {
    "Milk": ("packet", ["milk", "doodh", "dudh", "दूध"]),
    "Rice": ("kg", ["rice", "chawal", "chaawal", "चावल"]),
    "Biscuits": ("packet", ["biscuits", "biscuit", "biskut", "बिस्कुट"]),
    "Sugar": ("kg", ["sugar", "cheeni", "chini", "shakkar", "चीनी"]),
    "Chai Patti": ("packet", ["chai patti", "chaipatti", "tea", "चाय पत्ती"]),
}


def normalize_text(text: str) -> str:
    dev_map = str.maketrans("०१२३४५६७८९", "0123456789")
    s = text.translate(dev_map).replace("₹", " rupaye ")
    tokens = []
    for tok in s.split():
        clean = re.sub(r"[.,!?]", "", tok.lower())
        tokens.append(str(WORD_NUMBERS[clean]) if clean in WORD_NUMBERS else tok)
    return " ".join(tokens)


def parse_command_python(transcript: str, products: List[Dict[str, Any]], lang: str = "hinglish") -> Dict[str, Any]:
    trimmed = transcript.strip()
    if not trimmed:
        return {
            "intent": "unknown",
            "rawTranscript": transcript,
            "items": [],
            "customerName": None,
            "amount": None,
            "missingField": None,
            "followUpQuestion": "Koi baat nahi! Ek baar phir boliye.",
            "confirmationPrompt": None,
            "confidence": 0.0,
            "source": "local",
        }

    norm = normalize_text(trimmed)
    low = norm.lower()

    if re.search(r"(aaj|today|आज).*(bikri|sale|sales|बिक्री)", low) and not re.search(r"(becha|sold|बेचा)", low):
        return {
            "intent": "check_sales",
            "rawTranscript": trimmed,
            "items": [],
            "customerName": None,
            "amount": None,
            "missingField": None,
            "followUpQuestion": None,
            "confirmationPrompt": None,
            "confidence": 0.95,
            "source": "local",
        }

    if re.search(r"(udhaar|udhar|credit|उधार).*(baaki|kitna|kis|which|who)", low) and not re.search(r"(liya|add|jama|paid)", low):
        return {
            "intent": "check_credit",
            "rawTranscript": trimmed,
            "items": [],
            "customerName": None,
            "amount": None,
            "missingField": None,
            "followUpQuestion": None,
            "confirmationPrompt": None,
            "confidence": 0.95,
            "source": "local",
        }

    if re.search(r"(udhaar|udhar|credit|jama|उधार|जमा)", low):
        is_payment = bool(re.search(r"(jama|paid|payment|wapas|जमा)", low))
        intent = "record_payment" if is_payment else "record_credit"
        name_m = re.match(r"^([A-Za-z\u0900-\u097F]+(?:\s+[A-Za-z\u0900-\u097F]+)?)\s+(?:ne|ka|ko|se|ने|का)\b", trimmed, re.I)
        customer_name = name_m.group(1).title() if name_m else None
        amt_m = re.search(r"(\d+(?:\.\d+)?)", low)
        amount = float(amt_m.group(1)) if amt_m else None
        if not customer_name:
            return {
                "intent": intent,
                "rawTranscript": trimmed,
                "items": [],
                "customerName": None,
                "amount": amount,
                "missingField": "customer_name",
                "followUpQuestion": "Kis customer ke naam par likhna hai?",
                "confirmationPrompt": None,
                "confidence": 0.85,
                "source": "local",
            }
        if not amount:
            return {
                "intent": intent,
                "rawTranscript": trimmed,
                "items": [],
                "customerName": customer_name,
                "amount": None,
                "missingField": "amount",
                "followUpQuestion": f"{customer_name} ke kitne rupaye likhne hain?",
                "confirmationPrompt": None,
                "confidence": 0.85,
                "source": "local",
            }
        prompt = f"{customer_name} ke naam ₹{int(amount) if amount.is_integer() else amount} {'jama' if is_payment else 'udhaar'} save kar doon?"
        return {
            "intent": intent,
            "rawTranscript": trimmed,
            "items": [],
            "customerName": customer_name,
            "amount": amount,
            "missingField": None,
            "followUpQuestion": None,
            "confirmationPrompt": prompt,
            "confidence": 0.94,
            "source": "local",
        }

    is_stock = bool(re.search(r"(aaye|aaya|stock|add karo|naya samaan|आए|स्टॉक)", low)) and not bool(re.search(r"(becha|sold|बेचा)", low))
    segments = [s.strip() for s in re.split(r"\s+(?:aur|and|और)\s+", norm, flags=re.I) if s.strip()]
    items = []
    for seg in segments:
        seg_low = seg.lower()
        price_m = re.search(r"(\d+(?:\.\d+)?)\s*(?:rupaye|rupees|rs|रुपये)", seg_low)
        explicit_price = float(price_m.group(1)) if price_m else None
        seg_no_price = re.sub(r"(\d+(?:\.\d+)?)\s*(?:rupaye|rupees|rs|रुपये)[^,]*", " ", seg_low)
        qty_m = re.search(r"(\d+(?:\.\d+)?)", seg_no_price)
        qty = float(qty_m.group(1)) if qty_m else None

        matched_prod: Optional[Dict[str, Any]] = None
        for p in products:
            terms = [p["name"].lower()] + [a.lower() for a in p.get("aliases", [])]
            if any(t in seg_low for t in terms):
                matched_prod = p
                break

        if matched_prod:
            items.append({
                "productName": matched_prod["name"],
                "matchedProductId": matched_prod["id"],
                "matchedProductName": matched_prod["name"],
                "quantity": qty,
                "unit": matched_prod["unit"],
                "unitPrice": explicit_price if explicit_price is not None else matched_prod["pricePerUnit"],
                "isUnknownProduct": False,
                "availableStock": matched_prod["stockQty"],
            })
        else:
            for canon, (unit, aliases) in KNOWN_ALIASES.items():
                if any(a in seg_low for a in aliases):
                    items.append({
                        "productName": canon,
                        "matchedProductId": None,
                        "matchedProductName": None,
                        "quantity": qty,
                        "unit": unit,
                        "unitPrice": explicit_price,
                        "isUnknownProduct": True,
                        "availableStock": None,
                    })
                    break

    if not items:
        return {
            "intent": "add_product" if is_stock else "unknown",
            "rawTranscript": trimmed,
            "items": [],
            "customerName": None,
            "amount": None,
            "missingField": "product" if is_stock else None,
            "followUpQuestion": "Kaun sa samaan add karna hai? Naam, ginti aur daam batayein." if is_stock else "Koi baat nahi! Ek baar phir boliye.",
            "confirmationPrompt": None,
            "confidence": 0.4,
            "source": "local",
        }

    intent = "add_product" if (is_stock and items[0]["isUnknownProduct"]) else ("add_stock" if is_stock else "record_sale")
    if intent == "record_sale" and any(i["isUnknownProduct"] for i in items):
        return {
            "intent": intent,
            "rawTranscript": trimmed,
            "items": items,
            "customerName": None,
            "amount": None,
            "missingField": "unknown_product",
            "followUpQuestion": "Yeh samaan abhi list mein nahi hai. Kya ise add karna hai?",
            "confirmationPrompt": None,
            "confidence": 0.8,
            "source": "local",
        }
    if any(i["quantity"] is None for i in items):
        return {
            "intent": intent,
            "rawTranscript": trimmed,
            "items": items,
            "customerName": None,
            "amount": None,
            "missingField": "quantity",
            "followUpQuestion": f"Kitne {items[0]['unit']} {items[0]['productName']}?",
            "confirmationPrompt": None,
            "confidence": 0.85,
            "source": "local",
        }
    summary = " aur ".join(f"{int(i['quantity']) if float(i['quantity']).is_integer() else i['quantity']} {i['unit']} {i['productName']}" for i in items)
    confirm = f"Achha! Aapne {summary} becha. Kya main ise save kar doon?" if intent == "record_sale" else f"{summary} stock mein add kar doon?"
    return {
        "intent": intent,
        "rawTranscript": trimmed,
        "items": items,
        "customerName": None,
        "amount": None,
        "missingField": None,
        "followUpQuestion": None,
        "confirmationPrompt": confirm,
        "confidence": 0.93,
        "source": "local",
    }
