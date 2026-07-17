# Order Cancellation & Return System — Specification

## Overview

Two distinct flows:

1. **Cancellation** — customer cancels a `NEW` order before it is processed
2. **Return** — customer requests return of one or more items from a `DELIVERED` order; admin reviews and approves/rejects

Refunds are **manual** (no Razorpay API calls). Admin marks refund as issued separately.

---

## 1. Cancellation Flow

### Eligibility

- Only orders with status `NEW` can be cancelled by the customer.
- Once status moves to `CONFIRMED` or beyond, the cancel button disappears.

### Customer Steps

1. Open order in **Customer Profile → Orders tab**
2. Click **"Cancel Order"** button (visible only for `NEW` orders)
3. Modal appears: select a **reason** from dropdown + optional free-text note
4. Confirm → order status set to `CANCELLED`

### Cancel Reasons (dropdown)

- Changed my mind
- Ordered by mistake
- Found a better price
- Delivery time too long
- Other (free text required)

### Backend

- `PATCH /customer/orders/{orderNo}/cancel`
- Validates status is `NEW` and order belongs to authenticated user
- Sets `online_orders.status = 'CANCELLED'`
- Saves `cancel_reason` + `cancel_note` + `cancelled_at` on the order
- No Razorpay refund triggered

### Admin View

- Cancelled orders visible in admin order list with `CANCELLED` badge
- No approval needed — cancellation is instant

---

## 2. Return Flow

### Eligibility

- Only orders with status `DELIVERED` can have items returned.
- Customer can select **one or more items** (partial return allowed).
- Each item return specifies: quantity to return (≤ original qty) + reason.

### Customer Steps

1. Open `DELIVERED` order in **Customer Profile → Orders tab**
2. Click **"Request Return"** button
3. Return request form appears:
    - Per item: checkbox to include + quantity selector + reason dropdown
    - Overall return note (optional)
4. Submit → creates return request with status `PENDING`
5. Customer sees return request status in order detail

### Return Reasons (per item, dropdown)

- Damaged / defective product
- Wrong item delivered
- Item missing from order
- Quality not as expected
- No longer needed
- Other (free text required)

### Admin Steps

1. Admin sees **"Returns"** count badge in sidebar
2. Opens **Admin → Orders → Returns tab** (or dedicated Returns page)
3. Views return request: customer info, items, quantities, reasons
4. Actions:
    - **Approve** — sets return status to `APPROVED`; optionally add refund note
    - **Reject** — sets return status to `REJECTED`; must enter rejection reason
5. Optionally marks **Refund Issued** manually (sets `refund_issued_at`)

### Return Statuses

| Status          | Meaning                                   |
| --------------- | ----------------------------------------- |
| `PENDING`       | Customer submitted, awaiting admin review |
| `APPROVED`      | Admin approved the return                 |
| `REJECTED`      | Admin rejected with reason                |
| `REFUND_ISSUED` | Admin manually marked refund as done      |

---

## 3. Database Changes

### `online_orders` — add columns

```sql
cancel_reason      VARCHAR(255) NULL
cancel_note        TEXT NULL
cancelled_at       TIMESTAMP NULL
```

### New table: `order_returns`

```sql
id                  BIGINT PK AUTO_INCREMENT
online_order_id     BIGINT FK → online_orders.id
user_id             BIGINT FK → users.id
status              ENUM('PENDING','APPROVED','REJECTED','REFUND_ISSUED') DEFAULT 'PENDING'
overall_note        TEXT NULL
admin_note          TEXT NULL   -- rejection reason or approval notes
refund_issued_at    TIMESTAMP NULL
created_at          TIMESTAMP
updated_at          TIMESTAMP
```

### New table: `order_return_items`

```sql
id                  BIGINT PK AUTO_INCREMENT
order_return_id     BIGINT FK → order_returns.id
order_item_id       BIGINT FK → online_order_items.id
product_id          BIGINT
product_name        VARCHAR(255)
quantity_returned   INT
unit_price          DECIMAL(10,2)
return_reason       VARCHAR(255)
return_note         TEXT NULL
```

---

## 4. API Routes

### Customer (authenticated, web middleware)

```
PATCH  /customer/orders/{orderNo}/cancel
POST   /customer/orders/{orderNo}/return
GET    /customer/orders/{orderNo}/return    ← get existing return request status
```

### Admin

```
GET    /admin/returns                        ← paginated list, filterable by status
GET    /admin/returns/{id}                   ← detail
PATCH  /admin/returns/{id}/approve
PATCH  /admin/returns/{id}/reject
PATCH  /admin/returns/{id}/refund-issued
```

---

## 5. Frontend Changes

### Customer Profile (Profile.tsx)

- **Cancel button**: show on order card when `status === 'NEW'`
    - Opens `CancelOrderModal` — reason dropdown + note textarea + confirm
- **Return button**: show on order card when `status === 'DELIVERED'` and no pending/approved return exists
    - Opens `ReturnRequestModal` — per-item checkboxes, qty selectors, reason dropdowns
- **Return status badge**: if return exists, show current status (`PENDING` / `APPROVED` / `REJECTED` / `REFUND ISSUED`) on order card

### Admin Orders Page (Admin/Orders/Index.tsx)

- Add **Returns** tab or sidebar badge with count of `PENDING` returns
- Returns list table: Order No, Customer, Items Count, Submitted Date, Status, Actions
- Return detail view: full item breakdown with reasons, approve/reject buttons, refund issued toggle

---

## 6. Controllers

### `CustomerController.php`

- `cancelOrder(Request $request, $orderNo)` — validates + cancels
- `requestReturn(Request $request, $orderNo)` — validates + creates return + items
- `getReturnStatus($orderNo)` — returns return request for order

### New `Admin/ReturnController.php`

- `index()` — paginated list with filters
- `show($id)` — detail
- `approve($id)` — approve return
- `reject(Request $request, $id)` — reject with note
- `markRefundIssued($id)` — set `refund_issued_at`

---

## 7. Notifications (Future / Optional)

- Email/WhatsApp to customer when return is approved or rejected
- Admin notification (badge) for new return requests

---

## 8. Implementation Order

1. **Migrations** — add columns to `online_orders`, create `order_returns`, `order_return_items`
2. **Models** — `OrderReturn`, `OrderReturnItem`, update `OnlineOrder`
3. **Customer cancel** — route + controller + Profile.tsx cancel button + modal
4. **Customer return** — route + controller + Profile.tsx return button + modal + status badge
5. **Admin returns list** — ReturnController@index + admin UI
6. **Admin return detail/actions** — approve / reject / refund-issued
7. **Route registration** — web.php + admin.php
