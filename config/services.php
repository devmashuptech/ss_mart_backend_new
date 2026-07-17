<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Third Party Services
    |--------------------------------------------------------------------------
    |
    | This file is for storing the credentials for third party services such
    | as Mailgun, Postmark, AWS and more. This file provides the de facto
    | location for this type of information, allowing packages to have
    | a conventional file to locate the various service credentials.
    |
    */

    'postmark' => [
        'key' => env('POSTMARK_API_KEY'),
    ],

    'resend' => [
        'key' => env('RESEND_API_KEY'),
    ],

    'ses' => [
        'key' => env('AWS_ACCESS_KEY_ID'),
        'secret' => env('AWS_SECRET_ACCESS_KEY'),
        'region' => env('AWS_DEFAULT_REGION', 'us-east-1'),
    ],

    'slack' => [
        'notifications' => [
            'bot_user_oauth_token' => env('SLACK_BOT_USER_OAUTH_TOKEN'),
            'channel' => env('SLACK_BOT_USER_DEFAULT_CHANNEL'),
        ],
    ],

    'msg91' => [
        'auth_key' => env('MSG91_AUTH_KEY'),
        'integrated_number' => env('MSG91_INTEGRATED_NUMBER', '918111950463'),
        'otp_template_name' => env('MSG91_OTP_TEMPLATE_NAME', 'raintech_otp'),
        'order_status_template_name' => env('MSG91_ORDER_STATUS_TEMPLATE_NAME', 'order_status_notification'),
        'namespace' => env('MSG91_NAMESPACE', '916ca05b_dcf4_47c7_a91d_1aa72b71c94c'),
    ],

    'razorpay' => [
        'key' => env('RAINTECH_RAZOR_PAY_KEY_ID'),
        'secret' => env('RAINTECH_RAZOR_PAY_KEY_SECRET'),
    ],

    'mistral' => [
        'api_key' => env('MISTRAL_API_KEY'),
    ],

];
