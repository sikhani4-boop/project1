# API Reference — Voice Agent Agency Backend

## Base URL
When running locally: http://localhost:3000
On Hostinger: https://yourdomain.com

## Endpoints

### 1. Get Pricing
```
GET /api/pricing
```
Response:
```json
{
  "setupFee": 1100,
  "monthlyFee": 800,
  "currency": "USD"
}
```

### 2. Contact Form
```
POST /api/contact
Content-Type: application/json

{
  "gymName": "Iron Fit Gym",
  "contactName": "John Smith",
  "email": "john@ironfit.com",
  "phone": "+1234567890",
  "message": "Interested in your voice agent service"
}
```
Response:
```json
{
  "success": true,
  "message": "Thank you! We'll get back to you shortly.",
  "contactId": 1
}
```

### 3. Create Subscription (after client agrees)
```
POST /api/subscriptions
Content-Type: application/json

{
  "contactId": 1,
  "gymName": "Iron Fit Gym",
  "contactName": "John Smith",
  "email": "john@ironfit.com",
  "phone": "+1234567890"
}
```
Response:
```json
{
  "success": true,
  "subscriptionId": 1,
  "setupFee": 1100,
  "monthlyFee": 800
}
```

### 4. Report Bank Transfer
```
POST /api/payments/bank-report
Content-Type: application/json

{
  "subscriptionId": 1,
  "amount": 1100,
  "paymentType": "setup",
  "transactionRef": "TRX123456"
}
```

### 5. Confirm Crypto Payment
```
POST /api/payments/crypto-confirm
Content-Type: application/json

{
  "subscriptionId": 1,
  "amount": 1100,
  "paymentType": "setup",
  "transactionRef": "0xabc123..."
}
```

---

## Frontend Integration Notes

Your Google AI Studio frontend should:

1. **Show pricing** by calling `GET /api/pricing`
2. **Collect contact info** and POST to `/api/contact`
3. **After client agrees**, POST to `/api/subscriptions`
4. **Display payment options**:
   - Show the **IBAN** (you provide in frontend code)
   - Show **crypto address** (you provide in frontend code)
   - After client pays, post to `/api/payments/bank-report` or `/api/payments/crypto-confirm`
5. **Redirect to a thank-you page** with the subscription ID

The admin panel is at `/admin` for you to manage everything.

## Deployment to Hostinger

1) Upload all files via Hostinger's File Manager or FTP
2) Set up Node.js app in Hostinger's hosting panel
3) Create a MySQL database in Hostinger's panel
4) Copy `.env.example` to `.env` and fill in your DB credentials
5) Run `npm install` via SSH
6) Set the app to run with: `node server.js`
7) Admin panel at: https://yourdomain.com/admin
