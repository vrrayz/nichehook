<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class WebhookConfig extends Model
{
    protected $fillable = [
        'name',
        'url',
        'headers',
        'is_active',
    ];

    protected $casts = [
        'headers' => 'array',
        'is_active' => 'boolean',
    ];
}
