<?php

use Illuminate\Support\Facades\Broadcast;
use Illuminate\Support\Facades\DB;

Broadcast::channel('App.Models.User.{id}', function ($user, $id) {
    return (int) $user->id === (int) $id;
});

Broadcast::channel('order.{orderId}', function ($user, $orderId) {
    return DB::table('online_orders')
        ->where('id', $orderId)
        ->where('user_id', $user->id)
        ->exists();
});

Broadcast::channel('rider.{riderId}', function ($user, $riderId) {
    return (int) $user->id === (int) $riderId;
});
