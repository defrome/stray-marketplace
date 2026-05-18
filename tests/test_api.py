from app.auth import hash_password
from app.models import Favorite, Product, Review, User


def auth_headers(client, username, password):
    response = client.post("/api/auth/login", json={"username": username, "password": password})
    token = response.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def test_register_login_and_me(client):
    test_client, _ = client

    register_response = test_client.post(
        "/api/auth/register",
        json={"username": "buyer", "password": "pass1234", "role": "user"},
    )
    assert register_response.status_code == 200
    assert register_response.json()["role"] == "user"

    login_response = test_client.post(
        "/api/auth/login",
        json={"username": "buyer", "password": "pass1234"},
    )
    assert login_response.status_code == 200
    token = login_response.json()["access_token"]

    me_response = test_client.get("/api/me", headers={"Authorization": f"Bearer {token}"})
    assert me_response.status_code == 200
    assert me_response.json()["username"] == "buyer"


def test_seller_approval_required_before_creating_product(client):
    test_client, _ = client

    test_client.post("/api/auth/register", json={"username": "seller1", "password": "pass1234", "role": "seller"})
    seller_headers = auth_headers(test_client, "seller1", "pass1234")

    blocked_response = test_client.post(
        "/api/seller/products",
        headers=seller_headers,
        json={
            "title": "Phone",
            "description": "Good phone",
            "category": "Electronics",
            "price": 1000,
            "image_url": None,
        },
    )
    assert blocked_response.status_code == 403

    admin_headers = auth_headers(test_client, "admin", "admin")
    pending_response = test_client.get("/api/admin/pending-sellers", headers=admin_headers)
    seller_id = pending_response.json()[0]["id"]

    approve_response = test_client.post(f"/api/admin/approve-seller/{seller_id}", headers=admin_headers)
    assert approve_response.status_code == 200
    assert approve_response.json()["seller_approved"] is True

    allowed_response = test_client.post(
        "/api/seller/products",
        headers=seller_headers,
        json={
            "title": "Phone",
            "description": "Good phone",
            "category": "Electronics",
            "price": 1000,
            "image_url": None,
        },
    )
    assert allowed_response.status_code == 200
    assert allowed_response.json()["title"] == "Phone"


def test_favorites_flow(client):
    test_client, SessionLocal = client

    with SessionLocal() as db:
        seller = User(username="seller2", password_hash=hash_password("pass1234"), role="seller", seller_approved=True)
        buyer = User(username="buyer2", password_hash=hash_password("pass1234"), role="user", seller_approved=True)
        db.add_all([seller, buyer])
        db.commit()
        db.refresh(seller)
        db.refresh(buyer)
        product = Product(
            title="Laptop",
            description="Fast laptop",
            category="Computers",
            price=2500,
            image_url=None,
            seller_id=seller.id,
        )
        db.add(product)
        db.commit()
        db.refresh(product)
        product_id = product.id

    buyer_headers = auth_headers(test_client, "buyer2", "pass1234")

    add_response = test_client.post(f"/api/favorites/{product_id}", headers=buyer_headers)
    assert add_response.status_code == 200

    list_response = test_client.get("/api/favorites", headers=buyer_headers)
    assert list_response.status_code == 200
    assert len(list_response.json()) == 1
    assert list_response.json()[0]["title"] == "Laptop"

    remove_response = test_client.delete(f"/api/favorites/{product_id}", headers=buyer_headers)
    assert remove_response.status_code == 200

    list_again_response = test_client.get("/api/favorites", headers=buyer_headers)
    assert list_again_response.json() == []


def test_admin_analytics(client):
    test_client, SessionLocal = client

    with SessionLocal() as db:
        seller = User(username="analytics_seller", password_hash=hash_password("pass1234"), role="seller", seller_approved=True)
        buyer = User(username="analytics_buyer", password_hash=hash_password("pass1234"), role="user", seller_approved=True)
        pending = User(username="pending_seller", password_hash=hash_password("pass1234"), role="seller", seller_approved=False)
        db.add_all([seller, buyer, pending])
        db.commit()
        db.refresh(seller)
        db.refresh(buyer)
        product = Product(
            title="Camera",
            description="Mirrorless",
            category="Electronics",
            price=5000,
            image_url=None,
            seller_id=seller.id,
        )
        db.add(product)
        db.commit()
        db.refresh(product)
        db.add(Review(rating=5, text="Great", user_id=buyer.id, product_id=product.id))
        db.add(Favorite(user_id=buyer.id, product_id=product.id))
        db.commit()

    admin_headers = auth_headers(test_client, "admin", "admin")
    analytics_response = test_client.get("/api/admin/analytics", headers=admin_headers)

    assert analytics_response.status_code == 200
    analytics = analytics_response.json()
    assert analytics["total_users"] == 4
    assert analytics["total_sellers"] == 2
    assert analytics["approved_sellers"] == 1
    assert analytics["pending_sellers"] == 1
    assert analytics["total_products"] == 1
    assert analytics["total_reviews"] == 1
    assert analytics["total_favorites"] == 1
    assert analytics["average_product_price"] == 5000.0
    assert analytics["top_categories"][0]["category"] == "Electronics"
