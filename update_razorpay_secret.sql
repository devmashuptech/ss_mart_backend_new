-- Replace 'YOUR_RAZORPAY_SECRET_HERE' with your actual Razorpay secret key
-- For testing: Use Razorpay TEST keys (rzp_test_... and secret)
-- For production: Use Razorpay LIVE keys (rzp_live_... and secret)

UPDATE settings SET value = 'YOUR_RAZORPAY_SECRET_HERE' WHERE key = 'razorpay_secret';

-- To verify the update:
SELECT * FROM settings WHERE key IN ('razorpay_key', 'razorpay_secret');
