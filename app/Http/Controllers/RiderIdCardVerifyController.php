<?php

namespace App\Http\Controllers;

use App\Services\RiderIdCardService;
use Inertia\Inertia;
use Inertia\Response;

class RiderIdCardVerifyController extends Controller
{
    public function __construct(
        protected RiderIdCardService $idCards,
    ) {}

    public function show(string $token): Response
    {
        return Inertia::render('shared/RiderIdVerify', [
            'verification' => $this->idCards->verifyByToken($token),
        ]);
    }
}
