<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class LeadSearch extends Model
{
    protected $fillable = [
        'niche',
        'city',
        'status',
        'leads_found_count',
    ];

    public function leads(): \Illuminate\Database\Eloquent\Relations\HasMany
    {
        return $this->hasMany(Lead::class);
    }
}
