<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Lead extends Model
{
    protected $fillable = [
        'lead_search_id',
        'business_name',
        'address',
        'phone',
        'website',
        'emails',
        'socials',
        'email_verification_status',
        'webhook_status',
    ];

    protected $casts = [
        'emails' => 'array',
        'socials' => 'array',
    ];

    public function leadSearch(): \Illuminate\Database\Eloquent\Relations\BelongsTo
    {
        return $this->belongsTo(LeadSearch::class);
    }
}
