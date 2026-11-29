import os
from typing import Any, Dict, List, Optional
from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field

from database import AppError, AwaazDatabase, DEMO_SHOP_ID
from nlu import parse_command_python

app = FastAPI(title="AwaazSaathi API", version="1.0.0")
db = AwaazDatabase()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(AppError)
async def app_error_handler(_request: Request, exc: AppError):
    return JSONResponse(
        status_code=exc.status_code,
        content={"error": exc.message, "code": exc.code},
    )


class CreateShopBody(BaseModel):
    ownerName: str = Field(default="Dukaandar")
    shopName: str = Field(default="Meri Dukaan")
    language: str = Field(default="hinglish")


class UpdateShopBody(BaseModel):
    ownerName: Optional[str] = None
    shopName: Optional[str] = None
    language: Optional[str] = None


class ParseBody(BaseModel):
    transcript: str = ""
    language: Optional[str] = None


class SaleItemBody(BaseModel):
    productId: Optional[int] = None
    productName: str
    quantity: float
    unit: str = "packet"
    unitPrice: Optional[float] = None


class RecordSaleBody(BaseModel):
    clientTxId: str
    items: List[SaleItemBody]
    rawTranscript: str = ""


class AddStockBody(BaseModel):
    clientTxId: str
    items: List[SaleItemBody]
    rawTranscript: str = ""


class AddProductBody(BaseModel):
    clientTxId: Optional[str] = None
    name: str
    unit: str = "packet"
    stockQty: float = 0
    pricePerUnit: Optional[float] = None
    rawTranscript: str = ""


class UpdateSaleQtyBody(BaseModel):
    itemId: int
    quantity: float


class CreditBody(BaseModel):
    clientTxId: str
    customerName: str
    type: str = "credit"
    amount: float
    note: str = ""
    rawTranscript: str = ""


@app.get("/api/health")
def health() -> Dict[str, Any]:
    key = os.getenv("GEMINI_API_KEY", "").strip()
    return {
        "ok": True,
        "service": "awaazsaathi-fastapi",
        "aiEnhanced": bool(key and key != "MY_GEMINI_API_KEY"),
    }


@app.get("/api/shops/demo")
def get_demo_shop():
    db.ensure_demo_seeded()
    return db.get_shop_snapshot(DEMO_SHOP_ID)


@app.post("/api/shops", status_code=201)
def create_shop(body: CreateShopBody):
    return db.create_shop(body.ownerName, body.shopName, body.language)


@app.get("/api/shops/{shop_id}")
def get_shop(shop_id: str):
    return db.get_shop_snapshot(shop_id)


@app.patch("/api/shops/{shop_id}")
def update_shop(shop_id: str, body: UpdateShopBody):
    shop = db.update_shop(shop_id, body.ownerName, body.shopName, body.language)
    return {"shop": shop}


@app.post("/api/shops/{shop_id}/reset-demo")
def reset_demo(shop_id: str):
    if shop_id != DEMO_SHOP_ID:
        raise HTTPException(status_code=400, detail="Only demo shop can be reset")
    return db.reset_demo_shop()


@app.post("/api/shops/{shop_id}/parse")
def parse_voice(shop_id: str, body: ParseBody):
    snap = db.get_shop_snapshot(shop_id)
    lang = body.language or snap["shop"]["language"]
    return parse_command_python(body.transcript, snap["products"], lang)


@app.post("/api/shops/{shop_id}/sales", status_code=201)
def record_sale(shop_id: str, body: RecordSaleBody):
    snap = db.record_sale(
        shop_id,
        body.clientTxId,
        [i.model_dump() for i in body.items],
        body.rawTranscript,
    )
    return {"sale": snap["sales"][0] if snap["sales"] else None, "snapshot": snap}


@app.patch("/api/shops/{shop_id}/sales/{sale_id}")
def patch_sale(shop_id: str, sale_id: int, body: UpdateSaleQtyBody):
    snap = db.update_sale_quantity(shop_id, sale_id, body.itemId, body.quantity)
    return {"snapshot": snap}


@app.delete("/api/shops/{shop_id}/sales/{sale_id}")
def delete_sale(shop_id: str, sale_id: int):
    snap = db.delete_sale(shop_id, sale_id)
    return {"ok": True, "snapshot": snap}


@app.post("/api/shops/{shop_id}/stock", status_code=201)
def add_stock(shop_id: str, body: AddStockBody):
    snap = db.add_stock(
        shop_id,
        body.clientTxId,
        [i.model_dump() for i in body.items],
        body.rawTranscript,
    )
    return {"snapshot": snap}


@app.post("/api/shops/{shop_id}/products", status_code=201)
def add_product(shop_id: str, body: AddProductBody):
    snap = db.add_stock(
        shop_id,
        body.clientTxId or f"prod-{body.name.lower()}",
        [
            {
                "productName": body.name,
                "quantity": max(body.stockQty, 0.001) if body.stockQty > 0 else 1,
                "unit": body.unit,
                "unitPrice": body.pricePerUnit,
            }
        ],
        body.rawTranscript,
    )
    return {"snapshot": snap}


@app.post("/api/shops/{shop_id}/credits", status_code=201)
def record_credit(shop_id: str, body: CreditBody):
    snap = db.record_credit(
        shop_id,
        body.clientTxId,
        body.customerName,
        body.type,
        body.amount,
        body.note,
        body.rawTranscript,
    )
    return {"snapshot": snap}


@app.delete("/api/shops/{shop_id}/credits/{tx_id}")
def delete_credit(shop_id: str, tx_id: int):
    snap = db.delete_credit(shop_id, tx_id)
    return {"ok": True, "snapshot": snap}
